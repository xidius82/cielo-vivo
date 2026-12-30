/**
 * Cielo Vivo — Location & permission domain types.
 * NO user-facing demo mode: only real GPS or manual coordinates.
 */

export type LocationSource = 'gps' | 'manual';

export type LocationStatus =
  | 'idle'
  | 'requesting'
  | 'granted-gps'
  | 'manual'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'stale-or-inaccurate';

export interface SavedLocation {
  source: LocationSource;
  latDeg: number;
  lonDeg: number;
  accuracyM?: number;
  timestampMs: number;
}

export interface LocationState {
  status: LocationStatus;
  location: SavedLocation | null;
  errorMessage?: string;
}

export const GPS_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 12_000,
  maximumAge: 60_000,
};

/** Threshold above which a GPS fix is flagged as low accuracy (meters). */
export const LOW_ACCURACY_THRESHOLD_M = 500;
/** Threshold above which a saved GPS fix is flagged as stale (milliseconds). */
export const STALE_LOCATION_THRESHOLD_MS = 30 * 60 * 1000;
