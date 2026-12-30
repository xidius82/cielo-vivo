import { describe, expect, it, vi } from 'vitest';
import {
  classifyLocationStatus,
  requestCurrentLocation,
  startLocationWatch,
} from './geolocation';
import { clearSavedLocation, loadSavedLocation, saveLocation } from './storage';
import { validateLatitude, validateLongitude } from './validation';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

function createMockGeo(impl: Partial<Geolocation>): Geolocation {
  return {
    getCurrentPosition: impl.getCurrentPosition ?? vi.fn(),
    watchPosition: impl.watchPosition ?? vi.fn(() => 42),
    clearWatch: impl.clearWatch ?? vi.fn(),
  };
}

describe('Location & permissions', () => {
  it('gestisce GPS con successo', async () => {
    const geo = createMockGeo({
      getCurrentPosition: (ok) =>
        ok({
          coords: { latitude: 45.46, longitude: 9.19, accuracy: 25 } as GeolocationCoordinates,
          timestamp: Date.now(),
        } as GeolocationPosition),
    });
    const res = await requestCurrentLocation(geo);
    expect(res.status).toBe('granted-gps');
    expect(res.location?.source).toBe('gps');
    expect(res.location?.latDeg).toBeCloseTo(45.46, 2);
  });

  it('gestisce permesso negato, non disponibile e timeout', async () => {
    for (const [code, expected] of [
      [1, 'denied'],
      [2, 'unavailable'],
      [3, 'timeout'],
    ] as const) {
      const geo = createMockGeo({
        getCurrentPosition: (_ok, err) =>
          err?.({ code, message: 'err' } as GeolocationPositionError),
      });
      const res = await requestCurrentLocation(geo);
      expect(res.status).toBe(expected);
      expect(res.location).toBeNull();
    }
  });

  it('classifica GPS obsoleto o poco accurato', () => {
    const now = Date.now();
    expect(
      classifyLocationStatus(
        { source: 'gps', latDeg: 45, lonDeg: 9, accuracyM: 1200, timestampMs: now },
        now,
      ),
    ).toBe('stale-or-inaccurate');
    expect(
      classifyLocationStatus(
        { source: 'gps', latDeg: 45, lonDeg: 9, accuracyM: 20, timestampMs: now - 60 * 60 * 1000 },
        now,
      ),
    ).toBe('stale-or-inaccurate');
  });

  it('esegue cleanup di watchPosition una sola volta', () => {
    const clearWatch = vi.fn();
    const geo = createMockGeo({ watchPosition: () => 99, clearWatch });
    const watcher = startLocationWatch(() => {}, geo);
    watcher.stop();
    watcher.stop();
    expect(clearWatch).toHaveBeenCalledTimes(1);
    expect(clearWatch).toHaveBeenCalledWith(99);
  });

  it('valida coordinate manuali con virgola o punto decimale', () => {
    expect(validateLatitude('45,4642')).toEqual({ ok: true, value: 45.4642 });
    expect(validateLatitude('-33.8688')).toEqual({ ok: true, value: -33.8688 });
    expect(validateLatitude('95').ok).toBe(false);
    expect(validateLongitude('9,19')).toEqual({ ok: true, value: 9.19 });
    expect(validateLongitude('-181').ok).toBe(false);
  });

  it('salva, carica, ignora dati corrotti e cancella la posizione locale', () => {
    const store = createMemoryStorage();
    saveLocation(
      { source: 'manual', latDeg: 45.46, lonDeg: 9.19, timestampMs: 123456 },
      store,
    );
    expect(loadSavedLocation(store)?.source).toBe('manual');
    store.setItem('cielo_vivo_location_v1', '{broken-json');
    expect(loadSavedLocation(store)).toBeNull();
    clearSavedLocation(store);
    expect(loadSavedLocation(store)).toBeNull();
  });
});
