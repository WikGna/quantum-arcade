import { H, X, Z } from '../quantum/gates';
import { applyGate, isBasis, probabilities, zero, type Qubit } from '../quantum/qubit';
import { abs2 } from '../quantum/complex';
import { measureX, measureZ } from '../quantum/measure';
import { createRng } from '../quantum/rng';
import {
  createSpawner,
  spawnAhead,
  type LifePickup,
  type PhaseField,
  type Detector,
  type RoadObject,
  type Spawner,
  type Wall,
} from './road';
import { drainRateAt, speedAt } from './difficulty';
import type { Action } from './actions';
import { CONFIG } from './config';
import { stepCoherence } from './coherence';
import {
  addBanked,
  bankPerfect,
  multiplierOf,
  burnPool,
  createScore,
  earnDistance,
  type Score,
} from './score';

export type Lane = 0 | 1;

export interface Run {
  /** Metres travelled. */
  readonly distance: number;
  /** Metres per second. */
  readonly speed: number;
  /** Seconds of simulated time. */
  readonly time: number;
  readonly qubit: Qubit;
  /** Seconds of run time until H may be used again (0 = ready). */
  readonly hCooldown: number;
  /** Upcoming road objects, ordered by distance (passed objects are removed). */
  readonly objects: readonly RoadObject[];
  readonly spawner: Spawner;
  /** Measurement RNG state (mulberry32); see quantum/rng.ts. */
  readonly rngState: number;
  readonly lives: number;
  /** Real seconds of invulnerability left (0 = vulnerable). */
  readonly invulnerable: number;
  /** Real seconds of measurement slow-mo left. */
  readonly slowMo: number;
  /** Banked / pooled points and the superposition timer; see game/score.ts. */
  readonly score: Score;
  /** Coherence in game seconds, 0..CONFIG.coherenceMax; see game/coherence.ts. */
  readonly coherence: number;
  readonly status: 'playing' | 'gameOver';
  /** 'tutorial': walls never cost a life and coherence does not drain; see game/tutorial.ts. */
  readonly mode: 'normal' | 'tutorial';
  /** Real seconds since game over (0 while playing). */
  readonly overTime: number;
}

/** Events emitted by `stepRunWithEvents`; render/audio react to them. */
export type GameEvent =
  /** `p` = probability of the outcome that occurred. */
  | {
      readonly type: 'measured';
      readonly p: number;
      readonly outcome: 0 | 1;
      readonly survived: boolean;
    }
  | { readonly type: 'hit' }
  /** Auto-measurement because coherence ran out (no life lost by itself). */
  | { readonly type: 'decohered'; readonly outcome: 0 | 1 }
  /** Gate exit from superposition to a basis state: `banked` = pool + bonus added to banked. */
  | { readonly type: 'perfectInterference'; readonly bonus: number; readonly banked: number }
  /** A measurement burnt a non-empty pool. Emitted after `measured` / `decohered`. */
  | { readonly type: 'poolLost'; readonly amount: number }
  /** The ship passed a phase field: the amplitude of `lane` was multiplied by -1. */
  | { readonly type: 'phaseFlipped'; readonly lane: Lane }
  /** The ship passed a detector (X measurement, no pool burn); `bonus` is 0 on a miss. */
  | {
      readonly type: 'detected';
      readonly expected: '+' | '-';
      readonly outcome: '+' | '-';
      readonly success: boolean;
      readonly bonus: number;
    }
  | { readonly type: 'lifeGained'; readonly lives: number }
  | { readonly type: 'gameOver' };

/** New run. The seed comes from the caller (main.ts), never from Date/Math.random here. */
export const createRun = (seed = 1, mode: 'normal' | 'tutorial' = 'normal'): Run => ({
  distance: 0,
  speed: CONFIG.baseSpeed,
  time: 0,
  qubit: zero(),
  hCooldown: 0,
  objects: [],
  spawner: createSpawner(seed),
  rngState: (seed ^ 0x9e3779b9) >>> 0,
  lives: CONFIG.lives,
  invulnerable: 0,
  slowMo: 0,
  score: createScore(),
  coherence: CONFIG.coherenceMax,
  status: 'playing',
  mode,
  overTime: 0,
});

