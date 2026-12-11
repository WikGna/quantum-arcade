import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { totalScore } from './score';
import {
  applyAction,
  applyActionWithEvents,
  createRun,
  inSuperposition,
  stepRunWithEvents,
  type GameEvent,
  type Run,
} from './run';

const noWalls = (r: Run): Run => ({ ...r, spawner: { ...r.spawner, nextDistance: 1e9 } });
const spawnerless = (): Run => noWalls(createRun(1));
const advance = (run: Run, seconds: number): { run: Run; events: GameEvent[] } => {
  const events: GameEvent[] = [];
  const dt = 1 / 120;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    const s = stepRunWithEvents(run, dt);
    run = s.run;
    events.push(...s.events);
  }
  return { run, events };
};

describe('scoring in a run', () => {
  it('banks distance directly in a basis state', () => {
    const { run } = advance(spawnerless(), 1);
    expect(run.score.pool).toBe(0);
    expect(run.score.banked).toBeCloseTo(CONFIG.baseSpeed, 1);
  });
  it('pools points in superposition and does not bank on its own', () => {
    const { run } = advance(applyAction(spawnerless(), { type: 'H' }), 1);
    expect(run.score.banked).toBe(0);
    expect(run.score.pool).toBeGreaterThan(CONFIG.baseSpeed * 0.99);
  });
  it('banks only on gate exit, with a perfectInterference event', () => {
    let { run } = advance(applyAction(spawnerless(), { type: 'H' }), 1);
    const pool = run.score.pool;
    const res = applyActionWithEvents(run, { type: 'H' });
    expect(inSuperposition(res.run)).toBe(false);
    const ev = res.events.find((e) => e.type === 'perfectInterference');
    expect(ev).toMatchObject({ type: 'perfectInterference', bonus: CONFIG.perfectBonus });
    expect(res.run.score.pool).toBe(0);
    expect(res.run.score.banked).toBeCloseTo(pool + CONFIG.perfectBonus);
    // X / Z in superposition do not bank.
    run = applyAction(run, { type: 'Z' });
    expect(run.score.pool).toBe(pool);
  });
  it('X within superposition emits no events', () => {
    const r = applyAction(spawnerless(), { type: 'H' });
    expect(applyActionWithEvents(r, { type: 'X' }).events).toEqual([]);
  });
  it('burns the pool on wall measurement', () => {
    let run = applyAction(spawnerless(), { type: 'H' });
    run = { ...advance(run, 0.5).run };
    const pool = run.score.pool;
    run = {
      ...run,
      objects: [{ kind: 'wall', distance: run.distance + 0.01, lane: 0 }],
      rngState: run.rngState,
    };
    const { run: after, events } = advance(run, 0.05);
    expect(events.some((e) => e.type === 'measured')).toBe(true);
    expect(events).toContainEqual({ type: 'poolLost', amount: expect.any(Number) });
    expect(after.score.pool).toBeLessThan(pool);
    expect(after.score.superTime).toBe(0);
  });
});

describe('coherence in a run', () => {
  it('drains in superposition and regenerates in basis', () => {
    let { run } = advance(applyAction(spawnerless(), { type: 'H' }), 1);
    expect(run.coherence).toBeCloseTo(CONFIG.coherenceMax - 1, 1);
    run = applyAction({ ...run, hCooldown: 0 }, { type: 'H' });
    run = advance(run, 0.5).run;
    expect(run.coherence).toBeGreaterThan(CONFIG.coherenceMax - 1);
  });
  it('auto-measures at zero without losing a life, and burns the pool', () => {
    const { run, events } = advance(applyAction(spawnerless(), { type: 'H' }), 4.1);
    const d = events.find((e) => e.type === 'decohered');
    expect(d).toBeDefined();
    expect(inSuperposition(run)).toBe(false);
    expect(run.lives).toBe(CONFIG.lives);
    expect(run.score.pool).toBe(0);
    expect(events.some((e) => e.type === 'poolLost')).toBe(true);
    expect(totalScore(run.score)).toBeGreaterThan(0);
  });
  it('wall rule still applies in the step after decoherence', () => {
    let run = applyAction(spawnerless(), { type: 'H' });
    run = { ...run, coherence: 0.001 };
    // Place walls in both lanes: whichever the collapse picks is hit.
    run = {
      ...run,
      objects: [
        { kind: 'wall', distance: run.distance + 0.05, lane: 0 },
        { kind: 'wall', distance: run.distance + 0.05, lane: 1 },
      ],
    };
    const { run: after, events } = advance(run, 0.05);
    expect(events.some((e) => e.type === 'decohered')).toBe(true);
    expect(after.lives).toBeLessThan(CONFIG.lives);
  });
});
