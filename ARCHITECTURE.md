# Cielo Vivo — Architettura e Decisioni Tecniche

> **Stato documento:** Bozza architetturale (PROMPT 1) — in attesa di approvazione prima dello scaffold (PROMPT 2).  
> **Repository:** `cielo-vivo` (nuovo repository separato da `meta_display_mvp` / SmartNav).  
> **Vincolo:** Nessun codice applicativo, nessun `package.json`, nessuna dipendenza installata in questo step.

---

## 0. Verifica versioni e fonti ufficiali Meta

> **Stato server MCP:** il server MCP `https://mcp.developer.meta.com/wearables` (`search_webapps_docs`) **non è disponibile/configurato** nella sessione corrente. Le informazioni seguenti derivano dalla documentazione pubblica Meta Wearables Developer Center e dal repository ufficiale `meta/meta-wearables-webapp` consultati via ricerca web.

Occorre distinguere chiaramente tre livelli di versionamento:
1. **Firmware degli occhiali (Meta Ray-Ban Display):** determina le API hardware/display esposte alla WebView (es. shortcut Web Apps, gestione sensori, Neural Band/captouch). Le note ufficiali Meta (*Version Dependencies — Meta Wearables Developer Center*) legano specifiche capacità a versioni minime del firmware (ad esempio funzionalità shortcut/gestione web app introdotte su tracce software successive, come v131+, da verificare sul dispositivo target).
2. **Versione della Meta AI app (companion app su iOS/Android):** gestisce associazione, Developer Mode, impostazioni delle Web Apps e aggiornamenti firmware. **Non va usata l'affermazione generica "Meta AI app v125+"** come requisito unico universale.
3. **Requisiti per singola funzione:** ogni capacità (es. Web Apps standard, Geolocation, DeviceOrientation, WebMCP, camera/microfono) può avere requisiti propri di firmware e Meta AI app. **Cielo Vivo MVP** usa solo standard Web API (HTML/CSS/JS, Geolocation, DeviceOrientation, Service Worker, Cache API, localStorage), senza camera né microfono.

**Fonti:**
- Meta Wearables Developer Center — *Version Dependencies*: https://developers.meta.com/ (sezione Wearables / Web Apps)
- Repository ufficiale Meta: https://github.com/meta/meta-wearables-webapp
- Nota: la matrice esatta firmware ↔ Meta AI app ↔ singola API dovrà essere verificata direttamente nella pagina *Version Dependencies* del Developer Center prima dei test su dispositivo reale (Prompt 11).

---

## 1. Diagramma dei moduli e responsabilità

```mermaid
flowchart TD
    UI["ui/ (Schermate, Canvas 600x600, Focus D-pad)"] --> State["state/ (Store, Routing, Cronologia/Back)"]
    State --> Astro["astronomy/ (Motore puro: Tempo siderale, Alt/Az, IAU, Proiezione)"]
    State --> Sensors["sensors/ (Adapter DeviceOrientation, Quaternioni, Smoothing, Calibrazione)"]
    State --> Storage["storage/ (localStorage versionato: Calibrazione, Impostazioni, Ultima posizione)"]
    Astro --> Data["data/ (Dataset offline: Stelle, Costellazioni, Linee, Confini IAU)"]
    SW["sw.js (Service Worker: Cache versionata app shell + dataset)"] -.-> UI
    SW -.-> Data
```

