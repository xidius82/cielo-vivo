import { useState } from 'react';
import { clearSavedLocation } from '../location/storage';
import { resetCalibration } from '../sensors/calibration-storage';
import { resetSettings, saveSettings, type AppSettings } from '../storage/settings';

interface Props {
  settings: AppSettings;
  onSettingsChange: (next: AppSettings) => void;
  onClearAll: () => void;
}

export function SettingsScreen({ settings, onSettingsChange, onClearAll }: Props) {
  const [tab, setTab] = useState<'settings' | 'privacy' | 'credits'>('settings');

  const update = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    saveSettings(next);
    onSettingsChange(next);
  };

  return (
    <section className="panel-stack" aria-label="Impostazioni, privacy e crediti">
      <div className="btn-row">
        <button
          type="button"
          className={`action-button small ${tab === 'settings' ? '' : 'secondary'}`}
          onClick={() => setTab('settings')}
        >
          Impostazioni
        </button>
        <button
          type="button"
          className={`action-button small ${tab === 'privacy' ? '' : 'secondary'}`}
          onClick={() => setTab('privacy')}
        >
          Privacy
        </button>
        <button
          type="button"
          className={`action-button small ${tab === 'credits' ? '' : 'secondary'}`}
          onClick={() => setTab('credits')}
        >
          Crediti
        </button>
      </div>

      {tab === 'settings' && (
        <div className="panel-stack">
          <div className="info-card">
            <p className="info-title">Campo visivo: {settings.fovDeg}°</p>
            <div className="btn-row">
              <button
                type="button"
                className="action-button small secondary"
                onClick={() => update({ fovDeg: Math.max(30, settings.fovDeg - 5) })}
              >
                FOV -5°
              </button>
              <button
                type="button"
                className="action-button small secondary"
                onClick={() => update({ fovDeg: Math.min(80, settings.fovDeg + 5) })}
              >
                FOV +5°
              </button>
            </div>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="action-button small secondary"
              onClick={() => update({ showLines: !settings.showLines })}
            >
              Linee: {settings.showLines ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className="action-button small secondary"
              onClick={() => update({ showLabels: !settings.showLabels })}
            >
              Etichette: {settings.showLabels ? 'ON' : 'OFF'}
            </button>
          </div>
          <button
            type="button"
            className="action-button small secondary"
            onClick={() => update({ showBelowHorizon: !settings.showBelowHorizon })}
          >
            Mostra cielo sotto l&apos;orizzonte: {settings.showBelowHorizon ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="action-button secondary"
            onClick={() => {
              clearSavedLocation();
              resetCalibration();
              onSettingsChange(resetSettings());
              onClearAll();
            }}
          >
            Cancella tutti i dati locali
          </button>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="info-card">
          <p className="info-title">Privacy — solo sul dispositivo</p>
          <p className="info-body">
            Posizione e sensori sono elaborati esclusivamente in locale per i calcoli astronomici.
            Nessun account, analytics, camera, microfono o invio a server esterni.
          </p>
          <p className="info-body">
            In localStorage vengono salvati solo: ultima posizione (se impostata), offset di
            calibrazione e preferenze di visualizzazione.
          </p>
        </div>
      )}

      {tab === 'credits' && (
        <div className="info-card">
          <p className="info-title">Crediti e licenze (v0.1.0)</p>
          <p className="info-body">
            Stelle: HYG Database v4.1 — CC BY-SA 4.0 (solo dati derivati).
          </p>
          <p className="info-body">
            Linee: ofrohn/d3-celestial — BSD 3-Clause.
          </p>
          <p className="info-body">
            Motore: astronomy-engine 2.1.19 — MIT.
          </p>
          <p className="info-body">
            UI Toolkit: @wearables-ui-toolkit/mrbd 131.50.0 — Apache 2.0.
          </p>
        </div>
      )}
    </section>
  );
}
