import { useMemo } from 'react';
import { searchConstellations } from '../astronomy/search';
import rawDataset from '../data/sky-dataset.generated.json';
import type { SkyDataset } from '../data/types';

const dataset = rawDataset as unknown as SkyDataset;

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  onSelectConstellation: (code: string) => void;
}

export function SearchScreen({ query, onQueryChange, onSelectConstellation }: Props) {
  const hits = useMemo(() => searchConstellations(dataset, query), [query]);

  return (
    <section className="panel-stack" aria-label="Cerca costellazione">
      <label className="field-label">
        Nome italiano, latino, IAU o stella
        <input
          type="search"
          className="field-input"
          autoFocus
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="es. Orione, Lyra, Sirius, Betelgeuse"
        />
      </label>

      {query.trim().length > 0 && hits.length === 0 ? (
        <div className="info-card">
          <p className="info-title">Nessun risultato</p>
          <p className="info-body">Prova un altro nome italiano, latino o codice IAU.</p>
        </div>
      ) : (
        <ul className="scroll-list" aria-label="Risultati ricerca">
          {hits.map((h) => (
            <li key={h.code}>
              <button
                type="button"
                className="list-row-btn"
                onClick={() => onSelectConstellation(h.code)}
              >
                <span>
                  <strong>{h.nameIt}</strong> · {h.nameLat} ({h.code})
                </span>
                <span className="menu-badge">{h.brightestStarName}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
