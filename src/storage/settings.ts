/**
 * Versioned localStorage settings for Cielo Vivo.
 */

export interface AppSettings {
  schemaVersion: 1;
  fovDeg: number;
  showLines: boolean;
  showLabels: boolean;
  showBelowHorizon: boolean;
}

const STORAGE_KEY = 'cielo_vivo_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  schemaVersion: 1,
  fovDeg: 50,
  showLines: true,
  showLabels: true,
  showBelowHorizon: true,
};

export function loadSettings(
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): AppSettings {
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    if (parsed.schemaVersion !== 1) return { ...DEFAULT_SETTINGS };
    return {
      schemaVersion: 1,
      fovDeg:
        typeof parsed.fovDeg === 'number' && Number.isFinite(parsed.fovDeg)
          ? Math.max(30, Math.min(80, parsed.fovDeg))
          : DEFAULT_SETTINGS.fovDeg,
      showLines: typeof parsed.showLines === 'boolean' ? parsed.showLines : DEFAULT_SETTINGS.showLines,
      showLabels: typeof parsed.showLabels === 'boolean' ? parsed.showLabels : DEFAULT_SETTINGS.showLabels,
      showBelowHorizon:
        typeof parsed.showBelowHorizon === 'boolean'
          ? parsed.showBelowHorizon
          : DEFAULT_SETTINGS.showBelowHorizon,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(
  settings: AppSettings,
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function resetSettings(
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null,
): AppSettings {
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return { ...DEFAULT_SETTINGS };
}
