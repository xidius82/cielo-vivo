# PROMPT 11 — Checklist Verifica Simulatore e Meta Ray-Ban Display Reali

> **Stato:** Documento preparatorio. **Nessun deploy eseguito** e nessun hosting scelto.

## 1. Dati di sessione da registrare
- Versione firmware occhiali Meta Ray-Ban Display: `________`
- Versione Meta AI app (iOS/Android): `________`
- Browser / simulatore usato (per test desktop): `________`
- Luogo approssimativo, data/ora UTC e condizioni cielo: `________`
- Permessi concessi / negati (Posizione, Orientamento): `________`

## 2. Verifiche eseguibili in locale / simulatore (senza HTTPS pubblico)
- [ ] Navigazione completa D-pad / frecce + `Enter` + `Back` di sistema su tutte le schermate (`Home`, `Guarda il cielo`, `Visibili stanotte`, `Cerca`, `Dettaglio`, `Posizione`, `Calibrazione`, `Impostazioni/Privacy/Crediti`).
- [ ] Inserimento coordinate manuali con virgola e punto decimale + messaggi di errore validazione.
- [ ] Ricerca testuale con risultati e stato nessun risultato.
- [ ] Persistenza in `localStorage` e cancellazione totale dati locali.
- [ ] Verifica visiva `600×600` su sfondo `#000000` additivo senza scroll indesiderati.

## 3. Verifiche che richiedono URL HTTPS pubblico e occhiali reali
- [ ] Caricamento da URL HTTPS pubblico senza login e tempi reali di avvio.
- [ ] Aggiunta della Web App tramite Meta AI app (Developer Mode / QR / deep link).
- [ ] Permesso posizione GPS reale e comportamento in caso di diniego/timeout.
- [ ] Permesso sensori orientamento e verifica del **`forwardVector`** e degli assi fisici sulla montatura.
- [ ] Calibrazione offset azimut/altitudine e persistenza dopo riapertura.
- [ ] Riconoscimento di almeno 3 costellazioni visibili reali confrontate con mappa stellare indipendente.
- [ ] Comportamento bussola vicino a metallo/magneti e recupero successivo.
- [ ] **Service Worker e funzionamento offline** su HTTPS reale dopo il primo caricamento.
- [ ] **Composer Meta** per campo `search` e campi decimali manuali.
- [ ] Usabilità con **Neural Band / captouch**, leggibilità outdoor/notturna, stabilità e consumo su sessione >= 15 minuti.

## 4. Decisioni richieste prima del deploy (PROMPT 12)
1. Scelta dell'hosting HTTPS pubblico (senza login).
2. Conferma esplicita prima di qualsiasi deploy o invio esterno.
