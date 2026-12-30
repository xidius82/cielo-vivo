# Verifica PROMPT 2 — Scaffold Meta-compliant

- **Data:** 2026-12-30
- **Progetto:** `cielo-vivo` (separato da SmartNav in `meta_display_mvp`)
- **Screenshot:** [home-600x600.png](./home-600x600.png) *(escluso da `dist/`)*

## 1. Verifica visiva (`600×600`)
- **Scroll:** nessun scroll orizzontale o verticale (`html`/`body`/`main` `600×600`, `<menu>` `y: 84..584`, ultima voce `bottom = 564px <= 600px`). Test `mouse.wheel(150, 150)`: invariato (`84 -> 84`).
- **Sovrapposizioni:** bug iniziale rilevato e risolto (`mrbd/Page` header `y: 24..68` copriva la prima voce). Dopo `padding-top: 84px`: spazio netto `16px`, zero occlusioni e zero testo tagliato.
- **Altezza voci:** **`88px`** per tutte e 5 le voci, `gap: 10px` (`84 + 440 + 40 + 16 = 580px <= 600px`).
- **Sfondo e contrasto:** nero puro `#000000` (display additivo), testo bianco ad alto contrasto, badge `#facc15`.
- **Focus iniziale:** visibile sulla prima voce (`Guarda il cielo`) con anello `#facc15` `4px`.

## 2. Sequenza tastiera
- Focus iniziale: `Guarda il cielo`
- `ArrowDown` × 4: `Visibili stanotte` → `Cerca costellazione` → `Calibrazione` → `Impostazioni e crediti`
- `ArrowDown` al limite inferiore: wrap-around a `Guarda il cielo`
- `ArrowUp` al limite superiore: wrap-around a `Impostazioni e crediti`
- `Enter` su `Cerca costellazione`: apre `#search` (`"In preparazione"`)
- `Back` (`history.back()`): torna alla Home e **ripristina il focus su `Cerca costellazione`**

## 3. Console e rete al primo caricamento
- **Errori console:** `0` (nessun `ConsoleErrors` riportato)
- **Richieste iniziali:** `3` (`GET /`, `GET /assets/index-*.js`, `GET /assets/index-*.css`, tutte `200 OK`)

## 4. Audit bundle Toolkit (`@wearables-ui-toolkit/mrbd@131.50.0`)
- Componenti usati: `App` (`@wearables-ui-toolkit/mrbd/App`) e `Page` (`@wearables-ui-toolkit/mrbd/Page`).
- `sideEffects`: `["**/*.css"]` sia in `mrbd` sia in `foundation`.
- Incremento da `69,63 KB` a `144,39 KB` gzip dovuto a `mrbd/dist/styles.css` (`96.788 B` grezzi / `17.984 B` gzip, zero `@font-face`/URL esterni) e al runtime di `mrbd/App` + `mrbd/Page` + `@wearables-ui-toolkit/foundation` (`@wearables-ui-toolkit/androidx-shapes`).
- **Dimensioni finali build di produzione:**
  - Grezzo: `481.74 KB`
  - **Gzip (lvl 9): `144.39 KB`** (sotto soglia `<= 160 KB` e `< 200 KB`)
  - **Brotli: `122.39 KB`**
- **Validator ufficiale Meta:** non disponibile localmente (`mrbd` non espone binary `bin`).
