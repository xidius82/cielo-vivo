/**
 * Geolocation adapter with explicit user-initiated requests and clean error mapping.
 */
import {
  GPS_OPTIONS,
  LOW_ACCURACY_THRESHOLD_M,
  STALE_LOCATION_THRESHOLD_MS,
  type LocationState,
  type SavedLocation,
} from './types';

export function classifyLocationStatus(
  location: SavedLocation,
  nowMs: number = Date.now(),
): LocationState['status'] {
  if (location.source === 'manual') return 'manual';
  const isStale = nowMs - location.timestampMs > STALE_LOCATION_THRESHOLD_MS;
  const isInaccurate =
    typeof location.accuracyM === 'number' && location.accuracyM > LOW_ACCURACY_THRESHOLD_M;
  if (isStale || isInaccurate) return 'stale-or-inaccurate';
  return 'granted-gps';
}

export function mapGeolocationError(code: number): LocationState['status'] {
  if (code === 1) return 'denied';
  if (code === 2) return 'unavailable';
  if (code === 3) return 'timeout';
  return 'unavailable';
}

export function requestCurrentLocation(
  geo: Geolocation | undefined = typeof navigator !== 'undefined' ? navigator.geolocation : undefined,
  options: PositionOptions = GPS_OPTIONS,
): Promise<LocationState> {
  if (!geo) {
    return Promise.resolve({
      status: 'unavailable',
      location: null,
      errorMessage: 'Geolocalizzazione non supportata su questo dispositivo.',
    });
  }

  return new Promise((resolve) => {
    geo.getCurrentPosition(
      (pos) => {
        const location: SavedLocation = {
          source: 'gps',
          latDeg: pos.coords.latitude,
          lonDeg: pos.coords.longitude,
          accuracyM: pos.coords.accuracy,
          timestampMs: pos.timestamp || Date.now(),
        };
        const status = classifyLocationStatus(location);
        resolve({
          status,
          location,
          errorMessage:
            status === 'stale-or-inaccurate'
              ? 'Posizione GPS poco precisa o datata.'
              : undefined,
        });
      },
      (err) => {
        const status = mapGeolocationError(err.code);
        const messages: Record<string, string> = {
          denied: 'Permesso posizione negato. Puoi inserire le coordinate manualmente.',
          unavailable: 'Posizione non disponibile. Puoi inserire le coordinate manualmente.',
          timeout: 'Richiesta GPS scaduta. Riprova o inserisci le coordinate manualmente.',
        };
        resolve({
          status,
          location: null,
          errorMessage: messages[status] ?? messages.unavailable,
        });
      },
      options,
    );
  });
}

export interface LocationWatcher {
  stop(): void;
}

export function startLocationWatch(
  onUpdate: (state: LocationState) => void,
  geo: Geolocation | undefined = typeof navigator !== 'undefined' ? navigator.geolocation : undefined,
  options: PositionOptions = GPS_OPTIONS,
): LocationWatcher {
  if (!geo || typeof geo.watchPosition !== 'function') {
    return { stop() {} };
  }
  const watchId = geo.watchPosition(
    (pos) => {
      const location: SavedLocation = {
        source: 'gps',
        latDeg: pos.coords.latitude,
        lonDeg: pos.coords.longitude,
        accuracyM: pos.coords.accuracy,
        timestampMs: pos.timestamp || Date.now(),
      };
      onUpdate({
        status: classifyLocationStatus(location),
        location,
      });
    },
    (err) => {
      onUpdate({
        status: mapGeolocationError(err.code),
        location: null,
      });
    },
    options,
  );
  let stopped = false;
  return {
    stop() {
      if (!stopped) {
        stopped = true;
        geo.clearWatch(watchId);
      }
    },
  };
}
