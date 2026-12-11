import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { createLoop } from './loop';
import { isBasis, probabilities } from '../quantum/qubit';
import {
  applyAction,
  createRun,
  hCooldownRemaining,
  inSuperposition,
  laneOf,
  stepRun,
  type Run,
} from './run';

describe('run', () => {
  it('starts in the left lane', () => {
    expect(laneOf(createRun())).toBe(0);
  });
  it('action X changes lane, twice returns', () => {
    const a = applyAction(createRun(), { type: 'X' });
    expect(laneOf(a)).toBe(1);
    expect(laneOf(applyAction(a, { type: 'X' }))).toBe(0);
  });
  it('does not mutate the previous state', () => {
    const r = createRun();
    applyAction(r, { type: 'X' });
    expect(laneOf(r)).toBe(0);
  });
});

describe('loop', () => {
  const simulate = (frameSeconds: number[]): Run => {
    let run = createRun();
    const loop = createLoop((dt) => {
      run = stepRun(run, dt);
    });
    for (const f of frameSeconds) loop.advance(f);
    return run;
  };

  it('distance grows with time at constant step, independent of fps', () => {
    const at60 = simulate(Array(120).fill(1 / 60));
    const at144 = simulate(Array(288).fill(1 / 144));
    const at30 = simulate(Array(60).fill(1 / 30));
    const expected = CONFIG.baseSpeed * 2;
    for (const r of [at60, at144, at30]) {
      expect(Math.abs(r.distance - expected)).toBeLessThan(CONFIG.baseSpeed / CONFIG.stepHz + 1e-6);
    }
  });
  it('runs a whole number of steps and carries remainder', () => {
    let n = 0;
    const loop = createLoop(() => n++, 100);
    expect(loop.advance(0.025)).toBe(2);
    expect(loop.alpha).toBeCloseTo(0.5, 6);
    expect(loop.advance(0.005)).toBe(1);
    expect(n).toBe(3);
  });
  it('clamps huge frames', () => {
    let n = 0;
    const loop = createLoop(() => n++, 100, 0.25);
    loop.advance(10);
    expect(n).toBe(25);
  });
});

describe('H action', () => {
  const H = { type: 'H' } as const;
  const X = { type: 'X' } as const;
  const advance = (run: Run, seconds: number): Run => {
    let r = run;
    for (let i = 0; i < Math.round(seconds * CONFIG.stepHz); i++) r = stepRun(r, 1 / CONFIG.stepHz);
    return r;
  };

  it('splits into superposition and HH returns to basis', () => {
    const a = applyAction(createRun(), H);
    expect(inSuperposition(a)).toBe(true);
    const [p0, p1] = probabilities(a.qubit);
    expect(p0).toBeCloseTo(0.5, 9);
    expect(p1).toBeCloseTo(0.5, 9);
    const b = applyAction(advance(a, 0.5), H);
    expect(isBasis(b.qubit)).toBe(true);
    expect(laneOf(b)).toBe(0);
  });
  it('is ignored during cooldown and works after 0.5 s', () => {
    const a = applyAction(createRun(), H);
    expect(hCooldownRemaining(a)).toBeCloseTo(CONFIG.hCooldownSeconds, 9);
    expect(applyAction(a, H)).toBe(a);
    const almost = advance(a, 0.4);
    expect(applyAction(almost, H)).toBe(almost);
    const ready = advance(a, 0.5);
    expect(hCooldownRemaining(ready)).toBe(0);
    expect(inSuperposition(applyAction(ready, H))).toBe(false);
  });
  it('H, X, H returns to the same lane (X|+> = |+>)', () => {
    let r = applyAction(createRun(), H);
    r = applyAction(r, X);
    r = applyAction(advance(r, 0.5), H);
    expect(laneOf(r)).toBe(0);
    expect(isBasis(r.qubit)).toBe(true);
  });
  it('X in superposition keeps probabilities', () => {
    const r = applyAction(applyAction(createRun(), H), X);
    expect(inSuperposition(r)).toBe(true);
  });
});
