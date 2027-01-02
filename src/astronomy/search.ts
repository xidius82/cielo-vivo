/**
 * Case- and accent-insensitive search across Italian name, Latin name, IAU code,
 * and ALL proper star names / Bayer designations in the dataset.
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
  matchedStarName?: string;
  relevance: number;
}

export function searchConstellations(dataset: SkyDataset, rawQuery: string): SearchHit[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return [];

  // Index all proper/Bayer star names per constellation
  const starsByCon = new Map<string, string[]>();
  for (const s of dataset.stars) {
    const code = s[6];
    if (!code) continue;
    const list = starsByCon.get(code) ?? [];
    if (s[4]) list.push(s[4]);
    if (s[5]) list.push(s[5]);
    starsByCon.set(code, list);
  }

  const hits: SearchHit[] = [];
  for (const c of dataset.constellations) {
    const star = dataset.stars[c.brightestStarIndex];
    const brightestName = star[4] ?? star[5] ?? '';
    const nIt = normalizeSearchText(c.nameIt);
    const nLat = normalizeSearchText(c.nameLat);
    const nCode = normalizeSearchText(c.code);
    const nStar = normalizeSearchText(brightestName);

    let relevance = 0;
    let matchedStarName: string | undefined;

    if (nCode === q) relevance = 100;
    else if (nIt === q || nLat === q) relevance = 95;
    else if (nIt.startsWith(q) || nLat.startsWith(q)) relevance = 80;
    else if (nStar === q) relevance = 75;
    else if (nIt.includes(q) || nLat.includes(q) || nCode.includes(q)) relevance = 50;
    else if (nStar.includes(q)) relevance = 40;
    else {
      // Check all other proper/Bayer names in this constellation
      const conStars = starsByCon.get(c.code) ?? [];
      for (const name of conStars) {
        const nn = normalizeSearchText(name);
        if (nn === q) {
          relevance = 70;
          matchedStarName = name;
          break;
        }
        if (nn.includes(q) && relevance < 35) {
          relevance = 35;
          matchedStarName = name;
        }
      }
    }

    if (relevance > 0) {
      hits.push({
        code: c.code,
        nameIt: c.nameIt,
        nameLat: c.nameLat,
        brightestStarName: brightestName || `ID ${star[0]}`,
        matchedStarName,
        relevance,
      });
    }
  }

  return hits.sort((a, b) => b.relevance - a.relevance || a.nameIt.localeCompare(b.nameIt, 'it'));
}
