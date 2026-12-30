import { describe, expect, it } from 'vitest';
import { createScreenBasis, projectPoint } from './projection';

describe('Gnomonic sky projection', () => {
  it('proietta la direzione centrale al centro del canvas', () => {
    const basis = createScreenBasis(180, 45, 50, 600, 600);
    const p = projectPoint(basis, 180, 45);
    expect(p).not.toBeNull();
    expect(p!.x).toBeCloseTo(300, 1);
    expect(p!.y).toBeCloseTo(300, 1);
    expect(p!.inBounds).toBe(true);
  });

  it('scarta punti dietro l’osservatore', () => {
    const basis = createScreenBasis(0, 20, 50, 600, 600);
    expect(projectPoint(basis, 180, -20)).toBeNull();
  });

  it('gestisce zenit senza NaN', () => {
    const basis = createScreenBasis(0, 90, 50, 600, 600);
    const p = projectPoint(basis, 45, 85);
    expect(p).not.toBeNull();
    expect(Number.isFinite(p!.x)).toBe(true);
    expect(Number.isFinite(p!.y)).toBe(true);
  });
});
