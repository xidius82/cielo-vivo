/**
 * Cielo Vivo — Astronomical engine adapter.
 *
 * ONLY file allowed to import `astronomy-engine` (v2.1.19, MIT).
 *
 * Conventions:
 * - All dates are UTC `Date` instances.
 * - Latitude: degrees, positive North [-90, +90].
 * - Longitude: degrees, positive East [-180, +180].
 * - Azimuth: degrees, 0=North, 90=East, 180=South, 270=West.
 * - Altitude: degrees, 0=horizon, +90=zenith, negative=below horizon.
 * - Equatorial coordinates: J2000 / EQJ, RA in degrees [0, 360), Dec in degrees [-90, +90].
 * - Refraction policy: geometric (no atmospheric refraction) so forward and inverse
 *   transforms using `Rotation_EQJ_HOR` / `InverseRotation` are exact inverses.
 */

import * as Astronomy from 'astronomy-engine';
import type {
  ConstellationMatch,
  EquatorialJ2000,
  GuideDeltas,
  HorizontalCoord,
  ObserverLocation,
  SkyTransform,
  TwilightState,
  VisibilityBand,
} from './types';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Normalizes any angle in degrees into [0, 360). */
export function normalizeAngleDeg(deg: number): number {
  if (!Number.isFinite(deg)) {
    throw new RangeError(`Expected finite angle in degrees, got ${deg}`);
  }
  const x = ((deg % 360) + 360) % 360;
  return x >= 360 ? 0 : x;
}

/**
 * Signed shortest azimuth delta from `fromDeg` to `toDeg` in (-180, +180].
 * Example: from 359° to 1° = +2°; from 1° to 359° = -2°.
 */
export function signedAzimuthDeltaDeg(fromDeg: number, toDeg: number): number {
  const a = normalizeAngleDeg(fromDeg);
  const b = normalizeAngleDeg(toDeg);
  let delta = b - a;
  if (delta > 180) delta -= 360;
  if (delta <= -180) delta += 360;
  return delta;
}

/** Validates observer latitude/longitude. */
export function validateObserver(observer: ObserverLocation): void {
  if (!Number.isFinite(observer.latDeg) || observer.latDeg < -90 || observer.latDeg > 90) {
    throw new RangeError(`Invalid latitude: ${observer.latDeg}`);
  }
  if (!Number.isFinite(observer.lonDeg) || observer.lonDeg < -180 || observer.lonDeg > 180) {
    throw new RangeError(`Invalid longitude: ${observer.lonDeg}`);
  }
}

/** Validates J2000 equatorial coordinates in degrees. */
export function validateEquatorial(coord: EquatorialJ2000): void {
  if (!Number.isFinite(coord.raDeg) || coord.raDeg < 0 || coord.raDeg >= 360) {
    throw new RangeError(`Invalid RA (expected [0, 360)): ${coord.raDeg}`);
  }
  if (!Number.isFinite(coord.decDeg) || coord.decDeg < -90 || coord.decDeg > 90) {
    throw new RangeError(`Invalid Dec (expected [-90, +90]): ${coord.decDeg}`);
  }
}

/** Validates horizontal coordinates in degrees. */
export function validateHorizontal(coord: HorizontalCoord): void {
  if (!Number.isFinite(coord.azimuthDeg)) {
    throw new RangeError(`Invalid azimuth: ${coord.azimuthDeg}`);
  }
  if (!Number.isFinite(coord.altitudeDeg) || coord.altitudeDeg < -90 || coord.altitudeDeg > 90) {
    throw new RangeError(`Invalid altitude (expected [-90, +90]): ${coord.altitudeDeg}`);
  }
}

/** Great-circle angular separation in degrees between two horizontal directions. */
export function angularSeparationDeg(a: HorizontalCoord, b: HorizontalCoord): number {
  validateHorizontal(a);
  validateHorizontal(b);
  const alt1 = a.altitudeDeg * DEG2RAD;
  const alt2 = b.altitudeDeg * DEG2RAD;
  const dAz = (b.azimuthDeg - a.azimuthDeg) * DEG2RAD;
  const cosAngle =
    Math.sin(alt1) * Math.sin(alt2) + Math.cos(alt1) * Math.cos(alt2) * Math.cos(dAz);
  return Math.acos(Math.max(-1, Math.min(1, cosAngle))) * RAD2DEG;
}

/** Converts J2000 RA/Dec (degrees) into a unit Cartesian vector [x, y, z]. */
export function eqjToUnitVector(raDeg: number, decDeg: number): [number, number, number] {
  const ra = raDeg * DEG2RAD;
  const dec = decDeg * DEG2RAD;
  const cosDec = Math.cos(dec);
  return [cosDec * Math.cos(ra), cosDec * Math.sin(ra), Math.sin(dec)];
}

/**
 * Creates a reusable rotation-matrix transform for a given observer and UTC time.
 * Computing this once per frame/update makes transforming 2,871 stars very fast.
 */
