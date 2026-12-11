import { describe, expect, it } from 'vitest';
import {
  bankPerfect,
  burnPool,
  createScore,
  earnDistance,
  multiplierOf,
  totalScore,
} from './score';

describe('score', () => {
  it('multiplier thresholds 1.5s and 3s', () => {
    expect(multiplierOf({ ...createScore(), superTime: 1.49 })).toBe(1);
    expect(multiplierOf({ ...createScore(), superTime: 1.5 })).toBe(2);
    expect(multiplierOf({ ...createScore(), superTime: 2.99 })).toBe(2);
    expect(multiplierOf({ ...createScore(), superTime: 3 })).toBe(4);
  });
  it('basis distance goes straight to banked at x1', () => {
    const s = earnDistance(createScore(), 5, 0.4, false);
    expect(s).toEqual({ banked: 5, pool: 0, superTime: 0 });
  });
  it('superposition distance goes to the pool at the multiplier', () => {
    let s = createScore();
    s = earnDistance(s, 1, 1.4, true);
    expect(s.pool).toBe(1);
    s = earnDistance(s, 1, 0.2, true); // superTime 1.6 -> x2
    expect(s.pool).toBe(3);
    expect(s.banked).toBe(0);
  });
  it('gate exit banks pool plus bonus x multiplier and resets', () => {
    const s = { banked: 10, pool: 50, superTime: 3.2 };
    const r = bankPerfect(s);
    expect(r.bonus).toBe(400);
    expect(r.score).toEqual({ banked: 460, pool: 0, superTime: 0 });
    expect(totalScore(r.score)).toBe(460);
  });
  it('burn loses the pool and resets the multiplier', () => {
    const r = burnPool({ banked: 10, pool: 50, superTime: 3.2 });
    expect(r.lost).toBe(50);
    expect(r.score).toEqual({ banked: 10, pool: 0, superTime: 0 });
  });
});
