/**
 * Cielo Vivo — Types for the offline astronomical dataset.
 * Derived star data is governed by CC BY-SA 4.0 (HYG v4.1).
 * Constellation line geometry is derived from d3-celestial (BSD-3-Clause).
 */

/** Compact star tuple: [id, raDeg, decDeg, mag, name, bayer, iau] */
export type CompactStar = [
  id: number,
  raDeg: number,
  decDeg: number,
  mag: number,
  name: string | null,
  bayer: string | null,
  iau: string,
];

/** Line segment referencing star indices inside `stars[]` */
export type LineSegment = [fromIndex: number, toIndex: number];

export interface ConstellationRecord {
  code: string;
  nameLat: string;
  nameIt: string;
  brightestStarIndex: number;
  lines: LineSegment[];
}

export interface SkyDataset {
  meta: {
    version: string;
    epoch: 'J2000';
    raUnit: 'degrees';
    decUnit: 'degrees';
    magLimit: number;
    starCount: number;
    segmentCount: number;
    constellationCount: number;
    unmatchedLineEndpoints: number;
    sources: {
      hyg: {
        file: string;
        sha256: string;
        license: string;
      };
      lines: {
        file: string;
        sha256: string;
        license: string;
      };
    };
  };
  stars: CompactStar[];
  constellations: ConstellationRecord[];
}
