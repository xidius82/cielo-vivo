# Cielo Vivo

Guida approssimativa alle costellazioni in italiano per **Meta Ray-Ban Display**.

> **Stato progetto:** Scaffold Meta-compliant (PROMPT 2) — nessuna funzione astronomica, nessun dataset, nessun sensore o GPS ancora integrato.

## Comandi principali

```bash
npm install
npm run dev        # Avvio server di sviluppo locale
npm run typecheck  # Controllo tipi TypeScript
npm run test       # Test unitari (Vitest)
npm run build      # Build di produzione in dist/
npm run preview    # Anteprima locale build di produzione
```

## Vincoli Meta Ray-Ban Display
- Display additivo di riferimento `600×600`: nero `#000000` trasparente, alto contrasto.
- Navigazione esclusiva D-pad / frecce + `Enter` + `Back` di sistema (niente mouse/touch obbligatorio, niente pulsante Back interno).
- Nessuna camera, nessun microfono, nessun backend o analytics nell'MVP.
- Nessun deploy automatico senza conferma esplicita.
