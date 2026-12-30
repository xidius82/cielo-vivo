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
   * Forward vector of the device/glasses in device coordinates:
   * Default `[0, 0, -1]` assumes camera/viewer looks out the back of the device (-Z).
   * Configurable for real Ray-Ban Display hardware verification in Prompt 11.
   */
  forwardVector: [number, number, number];
}

export const DEFAULT_AXIS_MAPPING: AxisMappingConfig = {
  forwardVector: [0, 0, -1],
};

/** Stale threshold if no sensor event arrives for this long (ms). */
export const STALE_SENSOR_THRESHOLD_MS = 2500;
/** Minimum angular change (degrees) to bypass deadband and avoid flicker. */
export const DEADBAND_DEG = 0.4;
/** Circular smoothing factor (0..1, higher = faster response, lower = smoother). */
export const SMOOTHING_ALPHA = 0.25;
