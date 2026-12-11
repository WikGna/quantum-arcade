import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { isCoherenceLow, stepCoherence } from './coherence';

describe('coherence', () => {
  it('drains 1:1 in superposition and floors at 0', () => {
    expect(stepCoherence(4, true, 1)).toBeCloseTo(3);
    expect(stepCoherence(0.5, true, 1)).toBe(0);
  });
  it('regenerates in basis and caps', () => {
    expect(stepCoherence(1, false, 1)).toBeCloseTo(2);
    expect(stepCoherence(3.5, false, 5)).toBe(CONFIG.coherenceMax);
  });
  it('is low below 25%', () => {
    expect(isCoherenceLow(0.9)).toBe(true);
    expect(isCoherenceLow(1)).toBe(false);
  });
});