export function createSkyTransform(observer: ObserverLocation, dateUtc: Date): SkyTransform {
  validateObserver(observer);
  const obs = new Astronomy.Observer(
    observer.latDeg,
    observer.lonDeg,
    observer.elevationM ?? 0,
  );
  const astroTime = Astronomy.MakeTime(dateUtc);
  const rotEqjToHor = Astronomy.Rotation_EQJ_HOR(dateUtc, obs);
  const rotHorToEqj = Astronomy.InverseRotation(rotEqjToHor);

  const unitVectorToHorizontal = (x: number, y: number, z: number): HorizontalCoord => {
    const v = new Astronomy.Vector(x, y, z, astroTime);
    const hv = Astronomy.RotateVector(rotEqjToHor, v);
    const hor = Astronomy.HorizonFromVector(hv, '');
    return {
      azimuthDeg: normalizeAngleDeg(hor.lon),
      altitudeDeg: hor.lat,
    };
  };

  const toHorizontal = (coord: EquatorialJ2000): HorizontalCoord => {
    validateEquatorial(coord);
    const [x, y, z] = eqjToUnitVector(coord.raDeg, coord.decDeg);
    return unitVectorToHorizontal(x, y, z);
  };

  const toEquatorialJ2000 = (coord: HorizontalCoord): EquatorialJ2000 => {
    validateHorizontal(coord);
    // Build geometric horizontal unit vector (no refraction) to match Rotation_EQJ_HOR
    // and avoid astronomy-engine's 'normal' inverse refraction hang at exact zenith (90°).
    const horVec = Astronomy.VectorFromHorizon(
      new Astronomy.Spherical(coord.altitudeDeg, normalizeAngleDeg(coord.azimuthDeg), 1),
      astroTime,
      '',
    );
    const eqjVec = Astronomy.RotateVector(rotHorToEqj, horVec);
    const eqjSphere = Astronomy.SphereFromVector(eqjVec);
    return {
      raDeg: normalizeAngleDeg(eqjSphere.lon),
      decDeg: eqjSphere.lat,
    };
  };

  return { toHorizontal, toEquatorialJ2000, unitVectorToHorizontal };
}

/** Direct helper: J2000 RA/Dec (deg) -> Az/Alt (deg). */
export function equatorialJ2000ToHorizontal(
  coord: EquatorialJ2000,
  observer: ObserverLocation,
  dateUtc: Date,
): HorizontalCoord {
  return createSkyTransform(observer, dateUtc).toHorizontal(coord);
}

/** Inverse helper: Az/Alt (deg) -> J2000 RA/Dec (deg). */
export function horizontalToEquatorialJ2000(
  coord: HorizontalCoord,
  observer: ObserverLocation,
  dateUtc: Date,
): EquatorialJ2000 {
  return createSkyTransform(observer, dateUtc).toEquatorialJ2000(coord);
}

/**
 * Identifies the official IAU constellation for a J2000 coordinate.
 * IMPORTANT: `Astronomy.Constellation(raHours, decDeg)` expects RA in **hours** [0, 24).
 */
export function identifyConstellationByRaDec(coord: EquatorialJ2000): ConstellationMatch {
  validateEquatorial(coord);
  const raHours = coord.raDeg / 15;
  const info = Astronomy.Constellation(raHours, coord.decDeg);
  return {
    code: info.symbol,
    nameLat: info.name,
  };
}

/** Identifies the official IAU constellation in the given horizontal gaze direction. */
export function identifyConstellationByGaze(
  gaze: HorizontalCoord,
  observer: ObserverLocation,
  dateUtc: Date,
): ConstellationMatch {
  const eqj = horizontalToEquatorialJ2000(gaze, observer, dateUtc);
  return identifyConstellationByRaDec(eqj);
}

/** Computes guidance deltas from current gaze toward a target horizontal direction. */
export function getGuideDeltas(
  current: HorizontalCoord,
  target: HorizontalCoord,
  nearThresholdDeg = 8,
): GuideDeltas {
  validateHorizontal(current);
  validateHorizontal(target);
  const deltaAzDeg = signedAzimuthDeltaDeg(current.azimuthDeg, target.azimuthDeg);
  const deltaAltDeg = target.altitudeDeg - current.altitudeDeg;
  const angularSepDeg = angularSeparationDeg(current, target);
  return {
    deltaAzDeg,
    deltaAltDeg,
    angularSepDeg,
    isNear: angularSepDeg <= nearThresholdDeg,
  };
}

/** Evaluates qualitative visibility band from target altitude in degrees. */
export function evaluateVisibility(altitudeDeg: number): VisibilityBand {
  if (altitudeDeg <= 0) return 'hidden';
  if (altitudeDeg < 15) return 'low';
  if (altitudeDeg < 40) return 'good';
  return 'excellent';
}

/** Computes the Sun's geometric altitude in degrees for the given observer and UTC time. */
export function getSunAltitudeDeg(observer: ObserverLocation, dateUtc: Date): number {
  validateObserver(observer);
  const obs = new Astronomy.Observer(
    observer.latDeg,
    observer.lonDeg,
    observer.elevationM ?? 0,
  );
  const eq = Astronomy.Equator(Astronomy.Body.Sun, dateUtc, obs, true, true);
  const hor = Astronomy.Horizon(dateUtc, obs, eq.ra, eq.dec, '');
  return hor.altitude;
}

/** Distinguishes day (> 0°), twilight (-18°..0°), and astronomical night (<= -18°). */
export function getTwilightState(observer: ObserverLocation, dateUtc: Date): TwilightState {
  const alt = getSunAltitudeDeg(observer, dateUtc);
  if (alt > 0) return 'day';
  if (alt > -18) return 'twilight';
  return 'night';
}
