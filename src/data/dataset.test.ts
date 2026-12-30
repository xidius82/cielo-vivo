import { describe, expect, it } from 'vitest';
import rawDataset from './sky-dataset.generated.json';
import type { SkyDataset } from './types';

const dataset = rawDataset as unknown as SkyDataset;

describe('Sky dataset validation', () => {
  it('contiene esattamente 88 costellazioni IAU univoche', () => {
    expect(dataset.constellations).toHaveLength(88);
    expect(dataset.meta.constellationCount).toBe(88);
    const codes = new Set(dataset.constellations.map((c) => c.code));
    expect(codes.size).toBe(88);
  });

  it('ha tutte le stelle con coordinate e magnitudini valide', () => {
    expect(dataset.stars.length).toBe(dataset.meta.starCount);
    const seenIds = new Set<number>();
    for (const [id, raDeg, decDeg, mag] of dataset.stars) {
      expect(Number.isFinite(id)).toBe(true);
      expect(seenIds.has(id)).toBe(false);
      seenIds.add(id);
      expect(raDeg).toBeGreaterThanOrEqual(0);
      expect(raDeg).toBeLessThan(360);
      expect(decDeg).toBeGreaterThanOrEqual(-90);
      expect(decDeg).toBeLessThanOrEqual(90);
      expect(Number.isFinite(mag)).toBe(true);
    }
  });

  it('ha endpoint validi e nessuna costellazione senza linee', () => {
    expect(dataset.meta.unmatchedLineEndpoints).toBe(0);
    let totalSegs = 0;
    for (const c of dataset.constellations) {
      expect(c.lines.length, `${c.code} should have lines`).toBeGreaterThan(0);
      expect(c.brightestStarIndex).toBeGreaterThanOrEqual(0);
      expect(c.brightestStarIndex).toBeLessThan(dataset.stars.length);
      for (const [a, b] of c.lines) {
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThan(dataset.stars.length);
        expect(b).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThan(dataset.stars.length);
        expect(a).not.toBe(b);
        totalSegs++;
      }
    }
    expect(totalSegs).toBe(dataset.meta.segmentCount);
  });

  it('include Sirio, Vega e Polaris con costellazione e coordinate attese', () => {
    const byName = (name: string) =>
      dataset.stars.find((s) => s[4]?.toLowerCase() === name.toLowerCase());

    const sirius = byName('Sirius');
    expect(sirius).toBeDefined();
    expect(sirius![6]).toBe('CMa');
    expect(sirius![1]).toBeCloseTo(101.29, 1);
    expect(sirius![2]).toBeCloseTo(-16.72, 1);

    const vega = byName('Vega');
    expect(vega).toBeDefined();
    expect(vega![6]).toBe('Lyr');
    expect(vega![1]).toBeCloseTo(279.23, 1);
    expect(vega![2]).toBeCloseTo(38.78, 1);

    const polaris = byName('Polaris');
    expect(polaris).toBeDefined();
    expect(polaris![6]).toBe('UMi');
    expect(polaris![2]).toBeGreaterThan(88.5);
  });

  it('gestisce Serpens come unica costellazione IAU con entrambi i gruppi di linee', () => {
    const ser = dataset.constellations.filter((c) => c.code === 'Ser');
    expect(ser).toHaveLength(1);
    expect(ser[0].nameLat).toBe('Serpens');
    expect(ser[0].nameIt).toBe('Serpente');
    expect(ser[0].lines.length).toBeGreaterThan(10);
  });
});
