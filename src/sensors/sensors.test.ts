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
  forwardVectorToGaze,
  isSampleStale,
  orientationToForwardVector,
  orientationToGaze,
  smoothForwardVector,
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

  it('segue rotazioni rapide di 45°, 90° e 135° tramite vettore 3D continuo senza tornare al centro', () => {
    const base = orientationToForwardVector({ alpha: 0, beta: 90, gamma: 0, absolute: true, timestampMs: 1 })!;
    for (const delta of [45, 90, 135]) {
      const next = orientationToForwardVector({ alpha: delta, beta: 90, gamma: 0, absolute: true, timestampMs: 2 })!;
      const sm = smoothForwardVector(base, next, 0.25, 0.4);
      const baseGaze = forwardVectorToGaze(base);
      const nextGaze = forwardVectorToGaze(next);
      const smGaze = forwardVectorToGaze(sm);
      expect(Number.isFinite(smGaze.azimuthDeg)).toBe(true);
      expect(Number.isFinite(smGaze.altitudeDeg)).toBe(true);
      // Verify smoothed vector actually moved significantly toward target, not back to center
      const dSm = Math.abs(smGaze.azimuthDeg - baseGaze.azimuthDeg);
      const dNext = Math.abs(nextGaze.azimuthDeg - baseGaze.azimuthDeg);
      const normSm = dSm > 180 ? 360 - dSm : dSm;
      const normNext = dNext > 180 ? 360 - dNext : dNext;
      expect(normSm).toBeGreaterThan(normNext * 0.6);
    }
  });

  it('gestisce attraversamento 350° -> 10° e pitch +60° -> -60° senza NaN', () => {
    const v1 = orientationToForwardVector({ alpha: 350, beta: 90, gamma: 0, absolute: true, timestampMs: 1 })!;
    const v2 = orientationToForwardVector({ alpha: 10, beta: 90, gamma: 0, absolute: true, timestampMs: 2 })!;
    const sm = smoothForwardVector(v1, v2, 0.5, 0);
    const g = forwardVectorToGaze(sm);
    expect(Number.isFinite(g.azimuthDeg)).toBe(true);
    expect(Number.isFinite(g.altitudeDeg)).toBe(true);

    let prev = orientationToForwardVector({ alpha: 0, beta: 150, gamma: 0, absolute: true, timestampMs: 1 });
    for (const beta of [130, 110, 90, 70, 50, 30]) {
      const next = orientationToForwardVector({ alpha: 0, beta, gamma: 0, absolute: true, timestampMs: 2 })!;
      prev = smoothForwardVector(prev, next, 0.5, 0);
      const pg = forwardVectorToGaze(prev);
      expect(Number.isFinite(pg.azimuthDeg)).toBe(true);
      expect(Number.isFinite(pg.altitudeDeg)).toBe(true);
    }
    expect(forwardVectorToGaze(prev!).altitudeDeg).toBeLessThan(0);
  });

  it('mantiene l’ultimo azimut valido al nadir (-90°) e allo zenit (+90°)', () => {
    const nadirVec = orientationToForwardVector({ alpha: 15, beta: 0, gamma: 0, absolute: true, timestampMs: 1 })!;
    const nadirGaze = forwardVectorToGaze(nadirVec, undefined, 120);
    expect(nadirGaze.altitudeDeg).toBeCloseTo(-90, 1);
    expect(nadirGaze.azimuthDeg).toBe(120);

    const zenithVec = orientationToForwardVector({ alpha: 240, beta: 180, gamma: 0, absolute: true, timestampMs: 2 })!;
    const zenithGaze = forwardVectorToGaze(zenithVec, undefined, 120);
    expect(zenithGaze.altitudeDeg).toBeCloseTo(90, 1);
    expect(zenithGaze.azimuthDeg).toBe(120);
  });

  it('rispetta i target di lag medio in movimento (30/60/90°/s)', () => {
    const dt = 0.05; // 20 Hz (50ms throttle)
    for (const [speed, maxLag] of [[30, 2.0], [60, 4.0], [90, 6.0]] as const) {
      let prev = orientationToForwardVector({ alpha: 0, beta: 90, gamma: 0, absolute: true, timestampMs: 0 });
      const lags: number[] = [];
      const steps = 40; // 2 seconds
      for (let i = 1; i <= steps; i++) {
        const trueAz = speed * i * dt;
        const next = orientationToForwardVector({ alpha: trueAz, beta: 90, gamma: 0, absolute: true, timestampMs: i * 50 })!;
        prev = smoothForwardVector(prev, next);
        if (i >= steps / 2) {
          const g = forwardVectorToGaze(prev);
          let err = Math.abs(trueAz - g.azimuthDeg);
          if (err > 180) err = 360 - err;
          lags.push(err);
        }
      }
      const avgLag = lags.reduce((a, b) => a + b, 0) / lags.length;
      expect(avgLag).toBeLessThanOrEqual(maxLag);
    }
  });

  it('mantiene azimut coerente in entrata/uscita nadir (-90°) e zenit (+90°) da 0/90/180/270°', () => {
    for (const startAz of [0, 90, 120, 180, 270]) {
      // Nadir sequence: 90 -> 30 -> 0 -> 30 -> 90
      let lastAz = startAz;
      let prev: ReturnType<typeof orientationToForwardVector> = null;
      for (const beta of [90, 60, 30, 10, 0, 10, 30, 60, 90]) {
        const v = orientationToForwardVector({ alpha: startAz, beta, gamma: 0, absolute: true, timestampMs: 1 })!;
        prev = smoothForwardVector(prev, v);
        const g = forwardVectorToGaze(prev, undefined, lastAz);
        if (Math.abs(g.altitudeDeg) < 85) lastAz = g.azimuthDeg;
        let diff = Math.abs(g.azimuthDeg - startAz);
        if (diff > 180) diff = 360 - diff;
        expect(diff).toBeLessThanOrEqual(1);
      }

      // Zenith sequence: 90 -> 150 -> 180 -> 150 -> 90
      lastAz = startAz;
      prev = null;
      for (const beta of [90, 120, 150, 170, 180, 170, 150, 120, 90]) {
        const v = orientationToForwardVector({ alpha: startAz, beta, gamma: 0, absolute: true, timestampMs: 1 })!;
        prev = smoothForwardVector(prev, v);
        const g = forwardVectorToGaze(prev, undefined, lastAz);
        if (Math.abs(g.altitudeDeg) < 85) lastAz = g.azimuthDeg;
        let diff = Math.abs(g.azimuthDeg - startAz);
        if (diff > 180) diff = 360 - diff;
        expect(diff).toBeLessThanOrEqual(1);
      }
    }
  });

  it('avvio diretto a beta=0/180 senza storia e jitter polare rimangono stabili', () => {
    const gNadir = orientationToGaze({ alpha: 37, beta: 0, gamma: 0, absolute: true, timestampMs: 1 });
    const gZenith = orientationToGaze({ alpha: 215, beta: 180, gamma: 0, absolute: true, timestampMs: 1 });
    expect(gNadir!.azimuthDeg).toBe(0);
    expect(gZenith!.azimuthDeg).toBe(0);

    // Polar jitter (±1° for 60 samples = 3s at 20Hz) must not oscillate azimuth
    let lastAz = 120;
    for (let i = 0; i < 60; i++) {
      const alphaNoise = 120 + (i % 2 === 0 ? 1 : -1);
      const betaNoise = i % 2 === 0 ? 1 : 0;
      const g = orientationToGaze(
        { alpha: alphaNoise, beta: betaNoise, gamma: 0, absolute: true, timestampMs: i * 50 },
        undefined,
        lastAz,
      )!;
      expect(g.azimuthDeg).toBe(120);
    }
  });

  it('ignora webkitCompassHeading in modalità glasses-direct', () => {
    for (const compass of [undefined, 10, 359]) {
      const g = orientationToGaze({
        alpha: 120,
        beta: 90,
        gamma: 0,
        absolute: true,
        webkitCompassHeading: compass,
        timestampMs: 1,
      })!;
      expect(g.azimuthDeg).toBeCloseTo(120, 1);
    }
  });
});
