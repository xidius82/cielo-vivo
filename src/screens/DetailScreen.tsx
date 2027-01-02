import { useMemo } from 'react';
import {
  equatorialJ2000ToHorizontal,
  evaluateVisibility,
  getGuideDeltas,
} from '../astronomy/engine';
import rawDataset from '../data/sky-dataset.generated.json';
import type { SkyDataset } from '../data/types';
import type { SavedLocation } from '../location/types';
import { cardinalLabelIt } from '../sensors/orientation';

const dataset = rawDataset as unknown as SkyDataset;

interface Props {
  code: string;
  location: SavedLocation | null;
  currentGaze: { azimuthDeg: number; altitudeDeg: number } | null;
  onOpenLive: () => void;
}

export function DetailScreen({ code, location, currentGaze, onOpenLive }: Props) {
  const record = dataset.constellations.find((c) => c.code === code) ?? dataset.constellations[0];
  const brightest = dataset.stars[record.brightestStarIndex];

  const hor = useMemo(() => {
    if (!location) return null;
    return equatorialJ2000ToHorizontal(
      { raDeg: brightest[1], decDeg: brightest[2] },
      { latDeg: location.latDeg, lonDeg: location.lonDeg },
      new Date(),
    );
  }, [location, brightest]);

  const guide = hor && currentGaze ? getGuideDeltas(currentGaze, hor, 5) : null;
  const band = hor ? evaluateVisibility(hor.altitudeDeg) : null;

  return (
    <section className="panel-stack" aria-label={`Dettaglio ${record.nameIt}`}>
      <div className="info-card">
        <p className="live-title">
          {record.nameIt} ({record.nameLat} · {record.code})
        </p>
        <p className="info-body">
          Stella più luminosa: {brightest[4] ?? brightest[5] ?? `ID ${brightest[0]}`} (mag{' '}
          {brightest[3]}). Segmenti figura: {record.lines.length}.
        </p>
        {hor && (
          <p className="info-meta">
            Target (stella più luminosa): Az {Math.round(hor.azimuthDeg)}° ({cardinalLabelIt(hor.azimuthDeg)})
            · Alt {Math.round(hor.altitudeDeg)}° ·{' '}
            {hor.altitudeDeg < 0
              ? 'Sotto orizzonte'
              : hor.altitudeDeg === 0
                ? "Sull'orizzonte"
                : band === 'low'
                  ? 'Bassa'
                  : 'Visibile'}
          </p>
        )}
      </div>

      {guide ? (
        <div className="info-card">
          <p className="info-title">
            {guide.isNear ? 'Ci sei quasi (entro 5°)' : 'Guidami (approssimativo)'}
          </p>
          <p className="live-readout">
            {guide.deltaAzDeg >= 0
              ? `Destra ${Math.round(guide.deltaAzDeg)}°`
              : `Sinistra ${Math.round(Math.abs(guide.deltaAzDeg))}°`}{' '}
            ·{' '}
            {guide.deltaAltDeg >= 0
              ? `Su ${Math.round(guide.deltaAltDeg)}°`
              : `Giù ${Math.round(Math.abs(guide.deltaAltDeg))}°`}
          </p>
          <p className="info-meta">Distanza angolare: {Math.round(guide.angularSepDeg)}°</p>
        </div>
      ) : (
        <div className="info-card">
          <p className="info-title">Guida non attiva</p>
          <p className="info-body">Avvia i sensori in Guarda il cielo per la guida.</p>
        </div>
      )}

      <button type="button" className="action-button" onClick={onOpenLive}>
        Apri Guarda il cielo
      </button>
    </section>
  );
}
