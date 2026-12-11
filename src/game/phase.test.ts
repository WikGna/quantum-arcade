import { describe, expect, it } from 'vitest';
import { isBasis, probabilities } from '../quantum/qubit';
import { CONFIG } from './config';
import { applyAction, createRun, stepRunWithEvents, type GameEvent, type Run } from './run';

const DT = 1 / CONFIG.stepHz;
const wait = (run: Run, seconds: number): Run => {
  let r = run;
  for (let i = 0; i < Math.ceil(seconds / DT); i++) r = stepRunWithEvents(r, DT).run;
  return r;
};
const noSpawn = (run: Run): Run => ({
  ...run,
  spawner: { ...run.spawner, nextDistance: Infinity },
});

/** H, Z, H with the H cooldown elapsed in between (no walls queued). */
const hzh = (seed: number): Run => {
  let r = noSpawn(createRun(seed));
  r = applyAction(r, { type: 'H' });
  r = applyAction(r, { type: 'Z' }); // no cooldown
  r = wait(r, CONFIG.hCooldownSeconds + 0.05);
  return applyAction(r, { type: 'H' });
};

describe('Z action', () => {
  it('has no cooldown and can be repeated immediately', () => {
    let r = applyAction(createRun(), { type: 'H' });
    r = applyAction(r, { type: 'Z' });
    r = applyAction(r, { type: 'Z' });
    expect(r.qubit.beta.re).toBeGreaterThan(0);
    expect(r.hCooldown).toBe(CONFIG.hCooldownSeconds);
  });
  it('is ignored after game over', () => {
    const r = { ...createRun(), status: 'gameOver' as const };
    expect(applyAction(r, { type: 'Z' })).toBe(r);
  });
  it('H, Z, H from lane 0 lands deterministically in lane 1', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = hzh(seed);
      expect(isBasis(r.qubit)).toBe(true);
      expect(probabilities(r.qubit)[1]).toBeCloseTo(1, 9);
    }
  });
  it('H, Z, H survives a wall on lane 0 with no measurement event', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let r = hzh(seed);
      r = { ...r, objects: [{ kind: 'wall', lane: 0, distance: r.distance + 0.01 }] };
      const events: GameEvent[] = [];
      for (let i = 0; i < 10; i++) {
        const s = stepRunWithEvents(r, DT);
        r = s.run;
        events.push(...s.events);
      }
      expect(events).toEqual([]);
      expect(r.lives).toBe(CONFIG.lives);
      expect(r.objects).toHaveLength(0);
    }
  });
});
