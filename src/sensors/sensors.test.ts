import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_CALIBRATION,
  loadCalibration,
  resetCalibration,
  saveCalibration,
} from './calibration-storage';
import {
  applyCalibration,
  cardinalLabelIt,
  evaluateReliability,
  isSampleStale,
  orientationToGaze,
  smoothGaze,
  startOrientationListener,
} from './orientation';

function createMemoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => Array.from(m.keys())[i] ?? null,
    removeItem: (k) => {
      m.delete(k);
    },
    setItem: (k, v) => {
      m.set(k, v);
    },
  };
}

describe('Sensors & calibration', () => {
  it('converte orientamenti cardinali e zenith/nadir senza NaN', () => {
    const horizon = orientationToGaze({
      alpha: 0,
      beta: 90,
      gamma: 0,
      absolute: true,
      timestampMs: 1,
    });
    expect(horizon).not.toBeNull();
    expect(Number.isFinite(horizon!.azimuthDeg)).toBe(true);
    expect(horizon!.altitudeDeg).toBeCloseTo(0, 1);

    const zenith = orientationToGaze({
      alpha: 0,
      beta: 180,
      gamma: 0,
      absolute: true,
      timestampMs: 1,
    });
    expect(zenith!.altitudeDeg).toBeCloseTo(90, 1);

    const nadir = orientationToGaze({
      alpha: 0,
      beta: 0,
      gamma: 0,
      absolute: true,
      timestampMs: 1,
    });
    expect(nadir!.altitudeDeg).toBeCloseTo(-90, 1);
  });

  it('restituisce null con alpha/beta/gamma nulli', () => {
    expect(
      orientationToGaze({ alpha: null, beta: 45, gamma: 0, absolute: false, timestampMs: 1 }),
    ).toBeNull();
  });

  it('applica smoothing circolare senza salti tra 359° e 1°', () => {
    const s = smoothGaze({ azimuthDeg: 359, altitudeDeg: 20 }, { azimuthDeg: 1, altitudeDeg: 20 }, 0.5, 0);
    expect(s.azimuthDeg < 2 || s.azimuthDeg > 358).toBe(true);
  });

  it('gestisce offset calibrazione, persistenza e reset', () => {
    const store = createMemoryStorage();
    const saved = {
      schemaVersion: 1 as const,
      azimuthOffsetDeg: 5,
      altitudeOffsetDeg: -2,
      updatedAtUtc: '2026-12-30T12:00:00Z',
    };
    saveCalibration(saved, store);
    const loaded = loadCalibration(store);
    expect(loaded).toEqual(saved);

    const adj = applyCalibration({ azimuthDeg: 358, altitudeDeg: 10 }, loaded);
    expect(adj.azimuthDeg).toBeCloseTo(3, 5);
    expect(adj.altitudeDeg).toBeCloseTo(8, 5);

    expect(resetCalibration(store)).toEqual(DEFAULT_CALIBRATION);
    expect(loadCalibration(store)).toEqual(DEFAULT_CALIBRATION);
  });

  it('valuta affidabilità, direzione cardinale e dato obsoleto', () => {
    expect(cardinalLabelIt(0)).toBe('N');
    expect(cardinalLabelIt(90)).toBe('E');
    expect(cardinalLabelIt(180)).toBe('S');
    expect(cardinalLabelIt(270)).toBe('O');
    expect(evaluateReliability('active-relative', DEFAULT_CALIBRATION)).toBe('needs-calibration');
    expect(evaluateReliability('denied', DEFAULT_CALIBRATION)).toBe('unavailable');
    expect(evaluateReliability('active-absolute', { ...DEFAULT_CALIBRATION, updatedAtUtc: '2026-01-01' })).toBe('good');
    expect(isSampleStale(1000, 5000)).toBe(true);
  });

  it('gestisce API assente e cleanup listener', async () => {
    const statuses: string[] = [];
    const ctrlNone = await startOrientationListener(() => {}, (s) => statuses.push(s), undefined);
    ctrlNone.stop();
    expect(statuses).toContain('unsupported');

    const removeEventListener = vi.fn();
    const fakeWin = {
      DeviceOrientationEvent: {},
      ondeviceorientationabsolute: null,
      addEventListener: vi.fn(),
      removeEventListener,
    } as unknown as Window;
    const ctrl = await startOrientationListener(() => {}, () => {}, fakeWin);
    ctrl.stop();
    expect(removeEventListener).toHaveBeenCalledTimes(1);
  });
});
