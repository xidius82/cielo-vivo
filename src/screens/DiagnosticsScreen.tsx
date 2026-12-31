import { useEffect, useRef, useState } from 'react';
import {
  applyCalibration,
  forwardVectorToGaze,
  orientationToForwardVector,
  smoothForwardVector,
  startOrientationListener,
  type OrientationController,
  type UnitVectorENU,
} from '../sensors/orientation';
import {
  DEFAULT_AXIS_MAPPING,
  type CalibrationData,
  type RawOrientationSample,
  type SensorStatus,
} from '../sensors/types';

interface Props {
  calibration: CalibrationData;
}

interface PoseSnapshot {
  label: string;
  alpha: string;
  beta: string;
  gamma: string;
  abs: string;
  rawAz: string;
  rawAlt: string;
}

const fmt = (n: number | null | undefined, digits = 1) =>
  typeof n === 'number' && Number.isFinite(n) ? n.toFixed(digits) : 'null';

export function DiagnosticsScreen({ calibration }: Props) {
  const ctrlRef = useRef<OrientationController | null>(null);
  const smoothVecRef = useRef<UnitVectorENU | null>(null);
  const frozenRef = useRef(false);
  const calibrationRef = useRef(calibration);

  const [status, setStatus] = useState<SensorStatus>('idle');
  const [frozen, setFrozen] = useState(false);
  const [sample, setSample] = useState<RawOrientationSample | null>(null);
  const [vec, setVec] = useState<UnitVectorENU | null>(null);
  const [rawGaze, setRawGaze] = useState<{ azimuthDeg: number; altitudeDeg: number } | null>(null);
  const [smGaze, setSmGaze] = useState<{ azimuthDeg: number; altitudeDeg: number } | null>(null);
  const [calGaze, setCalGaze] = useState<{ azimuthDeg: number; altitudeDeg: number } | null>(null);
  const [receivedCount, setReceivedCount] = useState(0);
  const [discardedNull, setDiscardedNull] = useState(0);
  const [poses, setPoses] = useState<PoseSnapshot[]>([]);

  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  const stop = () => {
    ctrlRef.current?.stop();
    ctrlRef.current = null;
  };

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      stop();
    };
  }, []);

  const handleStart = async () => {
    stop();
    ctrlRef.current = await startOrientationListener(
      (s) => {
        if (frozenRef.current) return;
        setReceivedCount((c) => c + 1);
        setSample(s);
        const v = orientationToForwardVector(s);
        if (!v) {
          setDiscardedNull((c) => c + 1);
          return;
        }
        setVec(v);
        const rg = forwardVectorToGaze(v, s.webkitCompassHeading);
        setRawGaze(rg);
        const smv = smoothForwardVector(smoothVecRef.current, v);
        smoothVecRef.current = smv;
        const sg = forwardVectorToGaze(smv, s.webkitCompassHeading);
        setSmGaze(sg);
        setCalGaze(applyCalibration(sg, calibrationRef.current));
      },
      (st) => setStatus(st),
    );
  };

  const recordPose = (label: string) => {
    setPoses((prev) => [
      ...prev.filter((p) => p.label !== label),
      {
        label,
        alpha: fmt(sample?.alpha),
        beta: fmt(sample?.beta),
        gamma: fmt(sample?.gamma),
        abs: sample ? String(sample.absolute) : '—',
        rawAz: fmt(rawGaze?.azimuthDeg),
        rawAlt: fmt(rawGaze?.altitudeDeg),
      },
    ]);
  };

  return (
    <section className="panel-stack" aria-label="Diagnostica sensori">
      <div className="info-card compact">
        <p className="info-meta">
          Build: <strong>v0.1.0-diag-v2</strong> · Stato: <strong>{status}</strong> · abs:{' '}
          <strong>{sample ? String(sample.absolute) : '—'}</strong>
        </p>
        <p className="info-meta">
          α {fmt(sample?.alpha)}° · β {fmt(sample?.beta)}° · γ {fmt(sample?.gamma)}° · compass:{' '}
          {fmt(sample?.webkitCompassHeading)}
        </p>
        <p className="info-meta">
          fwd [{DEFAULT_AXIS_MAPPING.forwardVector.join(',')}] → ENU [
          {vec ? `${fmt(vec.east, 2)}, ${fmt(vec.north, 2)}, ${fmt(vec.up, 2)}` : '—'}]
        </p>
        <p className="info-meta">
          raw: {fmt(rawGaze?.azimuthDeg)}°/{fmt(rawGaze?.altitudeDeg)}° · sm:{' '}
          {fmt(smGaze?.azimuthDeg)}°/{fmt(smGaze?.altitudeDeg)}° · cal:{' '}
          {fmt(calGaze?.azimuthDeg)}°/{fmt(calGaze?.altitudeDeg)}°
        </p>
        <p className="info-meta">
          rx: {receivedCount} · null: {discardedNull}
        </p>
      </div>

      <div className="btn-row">
        <button type="button" className="action-button small" onClick={handleStart}>
          Avvia
        </button>
        <button
          type="button"
          className="action-button small secondary"
          onClick={() => setFrozen((f) => !f)}
        >
          {frozen ? 'Riprendi' : 'Congela'}
        </button>
        <button
          type="button"
          className="action-button small secondary"
          onClick={() => {
            setReceivedCount(0);
            setDiscardedNull(0);
            setPoses([]);
          }}
        >
          Azzera
        </button>
      </div>

      <div className="btn-row">
        <button type="button" className="action-button small secondary" onClick={() => recordPose('Centro')}>
          Centro
        </button>
        <button type="button" className="action-button small secondary" onClick={() => recordPose('Sx 90°')}>
          Sx 90°
        </button>
        <button type="button" className="action-button small secondary" onClick={() => recordPose('Dx 90°')}>
          Dx 90°
        </button>
        <button type="button" className="action-button small secondary" onClick={() => recordPose('Basso')}>
          Basso
        </button>
        <button type="button" className="action-button small secondary" onClick={() => recordPose('Alto')}>
          Alto
        </button>
      </div>

      {poses.length > 0 && (
        <div className="info-card compact">
          {poses.map((p) => (
            <p key={p.label} className="info-meta">
              <strong>{p.label}:</strong> α{p.alpha} β{p.beta} γ{p.gamma} → az{p.rawAz}° alt{p.rawAlt}°
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
