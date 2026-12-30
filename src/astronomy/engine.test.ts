import { describe, expect, it } from 'vitest';
import rawDataset from '../data/sky-dataset.generated.json';
import type { SkyDataset } from '../data/types';
import {
  angularSeparationDeg,
  createSkyTransform,
  eqjToUnitVector,
  equatorialJ2000ToHorizontal,
  evaluateVisibility,
  getGuideDeltas,
  getTwilightState,
  horizontalToEquatorialJ2000,
  identifyConstellationByGaze,
  identifyConstellationByRaDec,
  signedAzimuthDeltaDeg,
} from './engine';

const dataset = rawDataset as unknown as SkyDataset;

const MILAN = { latDeg: 45.4642, lonDeg: 9.19 };
const SYDNEY = { latDeg: -33.8688, lonDeg: 151.2093 };
const WINTER_NIGHT_UTC = new Date('2026-01-15T22:00:00Z');

describe('Astronomical engine adapter', () => {
  it('identifica correttamente Sirio, Vega e Polaris nelle rispettive costellazioni IAU', () => {
    expect(identifyConstellationByRaDec({ raDeg: 101.287, decDeg: -16.716 }).code).toBe('CMa');
    expect(identifyConstellationByRaDec({ raDeg: 279.235, decDeg: 38.784 }).code).toBe('Lyr');
    expect(identifyConstellationByRaDec({ raDeg: 37.955, decDeg: 89.264 }).code).toBe('UMi');
  });

  it('esegue round-trip RA/Dec -> Alt/Az -> RA/Dec entro 0.05°', () => {
    const original = { raDeg: 88.793, decDeg: 7.407 }; // Betelgeuse
    const hor = equatorialJ2000ToHorizontal(original, MILAN, WINTER_NIGHT_UTC);
    const back = horizontalToEquatorialJ2000(hor, MILAN, WINTER_NIGHT_UTC);
    expect(back.raDeg).toBeCloseTo(original.raDeg, 1);
    expect(back.decDeg).toBeCloseTo(original.decDeg, 1);
  });

  it('esegue round-trip Alt/Az -> RA/Dec -> Alt/Az entro 0.05°', () => {
    const gaze = { azimuthDeg: 185, altitudeDeg: 42 };
    const eqj = horizontalToEquatorialJ2000(gaze, MILAN, WINTER_NIGHT_UTC);
    const back = equatorialJ2000ToHorizontal(eqj, MILAN, WINTER_NIGHT_UTC);
    expect(angularSeparationDeg(gaze, back)).toBeLessThan(0.05);
  });

  it('gestisce Polaris circumpolare da Milano e la ritrova guardando verso di essa', () => {
    const polaris = { raDeg: 37.955, decDeg: 89.264 };
    const hor = equatorialJ2000ToHorizontal(polaris, MILAN, WINTER_NIGHT_UTC);
    expect(hor.altitudeDeg).toBeGreaterThan(43);
    expect(hor.altitudeDeg).toBeLessThan(48);
    expect(identifyConstellationByGaze(hor, MILAN, WINTER_NIGHT_UTC).code).toBe('UMi');
  });

  it('funziona nell’emisfero sud (Sydney)', () => {
    const acrux = { raDeg: 186.65, decDeg: -63.099 }; // Crux
    const hor = equatorialJ2000ToHorizontal(acrux, SYDNEY, WINTER_NIGHT_UTC);
    expect(Number.isFinite(hor.azimuthDeg)).toBe(true);
    expect(Number.isFinite(hor.altitudeDeg)).toBe(true);
    expect(identifyConstellationByRaDec(acrux).code).toBe('Cru');
  });

  it('gestisce wrap di azimut 359° -> 1° e delta Guidami', () => {
    expect(signedAzimuthDeltaDeg(359, 1)).toBeCloseTo(2, 6);
    expect(signedAzimuthDeltaDeg(1, 359)).toBeCloseTo(-2, 6);
    const guide = getGuideDeltas(
      { azimuthDeg: 355, altitudeDeg: 30 },
      { azimuthDeg: 5, altitudeDeg: 40 },
    );
    expect(guide.deltaAzDeg).toBeCloseTo(10, 5);
    expect(guide.deltaAltDeg).toBeCloseTo(10, 5);
    expect(guide.isNear).toBe(false);
  });

  it('gestisce zenit, visibilità e crepuscolo senza NaN', () => {
    const eqjZenith = horizontalToEquatorialJ2000(
      { azimuthDeg: 0, altitudeDeg: 90 },
      MILAN,
      WINTER_NIGHT_UTC,
    );
    expect(Number.isFinite(eqjZenith.raDeg)).toBe(true);
    expect(Number.isFinite(eqjZenith.decDeg)).toBe(true);

    // Regressione: +90°, -90° e valori vicini senza blocchi o NaN (politica geometrica '')
    for (const alt of [90, 89.99, -89.99, -90]) {
      const eq = horizontalToEquatorialJ2000(
        { azimuthDeg: 120, altitudeDeg: alt },
        MILAN,
        WINTER_NIGHT_UTC,
      );
      expect(Number.isFinite(eq.raDeg)).toBe(true);
      expect(Number.isFinite(eq.decDeg)).toBe(true);
    }

    expect(evaluateVisibility(-5)).toBe('hidden');
    expect(evaluateVisibility(10)).toBe('low');
    expect(evaluateVisibility(25)).toBe('good');
    expect(evaluateVisibility(55)).toBe('excellent');

    expect(getTwilightState(MILAN, WINTER_NIGHT_UTC)).toBe('night');
    expect(getTwilightState(MILAN, new Date('2026-06-21T12:00:00Z'))).toBe('day');
  });

  it('trasforma tutte le 2.871 stelle usando matrice precalcolata in pochi millisecondi', () => {
    const vectors = dataset.stars.map((s) => eqjToUnitVector(s[1], s[2]));
    const t0 = performance.now();
    const transform = createSkyTransform(MILAN, WINTER_NIGHT_UTC);
    const tMat = performance.now();
    let visible = 0;
    for (const [x, y, z] of vectors) {
      const h = transform.unitVectorToHorizontal(x, y, z);
      if (h.altitudeDeg > 0) visible++;
    }
    const tEnd = performance.now();
    expect(visible).toBeGreaterThan(1000);
    expect(tMat - t0).toBeLessThan(50);
    expect(tEnd - tMat).toBeLessThan(200);
  });
});
