import { describe, expect, it } from 'vitest';
import { complex } from '../quantum/complex';
import { applyGate, zero } from '../quantum/qubit';
import { H, Z } from '../quantum/gates';
import { phaseColor, phaseSymbol, PHASE_COLORS } from './phase';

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
