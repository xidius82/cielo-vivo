/**
 * W3C DeviceOrientation -> Gaze (Azimuth, Altitude) conversion via rotation matrix.
 *
 * Conventions:
 * - W3C intrinsic Z-X'-Y'' Tait-Bryan angles: alpha (Z), beta (X'), gamma (Y'').
 * - Output Azimuth: 0=North, 90=East, 180=South, 270=West (clockwise from North).
 * - Output Altitude: 0=horizon, +90=zenith, -90=nadir.
 * - Magnetic vs true North: `alpha` is NOT guaranteed to be true North when `absolute=false`.
 *   Magnetic declination is compensated via manual calibration offset in the MVP.
 */
import {
  DEADBAND_DEG,
  DEFAULT_AXIS_MAPPING,
  SMOOTHING_ALPHA,
  STALE_SENSOR_THRESHOLD_MS,
  type AxisMappingConfig,
  type CalibrationData,
  type GazeOrientation,
  type RawOrientationSample,
  type ReliabilityLevel,
  type SensorStatus,
} from './types';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function normAz(deg: number): number {
  const x = ((deg % 360) + 360) % 360;
  return x >= 360 ? 0 : x;
}

export function clampAlt(deg: number): number {
  return Math.max(-90, Math.min(90, deg));
}

export function cardinalLabelIt(azimuthDeg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const idx = Math.round(normAz(azimuthDeg) / 45) % 8;
  return dirs[idx];
}

export interface UnitVectorENU {
  east: number;
  north: number;
  up: number;
}

/**
 * Converts W3C Euler angles (alpha, beta, gamma) in degrees into a world-frame
 * unit forward vector in ENU: [east, north, up].
 */
export function orientationToForwardVector(
  sample: RawOrientationSample,
  axis: AxisMappingConfig = DEFAULT_AXIS_MAPPING,
): UnitVectorENU | null {
  if (
    sample.alpha === null ||
    sample.beta === null ||
    sample.gamma === null ||
    !Number.isFinite(sample.alpha) ||
    !Number.isFinite(sample.beta) ||
    !Number.isFinite(sample.gamma)
  ) {
    return null;
  }

  if (axis.mode === 'glasses-direct') {
    // Verified on all 5 real Meta Ray-Ban Display poses:
    // Turning left decreases alpha, turning right increases alpha -> azimuth = alpha.
    // Looking down/up changes beta around 90° (horizon) -> altitude = beta - 90.
    // Converts directly to continuous ENU unit vector to avoid noisy gamma gimbal-lock.
    const azRad = normAz(sample.alpha) * DEG2RAD;
    const altRad = clampAlt(sample.beta - 90) * DEG2RAD;
    const cosAlt = Math.cos(altRad);
    return {
      east: cosAlt * Math.sin(azRad),
      north: cosAlt * Math.cos(azRad),
      up: Math.sin(altRad),
    };
  }

  const a = sample.alpha * DEG2RAD;
  const b = sample.beta * DEG2RAD;
  const g = sample.gamma * DEG2RAD;

  const cA = Math.cos(a);
  const sA = Math.sin(a);
  const cB = Math.cos(b);
  const sB = Math.sin(b);
  const cG = Math.cos(g);
  const sG = Math.sin(g);

  // Rotation matrix R = Rz(alpha) * Rx(beta) * Ry(gamma) (W3C spec)
  const r00 = cA * cG - sA * sB * sG;
  const r01 = -cB * sA;
  const r02 = cA * sG + cG * sA * sB;

  const r10 = cG * sA + cA * sB * sG;
  const r11 = cA * cB;
  const r12 = sA * sG - cA * cG * sB;

  const r20 = -cB * sG;
  const r21 = sB;
  const r22 = cB * cG;

  const [fx, fy, fz] = axis.forwardVector;
  const east = r00 * fx + r01 * fy + r02 * fz;
  const north = r10 * fx + r11 * fy + r12 * fz;
  const up = r20 * fx + r21 * fy + r22 * fz;

  const len = Math.hypot(east, north, up);
  if (!Number.isFinite(len) || len < 1e-6) return null;
  return { east: east / len, north: north / len, up: up / len };
}

/** Threshold above which |altitude| is near zenith/nadir and azimuth is undefined. */
export const POLE_AZIMUTH_LOCK_DEG = 85;
/** Equivalent horizontal vector length threshold: cos(85°) ≈ 0.0872. */
const POLE_HORIZ_EPS = Math.cos(POLE_AZIMUTH_LOCK_DEG * DEG2RAD);

