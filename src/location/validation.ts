/**
 * Manual coordinate parsing & validation (supports comma and dot decimal separators).
 */

export interface CoordinateParseResult {
  ok: boolean;
  value?: number;
  error?: string;
}

export function parseDecimalCoordinate(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function validateLatitude(raw: string): CoordinateParseResult {
  const value = parseDecimalCoordinate(raw);
  if (value === null) {
    return { ok: false, error: 'Inserisci una latitudine numerica valida (es. 45,46 o 45.46).' };
  }
  if (value < -90 || value > 90) {
    return { ok: false, error: 'La latitudine deve essere compresa tra -90 e +90.' };
  }
  return { ok: true, value };
}

export function validateLongitude(raw: string): CoordinateParseResult {
  const value = parseDecimalCoordinate(raw);
  if (value === null) {
    return { ok: false, error: 'Inserisci una longitudine numerica valida (es. 9,19 o 9.19).' };
  }
  if (value < -180 || value > 180) {
    return { ok: false, error: 'La longitudine deve essere compresa tra -180 e +180.' };
  }
  return { ok: true, value };
}
