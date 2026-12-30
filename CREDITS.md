# Crediti e Licenze — Cielo Vivo

## Codice applicativo
Il codice sorgente applicativo di **Cielo Vivo** è separato dal dataset astronomico derivato.

## Dataset stellare derivato (`src/data/sky-dataset.generated.json` — campo `stars`)
- **Fonte:** HYG Database v4.1 (`hygdata_v41.csv`) — Astronomy Nexus / David Nash.
- **URL:** `https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv`
- **SHA-256 sorgente:** `d9f69fd86bbf90a4e4d52b4c5c53eacfa6dfc0bfdef85bfd94f095e0bebe4ebd`
- **Licenza:** **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** — https://creativecommons.org/licenses/by-sa/4.0/
- **Modifiche effettuate:** filtro per magnitudine apparente `<= 5.5` (più stelle necessarie alle linee), rimozione del Sole (`id=0`), conversione RA da ore a gradi `[0, 360)`, arrotondamento coordinate a `0.001°` e magnitudine a `0.01`, serializzazione in formato array compatto.
- **Nota ShareAlike:** i soli dati derivati dal catalogo HYG sono coperti da **CC BY-SA 4.0**. Il resto del codice sorgente applicativo non deriva dal catalogo HYG.

## Geometria delle linee delle costellazioni (`constellations[].lines`)
- **Fonte:** `ofrohn/d3-celestial` (`data/constellations.lines.json`) — Olaf Frohn.
- **URL:** `https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.lines.json`
- **SHA-256 sorgente:** `294f66bef5d5cf50b1e17f16d2efa1d97a15131612c68dd935adef6e7373e13c`
- **Licenza:** **BSD 3-Clause License** (vedi `NOTICE`).
- **Modifiche effettuate:** normalizzazione longitudine `[-180, 180]` → RA `[0, 360)`, unione di `Ser1`/`Ser2` in un'unica costellazione IAU (`Ser`), associazione degli endpoint alla stella HYG più vicina entro `0.25°`.

## UI Toolkit
- `@wearables-ui-toolkit/mrbd` (`131.50.0`): **Apache License 2.0**.