/** Converts an ENU unit forward vector into (azimuthDeg, altitudeDeg). */
export function forwardVectorToGaze(
  v: UnitVectorENU,
  webkitCompassHeading?: number,
  lastValidAzimuthDeg?: number,
  ignoreCompassHeading = false,
): { azimuthDeg: number; altitudeDeg: number } {
  const horiz = Math.hypot(v.east, v.north);
  const altitudeDeg = clampAlt(Math.atan2(v.up, horiz) * RAD2DEG);

  // Symmetrical zenith/nadir guard: whenever |alt| >= 85° or horiz < cos(85°),
  // hold the last valid azimuth (or deterministic fallback 0° if no history exists).
  // Never compute an unstable atan2(east, north) from floating-point noise.
  if (Math.abs(altitudeDeg) >= POLE_AZIMUTH_LOCK_DEG || horiz < POLE_HORIZ_EPS) {
    return {
      azimuthDeg: typeof lastValidAzimuthDeg === 'number' && Number.isFinite(lastValidAzimuthDeg)
        ? normAz(lastValidAzimuthDeg)
        : 0,
      altitudeDeg,
    };
  }

  let azimuthDeg: number;
  if (
    !ignoreCompassHeading &&
    typeof webkitCompassHeading === 'number' &&
    Number.isFinite(webkitCompassHeading)
  ) {
    azimuthDeg = normAz(webkitCompassHeading);
  } else {
    azimuthDeg = normAz(Math.atan2(v.east, v.north) * RAD2DEG);
  }
  return { azimuthDeg, altitudeDeg };
}

/**
 * Adaptive 3D unit-vector smoothing (normalized lerp).
 * - Below `deadbandDeg` (0.4°): holds previous vector (zero jitter at rest).
 * - Gentle motion (0.4°–1.0°): uses `alpha` (0.25) for smoothness.
 * - Continuous/fast motion (>1.0° per ~50ms sample, i.e. >20°/s): ramps up to 0.90
 *   so lag stays <= 2° at 30°/s, <= 4° at 60°/s, <= 6° at 90°/s.
 */
export function smoothForwardVector(
  prev: UnitVectorENU | null,
  next: UnitVectorENU,
  alpha: number = SMOOTHING_ALPHA,
  deadbandDeg: number = DEADBAND_DEG,
): UnitVectorENU {
  if (!prev) return next;
  const dot = Math.max(-1, Math.min(1, prev.east * next.east + prev.north * next.north + prev.up * next.up));
  const angleDeg = Math.acos(dot) * RAD2DEG;
  if (angleDeg < deadbandDeg) return prev;

  // Adaptive alpha proportional to instantaneous angular step
  let effAlpha = alpha;
  if (angleDeg >= 3.0) {
    effAlpha = 0.9;
  } else if (angleDeg >= 1.0) {
    // Linear ramp from alpha (0.25) at 1.0° to 0.90 at 3.0°
    effAlpha = alpha + ((angleDeg - 1.0) / 2.0) * (0.9 - alpha);
  }

  const x = prev.east * (1 - effAlpha) + next.east * effAlpha;
  const y = prev.north * (1 - effAlpha) + next.north * effAlpha;
  const z = prev.up * (1 - effAlpha) + next.up * effAlpha;
  const len = Math.hypot(x, y, z);
  if (!Number.isFinite(len) || len < 1e-6) return next;
  return { east: x / len, north: y / len, up: z / len };
}

/**
 * Converts W3C Euler angles (alpha, beta, gamma) in degrees into (azimuthDeg, altitudeDeg).
 */
export function orientationToGaze(
  sample: RawOrientationSample,
  axis: AxisMappingConfig = DEFAULT_AXIS_MAPPING,
  lastValidAzimuthDeg?: number,
): { azimuthDeg: number; altitudeDeg: number } | null {
  const vec = orientationToForwardVector(sample, axis);
  if (!vec) return null;
  return forwardVectorToGaze(
    vec,
    sample.webkitCompassHeading,
    lastValidAzimuthDeg,
    axis.mode === 'glasses-direct',
  );
}

