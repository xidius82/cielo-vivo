import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createSkyTransform,
  eqjToUnitVector,
  getTwilightState,
  identifyConstellationByGaze,
} from '../astronomy/engine';
import { createScreenBasis, projectPoint } from '../astronomy/projection';
import rawDataset from '../data/sky-dataset.generated.json';
import type { SkyDataset } from '../data/types';
import type { SavedLocation } from '../location/types';
import {
  applyCalibration,
  cardinalLabelIt,
  forwardVectorToGaze,
  orientationToForwardVector,
  smoothForwardVector,
  startOrientationListener,
  type OrientationController,
  type UnitVectorENU,
} from '../sensors/orientation';
import type { CalibrationData, SensorStatus } from '../sensors/types';

const dataset = rawDataset as unknown as SkyDataset;

interface Props {
  location: SavedLocation | null;
  calibration: CalibrationData;
  fovDeg?: number;
  showLines?: boolean;
  showLabels?: boolean;
  showBelowHorizon?: boolean;
  onGoLocation: () => void;
  onGoCalibration: () => void;
}

export function LiveSkyScreen({
  location,
  calibration,
  fovDeg = 50,
  showLines = true,
  showLabels = true,
  showBelowHorizon = true,
  onGoLocation,
  onGoCalibration,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<OrientationController | null>(null);
  const smoothVecRef = useRef<UnitVectorENU | null>(null);
  const lastValidAzRef = useRef<number>(180);
  const frozenRef = useRef(false);
  const calibrationRef = useRef(calibration);
  const [sensorStatus, setSensorStatus] = useState<SensorStatus>('idle');
  const [frozen, setFrozen] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [gaze, setGaze] = useState<{ azimuthDeg: number; altitudeDeg: number }>({
    azimuthDeg: 180,
    altitudeDeg: 35,
  });

  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  // Precompute J2000 unit vectors once
  const starVectors = useMemo(
    () => dataset.stars.map((s) => eqjToUnitVector(s[1], s[2])),
    [],
  );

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

  const handleEnableSensors = async () => {
    stopSensors();
    ctrlRef.current = await startOrientationListener(
      (sample) => {
        if (frozenRef.current) return;
        const vec = orientationToForwardVector(sample);
        if (!vec) return; // Keep last valid gaze, never reset to center
        const smVec = smoothForwardVector(smoothVecRef.current, vec);
        smoothVecRef.current = smVec;
        const rawGaze = forwardVectorToGaze(
          smVec,
          sample.webkitCompassHeading,
          lastValidAzRef.current,
        );
        if (Math.abs(rawGaze.altitudeDeg) < 85) {
          lastValidAzRef.current = rawGaze.azimuthDeg;
        }
        setGaze(applyCalibration(rawGaze, calibrationRef.current));
      },
      (s) => setSensorStatus(s),
    );
  };

  const nowUtc = new Date();
  const observer = location ? { latDeg: location.latDeg, lonDeg: location.lonDeg } : null;
  const twilight = observer ? getTwilightState(observer, nowUtc) : null;
  const match = observer ? identifyConstellationByGaze(gaze, observer, nowUtc) : null;
  const record = match
    ? dataset.constellations.find((c) => c.code === match.code) ?? null
    : null;
  const brightest =
    record && record.brightestStarIndex >= 0
      ? dataset.stars[record.brightestStarIndex]
      : null;

  // Render on demand (only when gaze, location, or match changes)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !observer) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      const transform = createSkyTransform(observer, new Date());
      const basis = createScreenBasis(gaze.azimuthDeg, gaze.altitudeDeg, fovDeg, w, h);

      // Draw horizon line (altitude = 0°) and cardinal labels inside FOV
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      let startedHorizon = false;
      for (let dAz = -60; dAz <= 60; dAz += 5) {
        const pH = projectPoint(basis, gaze.azimuthDeg + dAz, 0);
        if (pH && pH.inBounds) {
          if (!startedHorizon) {
            ctx.moveTo(pH.x, pH.y);
            startedHorizon = true;
          } else {
            ctx.lineTo(pH.x, pH.y);
          }
        } else {
          startedHorizon = false;
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Cardinal markers and negative-altitude ticks (controlled by showLabels setting)
      if (showLabels) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const cardinals: Array<[number, string]> = [
          [0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'],
          [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO'],
        ];
        for (const [az, label] of cardinals) {
          const pC = projectPoint(basis, az, 0);
          if (pC && pC.inBounds) {
            ctx.fillText(label, pC.x, pC.y - 6);
          }
        }

        // Discrete negative-altitude reference ticks (-10°, -20°, -30°, -45°)
        ctx.fillStyle = '#475569';
        ctx.font = '11px system-ui, sans-serif';
        for (const altTick of [-10, -20, -30, -45]) {
          const pT = projectPoint(basis, gaze.azimuthDeg, altTick);
          if (pT && pT.inBounds) {
            ctx.fillText(`${altTick}°`, pT.x, pT.y - 3);
          }
        }
      }

      // Draw constellation lines (bright solid above horizon, dashed dim below)
      if (record && showLines) {
        for (const [iA, iB] of record.lines) {
          const hA = transform.unitVectorToHorizontal(
            starVectors[iA][0],
            starVectors[iA][1],
            starVectors[iA][2],
          );
          const hB = transform.unitVectorToHorizontal(
            starVectors[iB][0],
            starVectors[iB][1],
            starVectors[iB][2],
          );
          const below = hA.altitudeDeg <= 0 || hB.altitudeDeg <= 0;
          if (below && (!showBelowHorizon || (hA.altitudeDeg < -60 && hB.altitudeDeg < -60))) {
            continue;
          }
          const pA = projectPoint(basis, hA.azimuthDeg, hA.altitudeDeg);
          const pB = projectPoint(basis, hB.azimuthDeg, hB.altitudeDeg);
          if (pA && pB && (pA.inBounds || pB.inBounds)) {
            ctx.beginPath();
            if (below) {
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([4, 4]);
            } else {
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 2;
              ctx.setLineDash([]);
            }
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }

      // Draw stars: bright above horizon, attenuated down to -60° if enabled
      for (let i = 0; i < starVectors.length; i++) {
        const mag = dataset.stars[i][3];
        const hor = transform.unitVectorToHorizontal(
          starVectors[i][0],
          starVectors[i][1],
          starVectors[i][2],
        );
        const isBelow = hor.altitudeDeg <= 0;
        if (isBelow && (!showBelowHorizon || hor.altitudeDeg < -60)) continue;
        const p = projectPoint(basis, hor.azimuthDeg, hor.altitudeDeg);
        if (!p || !p.inBounds) continue;
        const radius = isBelow
          ? Math.max(0.8, 2.5 - mag * 0.35)
          : Math.max(1, 3.8 - mag * 0.5);
        ctx.fillStyle = isBelow ? '#475569' : mag < 1.5 ? '#fde68a' : '#f8fafc';
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw central reticle
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      const cx = w / 2;
      const cy = h / 2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();

      // Clear cue below the horizon so the additive display is never blank
      if (gaze.altitudeDeg < 0) {
        const riseDeg = Math.round(Math.abs(gaze.altitudeDeg));
        ctx.fillStyle = '#fb923c';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `↑ Alza lo sguardo di ${riseDeg}°`,
          cx,
          cy + 34,
        );
      }

      if (renderError) setRenderError(null);
    } catch {
      setRenderError('Errore di disegno del cielo. Riprova.');
    }
  }, [observer, gaze, record, starVectors, renderError, fovDeg, showLines, showBelowHorizon]);

  if (!observer) {
    return (
      <section className="panel-stack">
        <div className="info-card">
          <p className="info-title">Posizione richiesta</p>
          <p className="info-body">
            Imposta prima la tua posizione (GPS o inserimento manuale) per calcolare il cielo reale.
          </p>
        </div>
        <button type="button" className="action-button" onClick={onGoLocation}>
          Imposta posizione
        </button>
      </section>
    );
  }

  return (
    <section className="live-screen" aria-label="Guarda il cielo">
      <canvas
        ref={canvasRef}
        width={568}
        height={260}
        className="sky-canvas"
        tabIndex={-1}
        aria-label="Mappa stellare guida approssimativa"
      />
      <div className="info-card compact">
        {renderError && (
          <p className="status-warn" role="alert">
            {renderError}
          </p>
        )}
        {Math.round(gaze.altitudeDeg) === 0 ? (
          <p className="live-title">
            {record ? `${record.nameIt} (${record.code}) — sull'orizzonte` : "Sull'orizzonte"}
          </p>
        ) : gaze.altitudeDeg < 0 ? (
          <p className="status-warn">
            {record
              ? `${record.nameIt} (${record.code}) — sotto l'orizzonte, alza di ${Math.round(Math.abs(gaze.altitudeDeg))}°`
              : `Sotto l'orizzonte — alza lo sguardo di ${Math.round(Math.abs(gaze.altitudeDeg))}°`}
          </p>
        ) : (
          <p className="live-title">
            {record ? `${record.nameIt} (${record.nameLat} · ${record.code})` : 'Costellazione non identificata'}
          </p>
        )}
        <p className="info-meta">
          Az {Math.round(gaze.azimuthDeg)}° {cardinalLabelIt(gaze.azimuthDeg)} · Alt{' '}
          {Math.round(gaze.altitudeDeg)}° · {location?.source === 'gps' ? 'GPS' : 'Manuale'} ·{' '}
          {twilight === 'day' ? 'Giorno' : twilight === 'twilight' ? 'Crepuscolo' : 'Notte'}
        </p>
        {brightest && (
          <p className="info-meta">
            Stella più luminosa: {brightest[4] ?? brightest[5] ?? `ID ${brightest[0]}`} (mag{' '}
            {brightest[3]})
          </p>
        )}
        {(twilight === 'day' || twilight === 'twilight') && (
          <p className="status-warn">Cielo chiaro: molte stelle potrebbero non essere visibili.</p>
        )}
      </div>
      <div className="btn-row">
        {sensorStatus === 'idle' || sensorStatus === 'denied' || sensorStatus === 'unsupported' ? (
          <button type="button" className="action-button small" onClick={handleEnableSensors}>
            Avvia sensori
          </button>
        ) : (
          <button
            type="button"
            className="action-button small"
            onClick={() => setFrozen((f) => !f)}
          >
            {frozen ? 'Riprendi' : 'Congela'}
          </button>
        )}
        <button type="button" className="action-button small secondary" onClick={onGoCalibration}>
          Calibra
        </button>
      </div>
    </section>
  );
}
