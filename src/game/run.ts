import { H, X, Z } from '../quantum/gates';
import { applyGate, isBasis, probabilities, zero, type Qubit } from '../quantum/qubit';
import { abs2 } from '../quantum/complex';
import { measureZ } from '../quantum/measure';
import { createRng } from '../quantum/rng';
import { createSpawner, spawnAhead, type Spawner, type Wall } from './walls';
import type { Action } from './actions';
import { CONFIG } from './config';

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
  /** Upcoming walls, ordered by distance (passed walls are removed). */
  readonly walls: readonly Wall[];
  readonly spawner: Spawner;
  /** Measurement RNG state (mulberry32); see quantum/rng.ts. */
  readonly rngState: number;
  readonly lives: number;
  /** Real seconds of invulnerability left (0 = vulnerable). */
  readonly invulnerable: number;
  /** Real seconds of measurement slow-mo left. */
  readonly slowMo: number;
  readonly status: 'playing' | 'gameOver';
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
  | { readonly type: 'gameOver' };

/** New run. The seed comes from the caller (main.ts), never from Date/Math.random here. */
export const createRun = (seed = 1): Run => ({
  distance: 0,
  speed: CONFIG.baseSpeed,
  time: 0,
  qubit: zero(),
  hCooldown: 0,
  walls: [],
  spawner: createSpawner(seed),
  rngState: (seed ^ 0x9e3779b9) >>> 0,
  lives: CONFIG.lives,
  invulnerable: 0,
  slowMo: 0,
  status: 'playing',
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

export const applyAction = (run: Run, action: Action): Run => {
  if (run.status !== 'playing') return run;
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

export interface StepResult {
  readonly run: Run;
  readonly events: readonly GameEvent[];
}

/** Resolve a wall reaching the ship. Pure; the measurement RNG state lives in the run. */
const hitWall = (run: Run, wall: Wall): StepResult => {
  if (isInvulnerable(run)) return { run, events: [] };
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
  }
  if (hit) {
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
 * Advance by a fixed REAL dt (seconds) and report events.
 * Game time advances by dt * timeScale(run); invulnerability/slow-mo timers use real dt.
 * Does nothing when the run is over except counting `overTime`.
 */
export const stepRunWithEvents = (run: Run, dt: number): StepResult => {
  if (run.status === 'gameOver')
    return { run: { ...run, overTime: run.overTime + dt }, events: [] };
  const gdt = dt * timeScale(run);
  const distance = run.distance + run.speed * gdt;
  const spawned = spawnAhead(run.spawner, distance + CONFIG.wallHorizon, run.speed);
  let r: Run = {
    ...run,
    time: run.time + gdt,
    distance,
    hCooldown: Math.max(0, run.hCooldown - gdt),
    invulnerable: Math.max(0, run.invulnerable - dt),
    slowMo: Math.max(0, run.slowMo - dt),
    walls: spawned.walls.length ? [...run.walls, ...spawned.walls] : run.walls,
    spawner: spawned.spawner,
  };
  const events: GameEvent[] = [];
  while (
    r.status === 'playing' &&
    r.walls.length > 0 &&
    (r.walls[0] as Wall).distance <= distance
  ) {
    const wall = r.walls[0] as Wall;
    r = { ...r, walls: r.walls.slice(1) };
    const res = hitWall(r, wall);
    r = res.run;
    events.push(...res.events);
  }
  return { run: r, events };
};

/** Like `stepRunWithEvents` but drops the events. */
export const stepRun = (run: Run, dt: number): Run => stepRunWithEvents(run, dt).run;