/** Game-time multiplier applied to real step dt (slow-mo during a measurement). */
export const timeScale = (run: Run): number => (run.slowMo > 0 ? CONFIG.slowMoScale : 1);

export const isInvulnerable = (run: Run): boolean => run.invulnerable > 0;

/** Game over screen accepts a restart only after a short delay. */
export const canRestart = (run: Run): boolean =>
  run.status === 'gameOver' && run.overTime >= CONFIG.restartDelaySeconds;

/**
 * Dominant lane: |0> is left (0), |1> is right (1). Only a logical summary
 * (e.g. for tests); the ship is NOT in one lane while in superposition.
 * Rendering draws a ghost on each lane with alpha proportional to its probability.
 */
export const laneOf = (run: Run): Lane => (abs2(run.qubit.beta) > abs2(run.qubit.alpha) ? 1 : 0);

/** True when both lanes have non-negligible probability. */
export const inSuperposition = (run: Run): boolean => !isBasis(run.qubit);

/** Seconds until H is usable again; 0 when ready (absorbs float residue). */
export const hCooldownRemaining = (run: Run): number => (run.hCooldown > 1e-9 ? run.hCooldown : 0);

const applyGateAction = (run: Run, action: Action): Run => {
  switch (action.type) {
    case 'X':
      return { ...run, qubit: applyGate(run.qubit, X) };
    case 'H':
      if (hCooldownRemaining(run) > 0) return run; // ignored while cooling down
      return { ...run, qubit: applyGate(run.qubit, H), hCooldown: CONFIG.hCooldownSeconds };
    case 'Z':
      return { ...run, qubit: applyGate(run.qubit, Z) };
    case 'restart':
      return run;
  }
};

/**
 * Apply a player action and report events. Leaving superposition for a basis state
 * through a gate is "perfect interference": bonus, pool banked, multiplier reset.
 */
export const applyActionWithEvents = (run: Run, action: Action): StepResult => {
  if (run.status !== 'playing') return { run, events: [] };
  const next = applyGateAction(run, action);
  if (next === run || !inSuperposition(run) || inSuperposition(next)) {
    return { run: next, events: [] };
  }
  const b = bankPerfect(next.score);
  return {
    run: { ...next, score: b.score },
    events: [{ type: 'perfectInterference', bonus: b.bonus, banked: b.banked }],
  };
};

/** Like `applyActionWithEvents` but drops the events. */
export const applyAction = (run: Run, action: Action): Run =>
  applyActionWithEvents(run, action).run;

export interface StepResult {
  readonly run: Run;
  readonly events: readonly GameEvent[];
}

/** Burn the pool after a measurement; pushes `poolLost` when something was lost. */
const burn = (run: Run, events: GameEvent[]): Run => {
  const { score, lost } = burnPool(run.score);
  if (lost > 0) events.push({ type: 'poolLost', amount: lost });
  return { ...run, score };
};

const passPhase = (run: Run, f: PhaseField): StepResult => {
  const neg = (c: { re: number; im: number }): { re: number; im: number } => ({
    re: -c.re,
    im: -c.im,
  });
  const q = run.qubit;
  const qubit =
    f.lane === 0 ? { alpha: neg(q.alpha), beta: q.beta } : { alpha: q.alpha, beta: neg(q.beta) };
  return { run: { ...run, qubit }, events: [{ type: 'phaseFlipped', lane: f.lane }] };
};

/** X-basis measurement: a reward mechanic, so no pool burn and no multiplier reset. */
const passDetector = (run: Run, det: Detector): StepResult => {
  const rng = createRng(run.rngState);
  const m = measureX(run.qubit, rng);
  const success = m.outcome === det.expected;
  const bonus = success ? CONFIG.detectorBonus * multiplierOf(run.score) : 0;
  return {
    run: {
      ...run,
      qubit: m.qubit,
      rngState: rng.state,
      score: success ? addBanked(run.score, bonus) : run.score,
    },
    events: [{ type: 'detected', expected: det.expected, outcome: m.outcome, success, bonus }],
  };
};

/** Collected only in a basis state in the pickup's lane; superposition misses it. */
const passLife = (run: Run, p: LifePickup): StepResult => {
  const [p0, p1] = probabilities(run.qubit);
  if (!isBasis(run.qubit) || (p1 > p0 ? 1 : 0) !== p.lane || run.lives >= CONFIG.lives) {
    return { run, events: [] };
  }
  const lives = run.lives + 1;
  return { run: { ...run, lives }, events: [{ type: 'lifeGained', lives }] };
};

