/**
 * Cielo Vivo — Pure astronomical types.
 * No third-party library types leak outside `src/astronomy/`.
 */

export interface ObserverLocation {
  /** Latitude in degrees, positive North [-90, +90] */
  latDeg: number;
  /** Longitude in degrees, positive East [-180, +180] */
  lonDeg: number;
  /** Elevation above sea level in meters (optional, default 0) */
  elevationM?: number;
}

export interface EquatorialJ2000 {
  /** Right ascension J2000 in degrees [0, 360) */
  raDeg: number;
  /** Declination J2000 in degrees [-90, +90] */
  decDeg: number;
}

export interface HorizontalCoord {
  /** Azimuth in degrees: 0=N, 90=E, 180=S, 270=O */
  azimuthDeg: number;
  /** Altitude in degrees: 0=horizon, +90=zenith, negative=below horizon */
  altitudeDeg: number;
}

export interface ConstellationMatch {
  /** Official 3-letter IAU code (e.g. "Ori", "UMi", "Lyr") */
  code: string;
  /** Official Latin name */
  nameLat: string;
}

export interface GuideDeltas {
  /** Signed azimuth delta: positive = turn right/east, negative = turn left/west */
  deltaAzDeg: number;
  /** Altitude delta: positive = look higher, negative = look lower */
  deltaAltDeg: number;
  /** Great-circle angular separation in degrees */
  angularSepDeg: number;
  /** True when target is within the declared proximity threshold */
  isNear: boolean;
}

export type VisibilityBand = 'hidden' | 'low' | 'good' | 'excellent';

export type TwilightState = 'day' | 'twilight' | 'night';

export interface SkyTransform {
  /** Converts an equatorial J2000 coordinate to horizontal Az/Alt (no refraction). */
  toHorizontal(coord: EquatorialJ2000): HorizontalCoord;
  /** Converts a horizontal Az/Alt coordinate to equatorial J2000 (no refraction). */
  toEquatorialJ2000(coord: HorizontalCoord): EquatorialJ2000;
  /** Converts a precomputed J2000 unit vector [x, y, z] to horizontal Az/Alt. */
  unitVectorToHorizontal(x: number, y: number, z: number): HorizontalCoord;
}
