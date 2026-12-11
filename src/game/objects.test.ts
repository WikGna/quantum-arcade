import { describe, expect, it } from 'vitest';
import { applyGate, isBasis, one, probabilities, zero } from '../quantum/qubit';
import { H, X } from '../quantum/gates';
import { CONFIG } from './config';
import { createRun, stepRunWithEvents, type GameEvent, type Run } from './run';
import type { RoadObject } from './road';

const DT = 1 / CONFIG.stepHz;

const scene = (obj: (distance: number) => RoadObject, patch: Partial<Run> = {}): Run => {
  const r = createRun(1);
  return {
    ...r,
    spawner: { ...r.spawner, nextDistance: Infinity },
    objects: [obj(r.distance + 0.01)],
    ...patch,
  };
};
const tick = (run: Run, n = 3): { run: Run; events: GameEvent[] } => {
  const events: GameEvent[] = [];
  let r = run;
  for (let i = 0; i < n; i++) {
    const s = stepRunWithEvents(r, DT);
    r = s.run;
    events.push(...s.events);
  }
  return { run: r, events };
};

describe('phase field', () => {
  it('lane 1 negates beta (Z), no damage or measurement', () => {
    const plus = applyGate(zero(), H);
    const s = tick(scene((distance) => ({ kind: 'phase', lane: 1, distance }), { qubit: plus }));
    expect(s.run.qubit.alpha.re).toBeCloseTo(plus.alpha.re, 9);
    expect(s.run.qubit.beta.re).toBeCloseTo(-plus.beta.re, 9);
    expect(s.run.lives).toBe(CONFIG.lives);
    expect(s.events).toEqual([{ type: 'phaseFlipped', lane: 1 }]);
  });
  it('lane 0 negates alpha (-Z)', () => {
    const plus = applyGate(zero(), H);
    const s = tick(scene((distance) => ({ kind: 'phase', lane: 0, distance }), { qubit: plus }));
    expect(s.run.qubit.alpha.re).toBeCloseTo(-plus.alpha.re, 9);
    expect(s.run.qubit.beta.re).toBeCloseTo(plus.beta.re, 9);
  });
  it('does not measure: superposition and pool survive', () => {
    const plus = applyGate(zero(), H);
    const s = tick(
      scene((distance) => ({ kind: 'phase', lane: 0, distance }), {
        qubit: plus,
        score: { banked: 0, pool: 50, superTime: 0 },
      }),
    );
    expect(isBasis(s.run.qubit)).toBe(false);
    expect(s.run.score.pool).toBeGreaterThan(50);
  });
  it('on |1> in lane 1 it is a global-phase-visible sign flip only', () => {
    const s = tick(scene((distance) => ({ kind: 'phase', lane: 1, distance }), { qubit: one() }));
    expect(probabilities(s.run.qubit)[1]).toBeCloseTo(1, 9);
    expect(s.run.qubit.beta.re).toBeCloseTo(-1, 9);
  });
});

describe('detector', () => {
  const minus = applyGate(one(), H);
  const det =
    (expected: '+' | '-') =>
    (distance: number): RoadObject => ({
      kind: 'detector',
      expected,
      distance,
    });

  it('|-> through a "-" detector always succeeds and banks the bonus', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const base = scene(det('-'), { qubit: minus, rngState: seed * 7919 });
      const s = tick(base);
      const e = s.events.find((x) => x.type === 'detected');
      expect(e).toMatchObject({ outcome: '-', success: true, bonus: CONFIG.detectorBonus });
      expect(s.run.score.banked).toBeGreaterThanOrEqual(CONFIG.detectorBonus);
    }
  });
  it('|0> succeeds about half of the time', () => {
    let ok = 0;
    const n = 600;
    for (let seed = 1; seed <= n; seed++) {
      const s = tick(scene(det('+'), { rngState: seed * 104729 }));
      const e = s.events.find((x) => x.type === 'detected');
      if (e && e.type === 'detected' && e.success) ok++;
    }
    expect(ok / n).toBeGreaterThan(0.42);
    expect(ok / n).toBeLessThan(0.58);
  });
  it('a miss pays nothing; the ship stays in superposition and keeps pool and multiplier', () => {
    const s = tick(
      scene(det('-'), {
        score: { banked: 10, pool: 40, superTime: 2 },
        qubit: applyGate(zero(), H), // |+> always measures +
      }),
    );
    const e = s.events.find((x) => x.type === 'detected');
    expect(e).toMatchObject({ outcome: '+', success: false, bonus: 0 });
    expect(isBasis(s.run.qubit)).toBe(false);
    expect(s.events.some((x) => x.type === 'poolLost' || x.type === 'measured')).toBe(false);
    expect(s.run.score.pool).toBeGreaterThan(40);
    expect(s.run.score.superTime).toBeGreaterThan(2);
  });
  it('never costs a life', () => {
    const s = tick(scene(det('-'), { qubit: applyGate(zero(), X) }));
    expect(s.run.lives).toBe(CONFIG.lives);
  });
});

describe('life pickup', () => {
  const life =
    (lane: 0 | 1) =>
    (distance: number): RoadObject => ({ kind: 'life', lane, distance });
  it('is collected in a basis state in its lane', () => {
    const s = tick(scene(life(0), { lives: 2 }));
    expect(s.run.lives).toBe(3);
    expect(s.events).toEqual([{ type: 'lifeGained', lives: 3 }]);
  });
  it('is missed in the other lane', () => {
    const s = tick(scene(life(1), { lives: 2 }));
    expect(s.run.lives).toBe(2);
    expect(s.events).toEqual([]);
  });
  it('is missed in superposition and does not measure', () => {
    const s = tick(scene(life(0), { lives: 2, qubit: applyGate(zero(), H) }));
    expect(s.run.lives).toBe(2);
    expect(s.events.some((e) => e.type === 'measured')).toBe(false);
    expect(isBasis(s.run.qubit)).toBe(false);
  });
});

describe('difficulty in the run', () => {
  it('speed ramps with distance up to the cap', () => {
    let r = scene((d) => ({ kind: 'wall', lane: 1, distance: d + 1e9 }));
    r = { ...r, distance: 1e5 };
    expect(stepRunWithEvents(r, DT).run.speed).toBe(CONFIG.maxSpeed);
  });
  it('coherence drains faster at a higher tier', () => {
    const base = scene((d) => ({ kind: 'wall', lane: 1, distance: d + 1e9 }), {
      qubit: applyGate(zero(), H),
    });
    const lo = stepRunWithEvents(base, 0.1).run.coherence;
    const hi = stepRunWithEvents({ ...base, distance: 6000 }, 0.1).run.coherence;
    expect(hi).toBeLessThan(lo);
  });
});
