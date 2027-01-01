import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, resetSettings, saveSettings } from './settings';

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

describe('Prompt 9 — Settings persistence', () => {
  it('salva, carica, valida limiti e resetta le impostazioni', () => {
    const store = createMemoryStorage();
    saveSettings(
      { schemaVersion: 1, fovDeg: 60, showLines: false, showLabels: true, showBelowHorizon: false },
      store,
    );
    expect(loadSettings(store)).toEqual({
      schemaVersion: 1,
      fovDeg: 60,
      showLines: false,
      showLabels: true,
      showBelowHorizon: false,
    });
    store.setItem('cielo_vivo_settings_v1', '{invalid');
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.showBelowHorizon).toBe(true);
    expect(resetSettings(store)).toEqual(DEFAULT_SETTINGS);
  });
});
