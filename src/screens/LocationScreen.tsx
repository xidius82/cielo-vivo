import { useState } from 'react';
import { requestCurrentLocation } from '../location/geolocation';
import { clearSavedLocation, saveLocation } from '../location/storage';
import type { LocationState, SavedLocation } from '../location/types';
import { validateLatitude, validateLongitude } from '../location/validation';

interface Props {
  locationState: LocationState;
  onChange: (next: LocationState) => void;
}

export function LocationScreen({ locationState, onChange }: Props) {
  const [manualMode, setManualMode] = useState(false);
  const [latInput, setLatInput] = useState(
    locationState.location ? String(locationState.location.latDeg) : '',
  );
  const [lonInput, setLonInput] = useState(
    locationState.location ? String(locationState.location.lonDeg) : '',
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleRequestGps = async () => {
    setFormError(null);
    setManualMode(false);
    onChange({ status: 'requesting', location: locationState.location });
    const next = await requestCurrentLocation();
    if (next.location) {
      saveLocation(next.location);
    }
    onChange(next);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const latRes = validateLatitude(latInput);
    if (!latRes.ok) {
      setFormError(latRes.error ?? 'Latitudine non valida.');
      return;
    }
    const lonRes = validateLongitude(lonInput);
    if (!lonRes.ok) {
      setFormError(lonRes.error ?? 'Longitudine non valida.');
      return;
    }
    const loc: SavedLocation = {
      source: 'manual',
      latDeg: latRes.value!,
      lonDeg: lonRes.value!,
      timestampMs: Date.now(),
    };
    saveLocation(loc);
    setFormError(null);
    setManualMode(false);
    onChange({ status: 'manual', location: loc });
  };

  const handleClear = () => {
    clearSavedLocation();
    setLatInput('');
    setLonInput('');
    setFormError(null);
    onChange({ status: 'idle', location: null });
  };

  const loc = locationState.location;

  return (
    <section className="panel-stack" aria-label="Posizione osservatore">
      <div className="info-card">
        <p className="info-title">
          Sorgente: {loc ? (loc.source === 'gps' ? 'GPS' : 'Manuale') : 'Non impostata'}
        </p>
        <p className="info-body">
          La posizione serve solo per calcolare quali costellazioni sono sopra
          l&apos;orizzonte. Resta salvata localmente sul dispositivo.
        </p>
        {loc && (
          <p className="info-meta">
            Lat {loc.latDeg.toFixed(2)}° · Lon {loc.lonDeg.toFixed(2)}°
            {typeof loc.accuracyM === 'number' ? ` · ±${Math.round(loc.accuracyM)} m` : ''}
          </p>
        )}
        {locationState.status === 'requesting' && (
          <p className="status-accent">Richiesta GPS in corso…</p>
        )}
        {locationState.errorMessage && (
          <p className="status-warn" role="alert">
            {locationState.errorMessage}
          </p>
        )}
      </div>

      {manualMode ? (
        <form className="panel-stack" onSubmit={handleSaveManual} noValidate>
          <label className="field-label">
            Latitudine (-90..90)
            <input
              type="text"
              inputMode="decimal"
              className="field-input"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              placeholder="es. 45,46"
            />
          </label>
          <label className="field-label">
            Longitudine (-180..180)
            <input
              type="text"
              inputMode="decimal"
              className="field-input"
              value={lonInput}
              onChange={(e) => setLonInput(e.target.value)}
              placeholder="es. 9,19"
            />
          </label>
          {formError && (
            <p className="status-warn" role="alert">
              {formError}
            </p>
          )}
          <div className="btn-row">
            <button type="submit" className="action-button">
              Salva coordinate
            </button>
            <button
              type="button"
              className="action-button secondary"
              onClick={() => setManualMode(false)}
            >
              Annulla
            </button>
          </div>
        </form>
      ) : (
        <div className="btn-col">
          <button type="button" className="action-button" onClick={handleRequestGps}>
            {locationState.status === 'denied' ||
            locationState.status === 'timeout' ||
            locationState.status === 'unavailable'
              ? 'Riprova GPS'
              : 'Usa posizione GPS'}
          </button>
          <button
            type="button"
            className="action-button secondary"
            onClick={() => setManualMode(true)}
          >
            Inserisci manualmente
          </button>
          {loc && (
            <button type="button" className="action-button secondary" onClick={handleClear}>
              Cancella posizione salvata
            </button>
          )}
        </div>
      )}
    </section>
  );
}
