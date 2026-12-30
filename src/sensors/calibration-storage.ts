/**
 * Versioned localStorage persistence for manual azimuth/altitude calibration offsets.
 */
import type { CalibrationData } from './types';

const STORAGE_KEY = 'cielo_vivo_calibration_v1';

export const DEFAULT_CALIBRATION: CalibrationData = {
  schemaVersion: 1,
  azimuthOffsetDeg: 0,
  altitudeOffsetDeg: 0,
  updatedAtUtc: '',
};

export function loadCalibration(
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): CalibrationData {
  if (!storage) return { ...DEFAULT_CALIBRATION };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const parsed = JSON.parse(raw) as Partial<CalibrationData>;
    if (
      parsed.schemaVersion !== 1 ||
      typeof parsed.azimuthOffsetDeg !== 'number' ||
      !Number.isFinite(parsed.azimuthOffsetDeg) ||
      typeof parsed.altitudeOffsetDeg !== 'number' ||
      !Number.isFinite(parsed.altitudeOffsetDeg)
    ) {
      return { ...DEFAULT_CALIBRATION };
    }
    return {
      schemaVersion: 1,
      azimuthOffsetDeg: parsed.azimuthOffsetDeg,
      altitudeOffsetDeg: parsed.altitudeOffsetDeg,
      updatedAtUtc: typeof parsed.updatedAtUtc === 'string' ? parsed.updatedAtUtc : '',
    };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveCalibration(
  data: CalibrationData,
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function resetCalibration(
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): CalibrationData {
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return { ...DEFAULT_CALIBRATION };
}
