import { describe, expect, it } from 'vitest';
import { complex } from '../quantum/complex';
import { applyAction, createRun, stepRun } from '../game/run';
import {
  formatPool,
  formatScore,
  formatLanePercents,
  formatLives,
  formatState,
  hCooldownFraction,
} from './hud';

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
  it('shows the sign after Z', () => {
    let r = applyAction(createRun(), { type: 'H' });
    r = applyAction(r, { type: 'Z' });
    expect(formatState(r.qubit)).toBe('|ψ⟩ = 0.71|0⟩ - 0.71|1⟩');
    r = applyAction(r, { type: 'Z' });
    expect(formatState(r.qubit)).toBe('|ψ⟩ = 0.71|0⟩ + 0.71|1⟩');
  });
  it('Z on |0> changes nothing; Z on |1> is a global phase, shown as +|1> (no -0.00)', () => {
    expect(formatState(applyAction(createRun(), { type: 'Z' }).qubit)).toBe(
      '|ψ⟩ = 1.00|0⟩ + 0.00|1⟩',
    );
    let r = applyAction(createRun(), { type: 'X' });
    r = applyAction(r, { type: 'Z' });
    expect(formatState(r.qubit)).toBe('|ψ⟩ = 0.00|0⟩ + 1.00|1⟩');
  });
  it('hides global phase on basis states', () => {
    const neg = { alpha: complex(-1, 0), beta: complex(0, 0) };
    expect(formatState(neg)).toBe('|ψ⟩ = 1.00|0⟩ + 0.00|1⟩');
    const negOne = { alpha: complex(0, 0), beta: complex(-1, 0) };
    expect(formatState(negOne)).toBe('|ψ⟩ = 0.00|0⟩ + 1.00|1⟩');
    const r = Math.SQRT1_2;
    expect(formatState({ alpha: complex(-r, 0), beta: complex(-r, 0) })).toBe(
      '|ψ⟩ = 0.71|0⟩ + 0.71|1⟩',
    );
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

describe('score formatting', () => {
  it('shows score with multiplier and pool', () => {
    const s = { banked: 100.7, pool: 20.2, superTime: 3 };
    expect(formatScore(s)).toBe('Score 120  ×4');
    expect(formatPool(s)).toBe('Pool 20');
  });
});