const passObject = (run: Run, o: RoadObject): StepResult => {
  switch (o.kind) {
    case 'wall':
      return hitWall(run, o);
    case 'phase':
      return passPhase(run, o);
    case 'detector':
      return passDetector(run, o);
    case 'life':
      return passLife(run, o);
  }
};

/** Resolve a wall reaching the ship. Pure; the measurement RNG state lives in the run. */
const hitWall = (run: Run, wall: Wall): StepResult => {
  const [p0, p1] = probabilities(run.qubit);
  const events: GameEvent[] = [];
  let r = run;
  let hit: boolean;
  if (isBasis(run.qubit)) {
    hit = (p1 > p0 ? 1 : 0) === wall.lane;
  } else {
    const rng = createRng(run.rngState);
    const m = measureZ(run.qubit, rng);
    hit = m.outcome === wall.lane;
    events.push({
      type: 'measured',
      p: m.outcome === 0 ? p0 : p1,
      outcome: m.outcome,
      survived: !hit,
    });
    r = { ...r, qubit: m.qubit, rngState: rng.state, slowMo: CONFIG.slowMoSeconds };
    r = burn(r, events);
  }
  // A wall always measures; invulnerability only protects the lives.
  if (hit && run.mode === 'normal' && !isInvulnerable(run)) {
    const lives = r.lives - 1;
    events.push({ type: 'hit' });
    r = { ...r, lives, invulnerable: CONFIG.invulnerableSeconds };
    if (lives <= 0) {
      events.push({ type: 'gameOver' });
      r = { ...r, status: 'gameOver', overTime: 0 };
    }
  }
  return { run: r, events };
};

/**
 * Order: score/coherence update, decoherence, then road objects.
 * Advance by a fixed REAL dt (seconds) and report events.
 * Game time advances by dt * timeScale(run); invulnerability/slow-mo timers use real dt.
 * Does nothing when the run is over except counting `overTime`.
 */
export const stepRunWithEvents = (run: Run, dt: number): StepResult => {
  if (run.status === 'gameOver')
    return { run: { ...run, overTime: run.overTime + dt }, events: [] };
  const gdt = dt * timeScale(run);
  const distance = run.distance + run.speed * gdt;
  const spawned = spawnAhead(run.spawner, distance + CONFIG.wallHorizon, run.speed, run.lives);
  let r: Run = {
    ...run,
    time: run.time + gdt,
    distance,
    hCooldown: Math.max(0, run.hCooldown - gdt),
    invulnerable: Math.max(0, run.invulnerable - dt),
    slowMo: Math.max(0, run.slowMo - dt),
    speed: speedAt(distance),
    objects: spawned.objects.length ? [...run.objects, ...spawned.objects] : run.objects,
    spawner: spawned.spawner,
  };
  const events: GameEvent[] = [];
  // Score and coherence use the superposition state at the start of the step.
  const inSuper = inSuperposition(run);
  r = {
    ...r,
    score: earnDistance(run.score, distance - run.distance, gdt, inSuper),
    coherence:
      run.mode === 'tutorial'
        ? run.coherence
        : stepCoherence(run.coherence, inSuper, gdt, drainRateAt(run.distance)),
  };
  // Decoherence first, so a wall reached in the same step sees the collapsed state.
  if (inSuper && r.coherence <= 0) {
    const rng = createRng(r.rngState);
    const m = measureZ(r.qubit, rng);
    events.push({ type: 'decohered', outcome: m.outcome });
    r = { ...r, qubit: m.qubit, rngState: rng.state };
    r = burn(r, events);
  }
  while (
    r.status === 'playing' &&
    r.objects.length > 0 &&
    (r.objects[0] as RoadObject).distance <= distance
  ) {
    const obj = r.objects[0] as RoadObject;
    r = { ...r, objects: r.objects.slice(1) };
    const res = passObject(r, obj);
    r = res.run;
    events.push(...res.events);
  }
  return { run: r, events };
};

/** Like `stepRunWithEvents` but drops the events. */
export const stepRun = (run: Run, dt: number): Run => stepRunWithEvents(run, dt).run;