| Modulo | Responsabilità principale | Dipendenze permesse |
|---|---|---|
| `src/astronomy/` | Funzioni pure: normalizzazione angoli, tempo siderale, RA/Dec ↔ Alt/Az, separazione angolare, visibilità costellazioni, lookup IAU, proiezione gnomonica/stereografica | Solo tipi in `src/data/types.ts` (o `astronomy-engine` se approvato) |
| `src/sensors/` | Richiesta esplicita permessi, listener `deviceorientationabsolute` / `deviceorientation`, quaternioni, mapping assi configurabile, smoothing circolare, cleanup | Tipi condivisi, Web API sensori |
| `src/data/` | Schema dati, loader JSON offline, validazione runtime integrità dataset, metadata licenze | Nessuna dipendenza da UI/sensori |
| `src/state/` | Stato globale (posizione, modalità demo, sguardo corrente, costellazione selezionata, filtri, routing schermate, ripristino focus dopo Back) | `astronomy`, `sensors`, `storage`, `data` |
| `src/storage/` | Persistenza `localStorage` con schema versionato, migrazione/fallback sicuro se corrotto, cancellazione totale dati locali | Tipi condivisi |
| `src/ui/` | Componenti schermate (`Home`, `GuardaIlCielo`, `Dettaglio`, `VisibiliStanotte`, `Cerca`, `Calibrazione`, `ImpostazioniECrediti`, `DiagnosticaDev`), canvas renderer max 30 fps | `state`, `data` |
| `public/sw.js` | Cache versionata offline di app shell + dataset, strategia aggiornamento sicura, gestione errori registrazione | Cache API / Fetch |

---

## 2. Modello dati TypeScript

```ts
export type IauCode = string; // es. "Ori", "UMa", "Cas"

export interface Star {
  id: number;            // ID stabile (es. catalogo HYG)
  raDeg: number;         // Ascensione retta J2000 [0, 360)
  decDeg: number;        // Declinazione J2000 [-90, +90]
  mag: number;           // Magnitudine apparente
  name?: string;         // Nome proprio (es. "Betelgeuse", "Vega")
  bayer?: string;        // Es. "α Ori"
  iau?: IauCode;         // Costellazione di appartenenza
}

export interface ConstellationLineSegment {
  fromStarId: number;
  toStarId: number;
}

export interface Constellation {
  code: IauCode;         // Codice IAU 3 lettere
  nameIt: string;        // Nome italiano
  nameLat: string;       // Nome latino
  centerRaDeg: number;   // Centro approssimativo J2000
  centerDecDeg: number;
  bestSeasonIt: string;  // Es. "Inverno"
  descriptionIt: string; // Testo breve originale in italiano
  mainStarIds: number[]; // Stelle principali
  lines: ConstellationLineSegment[];
}

export interface IauBoundaryPolygon {
  code: IauCode;
  points: Array<{ raDeg: number; decDeg: number }>;
}

export interface ObserverState {
  source: 'gps' | 'manual' | 'demo' | 'unset';
  latDeg: number;        // [-90, +90]
  lonDeg: number;        // [-180, +180], Est positivo
  accuracyM?: number;
  updatedAtUtc: string;  // ISO 8601 UTC
  simulatedTimeUtc?: string; // Solo se source === 'demo'
}

export interface GazeDirection {
  azimuthDeg: number;    // 0=N, 90=E, 180=S, 270=O
  altitudeDeg: number;   // 0=orizzonte, 90=zenit
  absolute: boolean;     // true solo se fonte dichiarata assoluta
  confidence: 'good' | 'approximate' | 'needs-calibration' | 'demo';
  source: 'sensor' | 'manual' | 'demo';
  timestampMs: number;
}

export interface Calibration {
  azimuthOffsetDeg: number;
  altitudeOffsetDeg: number;
  magneticDeclinationDeg?: number;
  axisPreset: 'default' | 'glasses-v1' | 'custom';
  updatedAtUtc: string;
}

export type PermissionStatus =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'timeout'
  | 'error';

export interface PermissionsState {
  geolocation: PermissionStatus;
  orientation: PermissionStatus;
}

export interface AppSettings {
  schemaVersion: 1;
  fovDeg: number;          // default 50 (range 40–65)
  showLines: boolean;
  showLabels: boolean;
  highContrastBoost: boolean;
  useDemoMode: boolean;
}
```

---

## 3. Flusso completo dei dati

