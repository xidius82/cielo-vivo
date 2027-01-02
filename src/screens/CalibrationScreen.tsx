import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CALIBRATION,
  resetCalibration,
  saveCalibration,
} from '../sensors/calibration-storage';
import {
  applyCalibration,
  cardinalLabelIt,
  evaluateReliability,
  orientationToGaze,
  smoothGaze,
  startOrientationListener,
  type OrientationController,
} from '../sensors/orientation';
import type { CalibrationData, SensorStatus } from '../sensors/types';

interface Props {
  calibration: CalibrationData;
  onSaveCalibration: (next: CalibrationData) => void;
  onOpenDiagnostics: () => void;
}

const STATUS_LABELS: Record<SensorStatus, string> = {
  idle: 'Non avviati',
  requesting: 'Richiesta permesso…',
  'active-absolute': 'Attivo (assoluto)',
  'active-relative': 'Attivo (relativo — calibra)',
  denied: 'Permesso negato',
  unsupported: 'Sensori non supportati',
  'no-events': 'In attesa di eventi…',
  stale: 'Dato obsoleto',
  error: 'Errore sensori',
};

const RELIABILITY_LABELS_IT: Record<string, string> = {
  good: 'buona',
  approximate: 'approssimativa',
  'needs-calibration': 'da calibrare',
  unavailable: 'non disponibile',
};

export function CalibrationScreen({ calibration, onSaveCalibration, onOpenDiagnostics }: Props) {
  const [draftAz, setDraftAz] = useState(calibration.azimuthOffsetDeg);
  const [draftAlt, setDraftAlt] = useState(calibration.altitudeOffsetDeg);
  const [status, setStatus] = useState<SensorStatus>('idle');
  const [gaze, setGaze] = useState<{ azimuthDeg: number; altitudeDeg: number } | null>(null);
  const ctrlRef = useRef<OrientationController | null>(null);
  const smoothRef = useRef<{ azimuthDeg: number; altitudeDeg: number } | null>(null);

  const stopSensors = () => {
    ctrlRef.current?.stop();
    ctrlRef.current = null;
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopSensors();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopSensors();
    };
  }, []);

  const handleStart = async () => {
    stopSensors();
    ctrlRef.current = await startOrientationListener(
      (sample) => {
        const raw = orientationToGaze(sample);
        if (!raw) return;
        const sm = smoothGaze(smoothRef.current, raw);
        smoothRef.current = sm;
        setGaze(sm);
      },
      (nextStatus) => setStatus(nextStatus),
    );
  };

  const draftCal: CalibrationData = {
    schemaVersion: 1,
    azimuthOffsetDeg: draftAz,
    altitudeOffsetDeg: draftAlt,
    updatedAtUtc: calibration.updatedAtUtc,
  };

  const adjusted = gaze ? applyCalibration(gaze, draftCal) : null;
  const reliability = evaluateReliability(status, draftCal);

  const handleSave = () => {
    const saved: CalibrationData = {
      schemaVersion: 1,
      azimuthOffsetDeg: draftAz,
      altitudeOffsetDeg: draftAlt,
      updatedAtUtc: new Date().toISOString(),
    };
    saveCalibration(saved);
    onSaveCalibration(saved);
  };

  const handleReset = () => {
    const clean = resetCalibration();
    setDraftAz(clean.azimuthOffsetDeg);
    setDraftAlt(clean.altitudeOffsetDeg);
    onSaveCalibration(clean);
  };

  return (
    <section className="panel-stack" aria-label="Calibrazione sensori">
      <div className="info-card">
        <p className="info-title">Stato: {STATUS_LABELS[status]}</p>
        <p className="info-meta">
          Affidabilità: {RELIABILITY_LABELS_IT[reliability] ?? reliability} · Offset Az {draftAz >= 0 ? `+${draftAz}` : draftAz}° · Alt{' '}
          {draftAlt >= 0 ? `+${draftAlt}` : draftAlt}°
        </p>
        {adjusted ? (
          <p className="live-readout">
            Az {Math.round(adjusted.azimuthDeg)}° ({cardinalLabelIt(adjusted.azimuthDeg)}) · Alt{' '}
            {Math.round(adjusted.altitudeDeg)}°
          </p>
        ) : (
          <p className="info-body">
            Allontanati da metallo e magneti. Non usare l&apos;app guidando. Guida
            approssimativa, non professionale.
          </p>
        )}
      </div>

      <div className="btn-row">
        <button type="button" className="action-button" onClick={handleStart}>
          Avvia sensori
        </button>
        <button type="button" className="action-button secondary" onClick={handleSave}>
          Salva
        </button>
        <button type="button" className="action-button secondary" onClick={onOpenDiagnostics}>
          Diagnostica
        </button>
      </div>

      <div className="btn-row">
        <button
          type="button"
          className="action-button small"
          onClick={() => setDraftAz((v) => v - 5)}
        >
          Az -5°
        </button>
        <button
          type="button"
          className="action-button small"
          onClick={() => setDraftAz((v) => v - 1)}
        >
          Az -1°
        </button>
        <button
          type="button"
          className="action-button small"
          onClick={() => setDraftAz((v) => v + 1)}
        >
          Az +1°
        </button>
        <button
          type="button"
          className="action-button small"
          onClick={() => setDraftAz((v) => v + 5)}
        >
          Az +5°
        </button>
      </div>

      <div className="btn-row">
        <button
          type="button"
          className="action-button small"
          onClick={() => setDraftAlt((v) => Math.max(-45, v - 1))}
        >
          Alt -1°
        </button>
        <button
          type="button"
          className="action-button small"
          onClick={() => setDraftAlt((v) => Math.min(45, v + 1))}
        >
          Alt +1°
        </button>
        <button type="button" className="action-button small secondary" onClick={handleReset}>
          Azzera
        </button>
        <button
          type="button"
          className="action-button small secondary"
          onClick={() => {
            setDraftAz(DEFAULT_CALIBRATION.azimuthOffsetDeg);
            setDraftAlt(DEFAULT_CALIBRATION.altitudeOffsetDeg);
          }}
        >
          Annulla
        </button>
      </div>
    </section>
  );
}
