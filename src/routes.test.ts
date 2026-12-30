import { describe, expect, it } from 'vitest';
import { HOME_ITEMS } from './routes';

describe('Cielo Vivo routes', () => {
  it('contiene le 6 voci reali MVP senza modalità demo', () => {
    expect(HOME_ITEMS).toHaveLength(6);
    expect(HOME_ITEMS.some((i) => /demo/i.test(i.label) || /demo/i.test(i.id))).toBe(false);
  });

  it('ha identificatori univoci', () => {
    const ids = new Set(HOME_ITEMS.map((i) => i.id));
    expect(ids.size).toBe(HOME_ITEMS.length);
  });
});