```mermaid
flowchart LR
    Obs["Osservatore (lat, lon, UTC)"] --> LST["Tempo siderale locale (LST)"]
    Cat["Catalogo stelle / costellazioni (RA/Dec J2000)"] --> AltAz["Conversione RA/Dec -> Alt/Az"]
    LST --> AltAz
    Sens["Sensori occhiali (alpha/beta/gamma, absolute)"] --> Quat["Quaternioni + mapping assi + smoothing"]
    Cal["Calibrazione (offset Az/Alt)"] --> Quat
    Quat --> Gaze["Direzione sguardo (Az/Alt)"]
    Gaze --> Inv["Conversione inversa Alt/Az -> RA/Dec"]
    LST --> Inv
    Inv --> IAU["Lookup confini IAU + isteresi"]
    AltAz --> Proj["Proiezione gnomonica/stereografica attorno a Gaze"]
    Gaze --> Proj
    IAU --> UI["Render Canvas (<=30fps) + HUD testuale"]
    Proj --> UI
```

---

## 4. Confronto stack UI

| Criterio | A. React + Vite + TypeScript + `@wearables-ui-toolkit/mrbd` | B. Vite + TypeScript (senza React/Toolkit, canvas 600×600 custom) |
|---|---|---|
| **Pacchetti verificati** | `@wearables-ui-toolkit/mrbd`: **Apache-2.0**; `@wearables-ui-toolkit/icons`: **Meta Wearables Developer Terms** (non Apache-2.0!) | Zero runtime UI esterni |
| **Conformità Meta** | Stack ufficiale consigliato; layout fluido 100% | Consentito con canvas fisso `600×600` e `overflow: hidden` |
| **Accessibilità D-pad** | Primitive e pattern di focus già predisposti | Da implementare e testare interamente a mano (riferimento utile: `:focus-visible` `4px solid #facc15` in SmartNav) |
| **Complessità codice** | Media-bassa per schermate multiple, stato e cronologia | Bassa all'inizio, cresce rapidamente con routing, lista, ricerca e impostazioni |
| **Impatto bundle (da misurare in Prompt 2)** | React + toolkit consumano una fetta significativa del budget `<300KB` gzip | Minimo overhead JS (tipicamente <15–25KB gzip prima del dataset) |
| **Dipendenze legali** | Attenzione: le icone di `@wearables-ui-toolkit/icons` hanno licenza separata | Nessun vincolo da terze parti UI |

**Raccomandazione:** **Opzione A (React + Vite + TypeScript + `@wearables-ui-toolkit/mrbd`)** come prima scelta conforme a Meta, **evitando `@wearables-ui-toolkit/icons`** se non strettamente necessario (preferire icone minimali custom o testo/glifi essenziali per evitare vincoli extra). **Nello scaffold (Prompt 2)** misureremo subito il bundle reale gzip; se React + toolkit dovessero superare il margine di sicurezza rispetto al budget `<300KB`, valuteremo il ripiegamento su Opzione B.

---

## 5. Confronto opzioni astronomiche

| Criterio | A. `astronomy-engine` (npm, v2.x, MIT) | B. Motore leggero custom (`src/astronomy/`) |
|---|---|---|
| **Accuratezza** | Elevata (effemeridi astronomiche complete) | Adeguata per guida visiva (±0.1°–0.5° se ben implementato con test) |
| **Confini IAU** | Inclusi nativamente: `Astronomy.Constellation(ra, dec)` restituisce codice IAU, nome e coordinate B1875 | Richiede importare e interrogare manualmente i poligoni IAU (Delporte) |
| **Manutenzione** | Libreria stabile, zero dipendenze | Tutta a carico nostro (precessione, casi limite poli/zenit/wrap) |
| **Dimensione bundle** | Circa 15–30KB gzip stimati (da misurare esattamente in Prompt 2) | ~3–6KB gzip (più i dati confini IAU) |
| **Licenza** | **MIT** | Codice proprietario del progetto |

