import { describe, expect, it } from 'vitest';
import { applyAction, createRun, stepRun } from '../game/run';
import { formatLanePercents, formatLives, formatState, hCooldownFraction } from './hud';

describe('hud formatting', () => {
  it('formats basis states', () => {
    expect(formatState(createRun().qubit)).toBe('|ψ⟩ = 1.00|0⟩ + 0.00|1⟩');
    const x = applyAction(createRun(), { type: 'X' });
    expect(formatState(x.qubit)).toBe('|ψ⟩ = 0.00|0⟩ + 1.00|1⟩');
  });
  it('formats |+> and |->', () => {
    const plus = applyAction(createRun(), { type: 'H' });
    expect(formatState(plus.qubit)).toBe('|ψ⟩ = 0.71|0⟩ + 0.71|1⟩');
    let minus = applyAction(createRun(), { type: 'X' });
    minus = applyAction(minus, { type: 'H' });
    expect(formatState(minus.qubit)).toBe('|ψ⟩ = 0.71|0⟩ - 0.71|1⟩');
  });
  it('lane percentages come from probabilities', () => {
    const plus = applyAction(createRun(), { type: 'H' });
    expect(formatLanePercents(plus.qubit)).toEqual(['50%', '50%']);
  });
  it('cooldown fraction is read from the run', () => {
    const r = applyAction(createRun(), { type: 'H' });
    expect(hCooldownFraction(r)).toBeCloseTo(1, 9);
    expect(hCooldownFraction(createRun())).toBe(0);
    expect(hCooldownFraction(stepRun(r, 0.25))).toBeCloseTo(0.5, 6);
  });
});

describe('lives', () => {
  it('formats lives as hearts', () => {
    expect(formatLives(3)).toBe('Lives ♥♥♥');
    expect(formatLives(1)).toBe('Lives ♥♡♡');
    expect(formatLives(0)).toBe('Lives ♡♡♡');
  });
});
