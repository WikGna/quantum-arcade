import { describe, expect, it } from 'vitest';
import { H } from './gates';
import { measureX, measureZ } from './measure';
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

describe('measureX', () => {
  const plus = applyGate(zero(), H);
  const minus = applyGate(one(), H);
  const freqPlus = (q: Qubit, n: number, seed: number): number => {
    const rng = createRng(seed);
    let plusCount = 0;
    for (let i = 0; i < n; i++) if (measureX(q, rng).outcome === '+') plusCount++;
    return plusCount / n;
  };
  it('|+> always gives +, |-> always gives -', () => {
    expect(freqPlus(plus, 200, 1)).toBe(1);
    expect(freqPlus(minus, 200, 1)).toBe(0);
  });
  it('|0> and |1> give + with probability 1/2', () => {
    expect(freqPlus(zero(), 4000, 7)).toBeGreaterThan(0.46);
    expect(freqPlus(zero(), 4000, 7)).toBeLessThan(0.54);
    expect(freqPlus(one(), 4000, 8)).toBeGreaterThan(0.46);
    expect(freqPlus(one(), 4000, 8)).toBeLessThan(0.54);
  });
  it('has P(+) = |a+b|^2/2 for an arbitrary state', () => {
    const q: Qubit = { alpha: complex(Math.sqrt(0.8)), beta: complex(Math.sqrt(0.2)) };
    const expected = Math.pow(Math.sqrt(0.8) + Math.sqrt(0.2), 2) / 2;
    expect(Math.abs(freqPlus(q, 20000, 3) - expected)).toBeLessThan(0.015);
  });
  it('post-state is |+> or |-> (a superposition)', () => {
    const rng = createRng(11);
    for (let i = 0; i < 50; i++) {
      const m = measureX(zero(), rng);
      expect(isBasis(m.qubit)).toBe(false);
      const [p0, p1] = probabilities(m.qubit);
      expect(p0).toBeCloseTo(0.5, 9);
      expect(p1).toBeCloseTo(0.5, 9);
      const sign = m.outcome === '+' ? 1 : -1;
      expect(m.qubit.beta.re * sign).toBeGreaterThan(0);
    }
  });
});
