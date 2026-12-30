/**
 * Case- and accent-insensitive search across Italian name, Latin name, IAU code, and brightest star.
 */
import type { SkyDataset } from '../data/types';

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface SearchHit {
  code: string;
  nameIt: string;
  nameLat: string;
  brightestStarName: string;
  relevance: number;
}

export function searchConstellations(dataset: SkyDataset, rawQuery: string): SearchHit[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return [];

  const hits: SearchHit[] = [];
  for (const c of dataset.constellations) {
    const star = dataset.stars[c.brightestStarIndex];
    const starName = star[4] ?? star[5] ?? '';
    const nIt = normalizeSearchText(c.nameIt);
    const nLat = normalizeSearchText(c.nameLat);
    const nCode = normalizeSearchText(c.code);
    const nStar = normalizeSearchText(starName);

    let relevance = 0;
    if (nCode === q) relevance = 100;
    else if (nIt === q || nLat === q) relevance = 95;
    else if (nIt.startsWith(q) || nLat.startsWith(q)) relevance = 80;
    else if (nStar === q) relevance = 75;
    else if (nIt.includes(q) || nLat.includes(q) || nCode.includes(q)) relevance = 50;
    else if (nStar.includes(q)) relevance = 40;

    if (relevance > 0) {
      hits.push({
        code: c.code,
        nameIt: c.nameIt,
        nameLat: c.nameLat,
        brightestStarName: starName || `ID ${star[0]}`,
        relevance,
      });
    }
  }

  return hits.sort((a, b) => b.relevance - a.relevance || a.nameIt.localeCompare(b.nameIt, 'it'));
}
