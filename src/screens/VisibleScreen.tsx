import { useMemo } from 'react';
import { rankConstellations } from '../astronomy/visibility';
import rawDataset from '../data/sky-dataset.generated.json';
import type { SkyDataset } from '../data/types';
import type { SavedLocation } from '../location/types';
import { cardinalLabelIt } from '../sensors/orientation';

const dataset = rawDataset as unknown as SkyDataset;

interface Props {
  location: SavedLocation | null;
  onGoLocation: () => void;
  onSelectConstellation: (code: string) => void;
}

const BAND_LABELS: Record<string, string> = {
  excellent: 'Ottima',
  good: 'Buona',
  low: 'Bassa',
  hidden: 'Sotto orizzonte',
};

export function VisibleScreen({ location, onGoLocation, onSelectConstellation }: Props) {
  const ranked = useMemo(() => {
    if (!location) return [];
    return rankConstellations(
      dataset,
      { latDeg: location.latDeg, lonDeg: location.lonDeg },
      new Date(),
    );
  }, [location]);

  if (!location) {
    return (
      <section className="panel-stack">
        <div className="info-card">
          <p className="info-title">Posizione richiesta</p>
          <p className="info-body">
            Imposta prima la tua posizione per calcolare le costellazioni visibili stanotte.
          </p>
        </div>
        <button type="button" className="action-button" onClick={onGoLocation}>
          Imposta posizione
        </button>
      </section>
    );
  }

  return (
    <ul className="scroll-list" aria-label="Costellazioni visibili">
      {ranked.slice(0, 24).map((item) => (
        <li key={item.code}>
          <button
            type="button"
            className="list-row-btn"
            onClick={() => onSelectConstellation(item.code)}
          >
            <span>
              <strong>{item.nameIt}</strong> ({item.code})
            </span>
            <span className="menu-badge">
              {item.altitudeDeg > 0
                ? `${Math.round(item.altitudeDeg)}° ${cardinalLabelIt(item.azimuthDeg)} · ${BAND_LABELS[item.band]}`
                : BAND_LABELS[item.band]}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
