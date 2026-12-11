import { describe, expect, it } from 'vitest';
import { I, X, gateEquals, matMul } from './gates';
import { applyGate, norm, one, qubitEquals, zero } from './qubit';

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
