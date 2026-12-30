/**
 * Local storage persistence for last known observer location (versioned schema).
 * Never sent over the network, never logged.
 */
import type { SavedLocation } from './types';

const STORAGE_KEY = 'cielo_vivo_location_v1';

export function loadSavedLocation(storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null): SavedLocation | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedLocation>;
    if (
      (parsed.source !== 'gps' && parsed.source !== 'manual') ||
      typeof parsed.latDeg !== 'number' ||
      !Number.isFinite(parsed.latDeg) ||
      parsed.latDeg < -90 ||
      parsed.latDeg > 90 ||
      typeof parsed.lonDeg !== 'number' ||
      !Number.isFinite(parsed.lonDeg) ||
      parsed.lonDeg < -180 ||
      parsed.lonDeg > 180 ||
      typeof parsed.timestampMs !== 'number' ||
      !Number.isFinite(parsed.timestampMs)
    ) {
      return null;
    }
    return {
      source: parsed.source,
      latDeg: parsed.latDeg,
      lonDeg: parsed.lonDeg,
      accuracyM: typeof parsed.accuracyM === 'number' ? parsed.accuracyM : undefined,
      timestampMs: parsed.timestampMs,
    };
  } catch {
    return null;
  }
}

export function saveLocation(
  location: SavedLocation,
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Ignore quota/privacy mode errors gracefully
  }
}

export function clearSavedLocation(
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore errors gracefully
  }
}
