import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { createLoop } from './loop';
import { applyAction, createRun, laneOf, stepRun, type Run } from './run';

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
