import { describe, expect, it } from 'vitest';
import { createParticlePool } from './particles';

describe('particle pool', () => {
  it('caps capacity and expires particles', () => {
    const p = createParticlePool(3);
    for (let i = 0; i < 10; i++) p.spawn(0, 0, 1, 0, 0.5, 2, 0);
    expect(p.count).toBe(3);
    p.update(0.6);
    expect(p.count).toBe(0);
  });
  it('moves and fades', () => {
    const p = createParticlePool(4);
    p.spawn(0, 0, 10, 0, 1, 2, 1);
    p.update(0.5);
    const seen: number[] = [];
    p.forEach((x, _y, _s, a, c) => seen.push(x, a, c));
    expect(seen).toEqual([5, 0.5, 1]);
  });
});
