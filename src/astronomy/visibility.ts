/**
 * Visibility scoring & ranking for the 88 IAU constellations.
 */
import type { SkyDataset } from '../data/types';
import { createSkyTransform, eqjToUnitVector, evaluateVisibility } from './engine';
import type { ObserverLocation, VisibilityBand } from './types';

export interface ConstellationVisibilityItem {
  code: string;
  nameIt: string;
  nameLat: string;
  brightestStarName: string;
  brightestStarMag: number;
  azimuthDeg: number;
  altitudeDeg: number;
  band: VisibilityBand;
  score: number;
}

export function rankConstellations(
  dataset: SkyDataset,
  observer: ObserverLocation,
  dateUtc: Date,
): ConstellationVisibilityItem[] {
  const transform = createSkyTransform(observer, dateUtc);

  const items: ConstellationVisibilityItem[] = dataset.constellations.map((c) => {
    const star = dataset.stars[c.brightestStarIndex];
    const [x, y, z] = eqjToUnitVector(star[1], star[2]);
    const hor = transform.unitVectorToHorizontal(x, y, z);
    const band = evaluateVisibility(hor.altitudeDeg);
    // Transparent score: altitude above horizon weighted by brightness
    const score =
      hor.altitudeDeg <= 0
        ? hor.altitudeDeg
        : hor.altitudeDeg + Math.max(0, 6 - star[3]) * 5;
    return {
      code: c.code,
      nameIt: c.nameIt,
      nameLat: c.nameLat,
      brightestStarName: star[4] ?? star[5] ?? `ID ${star[0]}`,
      brightestStarMag: star[3],
      azimuthDeg: hor.azimuthDeg,
      altitudeDeg: hor.altitudeDeg,
      band,
      score,
    };
  });

  return items.sort((a, b) => b.score - a.score);
}
