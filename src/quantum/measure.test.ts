import { describe, expect, it } from 'vitest';
import { H } from './gates';
import { measureZ } from './measure';
import { applyGate, isBasis, one, probabilities, zero, type Qubit } from './qubit';
import { createRng } from './rng';
import { complex } from './complex';

const sample = (q: Qubit, n: number, seed: number): number => {
  const rng = createRng(seed);
  let ones = 0;
  for (let i = 0; i < n; i++) ones += measureZ(q, rng).outcome;
  return ones / n;
};

describe('measureZ', () => {
  it('is deterministic for a known seed', () => {
    const plus = applyGate(zero(), H);
    const run = (): number[] => {
      const rng = createRng(2024);
      return Array.from({ length: 32 }, () => measureZ(plus, rng).outcome);
    };
    expect(run()).toEqual(run());
    expect(run()).toContain(0);
    expect(run()).toContain(1);
  });
  it('collapses to a basis state matching the outcome', () => {
    const plus = applyGate(zero(), H);
    const rng = createRng(5);
    for (let i = 0; i < 50; i++) {
      const m = measureZ(plus, rng);
      expect(isBasis(m.qubit)).toBe(true);
      expect(probabilities(m.qubit)[m.outcome]).toBeCloseTo(1, 9);
    }
  });
  it('basis states always give their value', () => {
    const rng = createRng(9);
    for (let i = 0; i < 100; i++) {
      expect(measureZ(zero(), rng).outcome).toBe(0);
      expect(measureZ(one(), rng).outcome).toBe(1);
    }
  });
  it('10k samples from |+> are within 2% of 50%', () => {
    expect(Math.abs(sample(applyGate(zero(), H), 10_000, 1) - 0.5)).toBeLessThan(0.02);
  });
  it('10k samples from cos/sin state are within 2% of |amp|^2', () => {
    const th = 0.6;
    const q: Qubit = { alpha: complex(Math.cos(th), 0), beta: complex(Math.sin(th), 0) };
    expect(Math.abs(sample(q, 10_000, 77) - Math.sin(th) ** 2)).toBeLessThan(0.02);
  });
});
