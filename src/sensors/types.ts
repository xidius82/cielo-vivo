/**
 * Cielo Vivo — Sensor orientation & calibration domain types.
 * NO user-facing demo mode: synthetic events exist only in unit tests.
 */

export type SensorStatus =
  | 'idle'
  | 'requesting'
  | 'active-absolute'
  | 'active-relative'
  | 'denied'
  | 'unsupported'
  | 'no-events'
  | 'stale'
  | 'error';

export type ReliabilityLevel = 'good' | 'approximate' | 'needs-calibration' | 'unavailable';

export interface RawOrientationSample {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  absolute: boolean;
  webkitCompassHeading?: number;
  timestampMs: number;
}

export interface GazeOrientation {
  /** Azimuth in degrees: 0=N, 90=E, 180=S, 270=O */
  azimuthDeg: number;
  /** Altitude in degrees: 0=horizon, +90=zenith, -90=nadir */
  altitudeDeg: number;
  absolute: boolean;
  status: SensorStatus;
  reliability: ReliabilityLevel;
  timestampMs: number;
}

export interface CalibrationData {
  schemaVersion: 1;
  azimuthOffsetDeg: number;
  altitudeOffsetDeg: number;
  updatedAtUtc: string;
}

export interface AxisMappingConfig {
  /**
   * Coordinate mapping mode:
   * - `'glasses-direct'`: verified on Meta Ray-Ban Display real readings
   *   (Centro a=119.8 b=83.9; Sx90 a=42.1 b=79.9; Dx90 a=201.5 b=105.1; Basso a=116.8 b=29.3; Alto a=118.4 b=164.0).
   *   `azimuth = alpha` (clockwise), `altitude = beta - 90` (ignores noisy gamma swing).
   * - `'w3c-matrix'`: full W3C Z-X'-Y'' rotation matrix with `forwardVector`.
   */
  mode: 'glasses-direct' | 'w3c-matrix';
  forwardVector: [number, number, number];
}

export const DEFAULT_AXIS_MAPPING: AxisMappingConfig = {
  mode: 'glasses-direct',
  forwardVector: [0, 0, -1],
};

/** Stale threshold if no sensor event arrives for this long (ms). */
export const STALE_SENSOR_THRESHOLD_MS = 2500;
/** Minimum angular change (degrees) to bypass deadband and avoid flicker. */
export const DEADBAND_DEG = 0.4;
/** Circular smoothing factor (0..1, higher = faster response, lower = smoother). */
export const SMOOTHING_ALPHA = 0.25;