**Raccomandazione:** **Opzione A (`astronomy-engine`, MIT)** per i calcoli e l'identificazione IAU nativa, avvolta in un nostro adapter puro (`src/astronomy/`) così da mantenere testabilità e sostituibilità. La dimensione reale verrà misurata nel build di produzione dello scaffold.

---

## 6. Confronto dataset astronomici

| Dataset | Fonte verificata | Licenza | Implicazioni legali | Campi usati | Dimensione stimata post-filtro |
|---|---|---|---|---|---|
| **Stelle** | HYG Database v4.x (`astronexus/HYG-Database`) | **CC BY-SA 4.0** | **Attribution + ShareAlike**: i derivati del catalogo vanno distribuiti sotto CC BY-SA 4.0 | `id`, `raDeg`, `decDeg`, `mag`, `name`, `bayer`, `iau` (filtro `mag <= 5.5` + stelle linee) | ~30–60KB gzip (circa 2.500–3.000 stelle, da misurare in Prompt 3) |
| **Linee costellazioni** | `ofrohn/d3-celestial` (`data/constellations.lines.json`) | **BSD 3-Clause** | Solo attribuzione e conservazione notice | Coppie di star ID per le 88 costellazioni | ~5–12KB gzip |
| **Confini IAU** | Gestiti da `astronomy-engine` (MIT) o da dati Delporte 1930 / `d3-celestial` | **MIT** (via `astronomy-engine`) o **BSD 3-Clause** | Nessun share-alike | Lookup `ra/dec -> IauCode` | 0KB extra se usiamo `astronomy-engine` |
| **Nomi/descrizioni IT** | Redatti internamente in modo originale | Proprietà progetto | Nessun testo copiato | `nameIt`, `bestSeasonIt`, `descriptionIt` | ~8–15KB gzip |

> **Nota ShareAlike (CC BY-SA 4.0):** la parte derivata dal catalogo HYG (il JSON finale delle stelle generato) sarà chiaramente documentata in `CREDITS.md`/`NOTICE` e distribuita sotto CC BY-SA 4.0, mantenendo separato il codice sorgente applicativo (che non è un derivato del catalogo).

---

## 7. Strategia sensori dettagliata

- **API e consenso:** richiesta permessi (`requestPermission` dove presente, es. iOS) solo dopo azione esplicita dell'utente. Preferenza per `deviceorientationabsolute`; fallback a `deviceorientation`.
- **Significato di `absolute`:** se `event.absolute !== true`, `alpha` è **relativo** all'orientamento iniziale e **non** va presentato come nord vero; mostrare stato `approximate` o `needs-calibration`. Supportare `webkitCompassHeading` solo tramite feature detection.
- **Conversione via quaternioni:** convertire la terna W3C `(alpha, beta, gamma)` in quaternione/matrice di rotazione, applicare un **vettore forward e mapping assi configurabile** (preset separato per occhiali vs smartphone/desktop), quindi estrarre `(azimuthDeg, altitudeDeg)`.
- **Smoothing circolare e isteresi:** filtrare l'azimut con vettori `(sin θ, cos θ)` per evitare salti sul confine `359° → 0°`, aggiungere deadband anti-flicker, limitare l'update UI a ~10–15 Hz e applicare isteresi al cambio di costellazione vicino ai confini IAU.
- **Nord magnetico vs vero:** dichiarare chiaramente quando il heading è magnetico e non corretto per declinazione magnetica; compensare con calibrazione manuale nell'MVP.
- **Calibrazione:** schermata dedicata con istruzioni brevi, regolazione offset azimut/altitudine a passi (1° e 5°), anteprima live, salvataggio in `localStorage` e reset.
- **Schermata diagnostica dev:** valori grezzi `alpha`, `beta`, `gamma`, `absolute`, `azimut/altitudine` calcolati, offset applicato e frequenza eventi.
- **Fallback e cleanup:** rimuovere tutti i listener su `visibilitychange`, cambio vista o smontaggio; se i sensori mancano o sono negati, passare a controllo manuale/demo senza bloccare l'app.
- **Da verificare solo sugli occhiali reali:** mappatura fisica degli assi della montatura, rumore bussola, latenza e stabilità dopo allontanamento da metallo/magneti, comportamento Neural Band/captouch.