/** Applies manual calibration offsets to raw gaze angles. */
export function applyCalibration(
  gaze: { azimuthDeg: number; altitudeDeg: number },
  calibration: CalibrationData,
): { azimuthDeg: number; altitudeDeg: number } {
  return {
    azimuthDeg: normAz(gaze.azimuthDeg + calibration.azimuthOffsetDeg),
    altitudeDeg: clampAlt(gaze.altitudeDeg + calibration.altitudeOffsetDeg),
  };
}

/** Circular smoothing for azimuth (avoids 359° -> 0° jump) and linear smoothing for altitude. */
export function smoothGaze(
  prev: { azimuthDeg: number; altitudeDeg: number } | null,
  next: { azimuthDeg: number; altitudeDeg: number },
  alpha: number = SMOOTHING_ALPHA,
  deadbandDeg: number = DEADBAND_DEG,
): { azimuthDeg: number; altitudeDeg: number } {
  if (!prev) return { azimuthDeg: normAz(next.azimuthDeg), altitudeDeg: clampAlt(next.altitudeDeg) };

  const prevRad = prev.azimuthDeg * DEG2RAD;
  const nextRad = next.azimuthDeg * DEG2RAD;
  const sx = Math.cos(prevRad) * (1 - alpha) + Math.cos(nextRad) * alpha;
  const sy = Math.sin(prevRad) * (1 - alpha) + Math.sin(nextRad) * alpha;
  const smAz = normAz(Math.atan2(sy, sx) * RAD2DEG);
  const smAlt = clampAlt(prev.altitudeDeg * (1 - alpha) + next.altitudeDeg * alpha);

  let dAz = Math.abs(smAz - prev.azimuthDeg);
  if (dAz > 180) dAz = 360 - dAz;
  const dAlt = Math.abs(smAlt - prev.altitudeDeg);

  if (dAz < deadbandDeg && dAlt < deadbandDeg) {
    return prev;
  }
  return { azimuthDeg: smAz, altitudeDeg: smAlt };
}

/** Qualitative reliability indicator (never claims unmeasured percentage precision). */
export function evaluateReliability(
  status: SensorStatus,
  calibration: CalibrationData,
): ReliabilityLevel {
  if (status === 'denied' || status === 'unsupported' || status === 'error' || status === 'no-events') {
    return 'unavailable';
  }
  if (status === 'stale' || status === 'active-relative') {
    return 'needs-calibration';
  }
  if (status === 'active-absolute') {
    return calibration.updatedAtUtc ? 'good' : 'approximate';
  }
  return 'unavailable';
}

export function isSampleStale(timestampMs: number, nowMs: number = Date.now()): boolean {
  return nowMs - timestampMs > STALE_SENSOR_THRESHOLD_MS;
}

export interface OrientationController {
  stop(): void;
}

export async function startOrientationListener(
  onSample: (sample: RawOrientationSample) => void,
  onStatus: (status: SensorStatus) => void,
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined,
): Promise<OrientationController> {
  if (!win || !('DeviceOrientationEvent' in win)) {
    onStatus('unsupported');
    return { stop() {} };
  }

  onStatus('requesting');
  const devOrientCtor = win.DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof devOrientCtor.requestPermission === 'function') {
    try {
      const perm = await devOrientCtor.requestPermission();
      if (perm !== 'granted') {
        onStatus('denied');
        return { stop() {} };
      }
    } catch {
      onStatus('denied');
      return { stop() {} };
    }
  }

  const eventName =
    'ondeviceorientationabsolute' in win
      ? 'deviceorientationabsolute'
      : 'deviceorientation';

  let lastUpdateMs = 0;
  let receivedAny = false;
  const handler = (ev: Event) => {
    const e = ev as DeviceOrientationEvent & { webkitCompassHeading?: number };
    const now = Date.now();
    // Throttle to ~15–20Hz (well under 30Hz panel budget)
    if (now - lastUpdateMs < 50) return;
    lastUpdateMs = now;
    receivedAny = true;
    const isAbs = eventName === 'deviceorientationabsolute' || Boolean(e.absolute);
    onStatus(isAbs ? 'active-absolute' : 'active-relative');
    onSample({
      alpha: e.alpha,
      beta: e.beta,
      gamma: e.gamma,
      absolute: isAbs,
      webkitCompassHeading:
        typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : undefined,
      timestampMs: now,
    });
  };

  win.addEventListener(eventName, handler);
  onStatus('no-events');

  let stopped = false;
  return {
    stop() {
      if (!stopped) {
        stopped = true;
        win.removeEventListener(eventName, handler);
        void receivedAny;
      }
    },
  };
}

export type { GazeOrientation };
