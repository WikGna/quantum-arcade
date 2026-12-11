import { H, X } from '../quantum/gates';
import { applyGate, isBasis, zero, type Qubit } from '../quantum/qubit';
import { abs2 } from '../quantum/complex';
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
}

export const createRun = (): Run => ({
  distance: 0,
  speed: CONFIG.baseSpeed,
  time: 0,
  qubit: zero(),
  hCooldown: 0,
});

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
  switch (action.type) {
    case 'X':
      return { ...run, qubit: applyGate(run.qubit, X) };
    case 'H':
      if (hCooldownRemaining(run) > 0) return run; // ignored while cooling down
      return { ...run, qubit: applyGate(run.qubit, H), hCooldown: CONFIG.hCooldownSeconds };
  }
};

/** Advance simulation by a fixed dt (seconds). */
export const stepRun = (run: Run, dt: number): Run => ({
  ...run,
  time: run.time + dt,
  hCooldown: Math.max(0, run.hCooldown - dt),
  distance: run.distance + run.speed * dt,
});
