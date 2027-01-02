import { describe, expect, it } from 'vitest';
import rawDataset from '../data/sky-dataset.generated.json';
import type { SkyDataset } from '../data/types';
import { searchConstellations } from './search';
import { rankConstellations } from './visibility';

const dataset = rawDataset as unknown as SkyDataset;

describe('Prompt 8 — Search & Visibility ranking', () => {
  it('trova costellazioni per nome italiano, latino, codice IAU e stella', () => {
    expect(searchConstellations(dataset, 'orione')[0]?.code).toBe('Ori');
    expect(searchConstellations(dataset, 'lyra')[0]?.code).toBe('Lyr');
    expect(searchConstellations(dataset, 'UMi')[0]?.code).toBe('UMi');
    expect(searchConstellations(dataset, 'sirius')[0]?.code).toBe('CMa');
    expect(searchConstellations(dataset, 'Betelgeuse')[0]?.code).toBe('Ori');
  });

  it('gestisce accenti e query senza risultati', () => {
    expect(searchConstellations(dataset, 'bootes')[0]?.code).toBe('Boo');
    expect(searchConstellations(dataset, 'costellazioneinesistente')).toEqual([]);
  });

  it('ordina tutte le 88 costellazioni mettendo le visibili prima di quelle sotto orizzonte', () => {
    const ranked = rankConstellations(
      dataset,
      { latDeg: 45.4642, lonDeg: 9.19 },
      new Date('2026-01-15T22:00:00Z'),
    );
    expect(ranked).toHaveLength(88);
    expect(ranked[0].altitudeDeg).toBeGreaterThan(0);
    expect(ranked[ranked.length - 1].altitudeDeg).toBeLessThanOrEqual(0);
  });
});
