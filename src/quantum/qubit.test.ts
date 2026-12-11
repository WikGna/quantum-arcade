import { describe, expect, it } from 'vitest';
import { complex } from './complex';
import { H, I, X, gateEquals, matMul } from './gates';
import { applyGate, isBasis, norm, one, probabilities, qubitEquals, zero } from './qubit';

describe('X gate', () => {
  it('XX = I', () => {
    expect(gateEquals(matMul(X, X), I)).toBe(true);
  });
  it('X|0> = |1>', () => {
    expect(qubitEquals(applyGate(zero(), X), one())).toBe(true);
  });
  it('X|1> = |0>', () => {
    expect(qubitEquals(applyGate(one(), X), zero())).toBe(true);
  });
  it('keeps norm = 1', () => {
    expect(norm(applyGate(zero(), X))).toBeCloseTo(1, 12);
    expect(norm(applyGate(applyGate(zero(), X), X))).toBeCloseTo(1, 12);
  });
});

describe('Hadamard and selectors', () => {
  const s = Math.SQRT1_2;
  it('HH = I', () => {
    expect(gateEquals(matMul(H, H), I)).toBe(true);
  });
  it('H|0> = |+>', () => {
    expect(qubitEquals(applyGate(zero(), H), { alpha: complex(s, 0), beta: complex(s, 0) })).toBe(
      true,
    );
  });
  it('H|1> = |->', () => {
    expect(qubitEquals(applyGate(one(), H), { alpha: complex(s, 0), beta: complex(-s, 0) })).toBe(
      true,
    );
  });
  it('X|+> = |+>', () => {
    const plus = applyGate(zero(), H);
    expect(qubitEquals(applyGate(plus, X), plus)).toBe(true);
  });
  it('probabilities', () => {
    expect(probabilities(zero())).toEqual([1, 0]);
    const [p0, p1] = probabilities(applyGate(zero(), H));
    expect(p0).toBeCloseTo(0.5, 9);
    expect(p1).toBeCloseTo(0.5, 9);
  });
  it('isBasis with tolerance', () => {
    expect(isBasis(zero())).toBe(true);
    expect(isBasis(one())).toBe(true);
    expect(isBasis(applyGate(zero(), H))).toBe(false);
    expect(isBasis(applyGate(applyGate(zero(), H), H))).toBe(true); // float residue
  });
});