---

## 8. Strategia di test

1. **Unit test astronomici (Vitest):** casi indipendenti per Orione, Orsa Minore/Polaris, Lira/Vega, oggetti sotto orizzonte, emisfero sud, wrap `0°/360°`, poli/zenit senza `NaN`, andata/ritorno `RA/Dec ↔ Alt/Az`, identificazione confini IAU.
2. **Fixture sensori sintetiche:** Nord/Est/Sud/Ovest, sguardo alto/basso, rollio, wrap `359° → 0°`, `null`, `absolute=false`, calibrazione offset e cleanup listener.
3. **Flussi permessi/demo/offline:** mock permesso concesso/negato/timeout, coordinate invalide, modalità demo chiaramente etichettata, persistenza/corruzione `localStorage`, reload offline via Service Worker.
4. **Accessibilità D-pad:** navigazione completa con sole frecce, `Enter` e `Back`, verifica `:focus-visible` e ripristino focus dopo `Back`.
5. **Simulatore Meta e occhiali reali:** test visivo 600×600 additivo e checklist dedicata (Prompt 11).

---

## 9. Budget prestazionale

| Metrica | Target Meta | Stima preliminare | Mitigazioni |
|---|---|---|---|
| **Trasferimento iniziale** | `<300KB` gzip | UI/React + `astronomy-engine` + dataset stelle filtrato | Filtrare stelle a `mag <= 5.5` (o `<= 5.0` se serve margine), JSON compatto con chiavi corte, code-splitting schermate secondarie (`Dettaglio`, `Diagnostica`), nessuna icona SVG pesante/CDN font |
| **Richieste iniziali** | `<15` | 4–8 richieste | Bundle Vite compatto, dataset JSON unico o inline/lazy, asset solo locali |
| **Heap JS** | `<128MB` | Basso (<20–30MB attesi) | Nessun oggetto allocato in loop ad alta frequenza, dataset compatto |
| **Frame rate** | Max `30 fps` (budget `33ms`) | Render su richiesta (chiuso quando direzione non cambia) | Throttle rendering canvas ≤30fps, niente loop `requestAnimationFrame` a 60fps idle |

---

## 10. Rischi, domande aperte e decisioni da approvare

### Rischi residui
- Assi dei sensori sugli occhiali reali non ancora verificati.
- Declinazione magnetica e interferenze metalliche limitano la precisione reale.
- Budget `<300KB` da verificare misurando il bundle reale di React + `@wearables-ui-toolkit/mrbd` nel Prompt 2.
- Licenza `CC BY-SA 4.0` del dataset HYG richiede attribuzione e share-alike sui dati derivati.

### Decisioni da approvare prima del PROMPT 2
1. **Stack UI:** approvi **Opzione A (React + Vite + TypeScript + `@wearables-ui-toolkit/mrbd`)** con verifica immediata del peso gzip in Prompt 2 (e senza `@wearables-ui-toolkit/icons` per evitare vincoli Meta Developer Terms)?
2. **Motore astronomico:** approvi **`astronomy-engine` (MIT)** incapsulato in `src/astronomy/`?
3. **Dataset:** approvi **HYG v4.x (`CC BY-SA 4.0`) + `d3-celestial` lines (`BSD-3-Clause`)** con `CREDITS.md`/`NOTICE` e filtro iniziale `mag <= 5.5`?
4. **Posizione del repository:** confermi che `cielo-vivo` deve restare in `/Users/ale/Downloads/cielo-vivo` (esterno e separato da `meta_display_mvp`)?
