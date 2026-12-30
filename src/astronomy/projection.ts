/**
 * Pure gnomonic sky projection centered on the observer's gaze direction (Az/Alt).
 *
 * Formula:
 * - Convert both gaze and star (az, alt) into unit vectors in East-North-Up (ENU).
 * - Build orthonormal screen basis (right, up, forward) at gaze.
 * - For a star with dot = v · forward > 0 (in front of observer):
 *     x_ndc = (v · right) / (dot * tan(fov/2))
 *     y_ndc = (v · up) / (dot * tan(fov/2))
 * - Stars with dot <= 0 are behind the observer and clipped.
 *
 * Note: approximate guide projection; optical alignment on Meta Ray-Ban Display
 * glasses must be verified on real hardware (Prompt 11).
 */

const DEG2RAD = Math.PI / 180;

export interface ProjectedPoint {
  x: number;
  y: number;
  inBounds: boolean;
}

export interface ScreenBasis {
  fx: number; fy: number; fz: number; // forward
  rx: number; ry: number; rz: number; // right
  ux: number; uy: number; uz: number; // up
  scale: number;
  halfW: number;
  halfH: number;
}

function horToEnu(azDeg: number, altDeg: number): [number, number, number] {
  const az = azDeg * DEG2RAD;
  const alt = altDeg * DEG2RAD;
  const cosAlt = Math.cos(alt);
  return [cosAlt * Math.sin(az), cosAlt * Math.cos(az), Math.sin(alt)];
}

export function createScreenBasis(
  gazeAzDeg: number,
  gazeAltDeg: number,
  fovDeg: number,
  width: number,
  height: number,
): ScreenBasis {
  const [fx, fy, fz] = horToEnu(gazeAzDeg, gazeAltDeg);
  // World up = (0, 0, 1). Near zenith/nadir fallback to North (0, 1, 0).
  const wux = Math.abs(fz) > 0.999 ? 0 : 0;
  const wuy = Math.abs(fz) > 0.999 ? 1 : 0;
  const wuz = Math.abs(fz) > 0.999 ? 0 : 1;

  // right = normalize(forward x worldUp)
  let rx = fy * wuz - fz * wuy;
  let ry = fz * wux - fx * wuz;
  let rz = fx * wuy - fy * wux;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen; ry /= rLen; rz /= rLen;

  // up = right x forward
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const tanHalf = Math.tan((Math.max(15, Math.min(100, fovDeg)) * 0.5) * DEG2RAD);
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const scale = Math.min(halfW, halfH) / tanHalf;

  return { fx, fy, fz, rx, ry, rz, ux, uy, uz, scale, halfW, halfH };
}

export function projectPoint(
  basis: ScreenBasis,
  azDeg: number,
  altDeg: number,
): ProjectedPoint | null {
  const [vx, vy, vz] = horToEnu(azDeg, altDeg);
  const dot = vx * basis.fx + vy * basis.fy + vz * basis.fz;
  if (dot <= 0.05) return null; // behind observer

  const xr = vx * basis.rx + vy * basis.ry + vz * basis.rz;
  const yu = vx * basis.ux + vy * basis.uy + vz * basis.uz;
  const x = basis.halfW + (xr / dot) * basis.scale;
  const y = basis.halfH - (yu / dot) * basis.scale;
  const inBounds = x >= -20 && x <= basis.halfW * 2 + 20 && y >= -20 && y <= basis.halfH * 2 + 20;
  return { x, y, inBounds };
}
