import { describe, expect, it } from 'vitest';
import { complex } from '../quantum/complex';
import { applyGate, zero, type Qubit } from '../quantum/qubit';
import { H, Z } from '../quantum/gates';
import { displayAmplitudes, phaseColor, phaseSymbol, PHASE_COLORS } from './phase';

describe('phase helpers', () => {
  it('positive amplitude is cyan +', () => {
    expect(phaseColor(complex(0.7, 0))).toBe(PHASE_COLORS.plus);
    expect(phaseSymbol(complex(0.7, 0))).toBe('+');
  });
  it('negative amplitude is magenta −', () => {
    expect(phaseColor(complex(-0.7, 0))).toBe(PHASE_COLORS.minus);
    expect(phaseSymbol(complex(-0.7, 0))).toBe('−');
  });
  it('|-> has + on |0> and − on |1>', () => {
    const q = applyGate(applyGate(zero(), H), Z);
    expect(phaseSymbol(q.alpha)).toBe('+');
    expect(phaseSymbol(q.beta)).toBe('−');
  });
  it('zero (even -0) is plus', () => {
    expect(phaseSymbol(complex(-0, 0))).toBe('+');
  });
});

describe('displayAmplitudes (global phase normalisation)', () => {
  const q = (a: number, b: number): Qubit => ({ alpha: complex(a, 0), beta: complex(b, 0) });
  it('basis states show as + regardless of global sign', () => {
    const [a, b] = displayAmplitudes(q(-1, 0));
    expect(phaseSymbol(a)).toBe('+');
    expect(a.re).toBe(1);
    expect(Object.is(b.re, 0)).toBe(true);
    const [c, d] = displayAmplitudes(q(0, -1));
    expect(d.re).toBe(1);
    expect(c.re).toBe(0);
  });
  it('keeps relative phase', () => {
    const r = Math.SQRT1_2;
    const [a, b] = displayAmplitudes(q(-r, r));
    expect(a.re).toBeCloseTo(r, 9);
    expect(b.re).toBeCloseTo(-r, 9);
  });
  it('does not mutate the state', () => {
    const s = q(-1, 0);
    displayAmplitudes(s);
    expect(s.alpha.re).toBe(-1);
  });
});
