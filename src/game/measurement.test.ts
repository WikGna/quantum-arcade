import { describe, expect, it } from 'vitest';
import { isBasis, probabilities } from '../quantum/qubit';
import { CONFIG } from './config';
import {
  applyAction,
  canRestart,
  createRun,
  stepRunWithEvents,
  timeScale,
  type GameEvent,
  type Run,
} from './run';

const DT = 1 / CONFIG.stepHz;

/** Run with a single wall placed right at the ship, nothing else queued. */
const withWall = (run: Run, lane: 0 | 1, ahead = 0.01): Run => ({
  ...run,
  objects: [{ kind: 'wall', lane, distance: run.distance + ahead }],
});
const tick = (run: Run, n = 1): { run: Run; events: GameEvent[] } => {
  const events: GameEvent[] = [];
  let r = run;
  for (let i = 0; i < n; i++) {
    const s = stepRunWithEvents(r, DT);
    r = s.run;
    events.push(...s.events);
  }
  return { run: r, events };
};
const noSpawn = (run: Run): Run => ({
  ...run,
  spawner: { ...run.spawner, nextDistance: Infinity },
});

describe('wall collision', () => {
  it('basis state in the wall lane is a hit: removes a life, no measurement', () => {
    const r = withWall(noSpawn(createRun(1)), 0);
    const s = tick(r, 3);
    expect(s.run.lives).toBe(CONFIG.lives - 1);
    expect(s.events.map((e) => e.type)).toEqual(['hit']);
    expect(s.run.objects).toHaveLength(0);
  });
  it('basis state in the other lane survives untouched', () => {
    const r = withWall(noSpawn(createRun(1)), 1);
    const s = tick(r, 3);
    expect(s.run.lives).toBe(CONFIG.lives);
    expect(s.events).toEqual([]);
    expect(s.run.objects).toHaveLength(0);
  });
  it('superposition is measured, collapses, and reports p/outcome/survived', () => {
    let seen = 0;
    const outcomes = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const r = withWall(noSpawn(applyAction(createRun(seed), { type: 'H' })), 0);
      const s = tick(r, 3);
      const m = s.events.find((e) => e.type === 'measured');
      expect(m).toBeDefined();
      if (m?.type !== 'measured') continue;
      seen++;
      outcomes.add(m.outcome);
      expect(isBasis(s.run.qubit)).toBe(true);
      expect(probabilities(s.run.qubit)[m.outcome]).toBeCloseTo(1, 9);
      expect(m.p).toBeCloseTo(0.5, 9);
      expect(m.survived).toBe(m.outcome !== 0); // wall on lane 0
      expect(s.events.some((e) => e.type === 'hit')).toBe(!m.survived);
      expect(s.run.lives).toBe(m.survived ? CONFIG.lives : CONFIG.lives - 1);
      expect(timeScale(s.run)).toBeLessThan(1);
    }
    expect(seen).toBe(40);
    expect(outcomes.size).toBe(2);
  });
  it('is deterministic for the same seed', () => {
    const go = (): unknown =>
      tick(withWall(noSpawn(applyAction(createRun(9), { type: 'H' })), 1), 3).events;
    expect(go()).toEqual(go());
  });
});

describe('lives, invulnerability, game over', () => {
  it('invulnerability blocks the next hit and expires after 1.5 s', () => {
    let r = withWall(noSpawn(createRun(1)), 0);
    r = tick(r, 3).run;
    expect(r.lives).toBe(2);
    expect(r.invulnerable).toBeGreaterThan(0);
    const blocked = tick(withWall(r, 0), 3);
    expect(blocked.run.lives).toBe(2);
    expect(blocked.events).toEqual([]);
    expect(blocked.run.objects).toHaveLength(0); // ship passed through
    const later = tick(blocked.run, Math.ceil(CONFIG.invulnerableSeconds * CONFIG.stepHz) + 2).run;
    expect(later.invulnerable).toBe(0);
    expect(tick(withWall(later, 0), 3).run.lives).toBe(1);
  });
  it('zero lives means gameOver, with a gameOver event, and the run freezes', () => {
    let r: Run = noSpawn({ ...createRun(1), lives: 1 });
    const s = tick(withWall(r, 0), 3);
    expect(s.run.lives).toBe(0);
    expect(s.run.status).toBe('gameOver');
    expect(s.events.map((e) => e.type)).toEqual(['hit', 'gameOver']);
    const frozen = stepRunWithEvents(s.run, DT);
    expect(frozen.run.distance).toBe(s.run.distance);
    expect(applyAction(s.run, { type: 'X' })).toBe(s.run);
    r = s.run;
    expect(canRestart(r)).toBe(false);
    expect(canRestart(tick(r, Math.ceil(CONFIG.restartDelaySeconds * CONFIG.stepHz) + 2).run)).toBe(
      true,
    );
  });
  it('slow-mo scales game time and wears off in real time', () => {
    const r = withWall(noSpawn(applyAction(createRun(3), { type: 'H' })), 0);
    const s = tick(r, 3).run;
    expect(timeScale(s)).toBe(CONFIG.slowMoScale);
    const d0 = s.distance;
    const next = stepRunWithEvents(s, DT).run;
    expect(next.distance - d0).toBeCloseTo(s.speed * DT * CONFIG.slowMoScale, 9);
    const done = tick(s, Math.ceil(CONFIG.slowMoSeconds * CONFIG.stepHz) + 2).run;
    expect(timeScale(done)).toBe(1);
  });
  it('generates walls as the run advances', () => {
    const r = tick(createRun(4), CONFIG.stepHz * 5).run;
    expect(r.objects.length + (r.lives < CONFIG.lives ? 1 : 0)).toBeGreaterThan(0);
  });
});

describe('measurement during invulnerability', () => {
  const invulnerableRun = (): Run => ({ ...noSpawn(createRun(3)), invulnerable: 1 });

  it('a superposed ship is still measured: collapse, pool burnt, multiplier reset, no life lost', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const base = applyAction({ ...invulnerableRun(), rngState: seed }, { type: 'H' });
      const r = withWall(
        { ...base, score: { banked: 5, pool: 50, superTime: 5 }, coherence: base.coherence },
        1,
      );
      const s = tick(r, 3);
      const m = s.events.find((e) => e.type === 'measured');
      expect(m).toBeDefined();
      expect(isBasis(s.run.qubit)).toBe(true);
      expect(s.run.score.pool).toBe(0);
      expect(s.run.score.superTime).toBe(0);
      expect(s.run.score.banked).toBeGreaterThanOrEqual(5);
      expect(s.events.some((e) => e.type === 'poolLost')).toBe(true);
      expect(s.events.some((e) => e.type === 'hit')).toBe(false);
      expect(s.run.lives).toBe(CONFIG.lives);
      expect(s.run.slowMo).toBeGreaterThan(0);
    }
  });

  it('a basis ship passes the wall untouched', () => {
    const s = tick(withWall(invulnerableRun(), 0), 3);
    expect(s.events).toEqual([]);
    expect(s.run.lives).toBe(CONFIG.lives);
    expect(s.run.objects).toHaveLength(0);
  });
});
