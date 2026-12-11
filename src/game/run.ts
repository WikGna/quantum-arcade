import { X } from '../quantum/gates';
import { applyGate, zero, type Qubit } from '../quantum/qubit';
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
}

export const createRun = (): Run => ({
  distance: 0,
  speed: CONFIG.baseSpeed,
  time: 0,
  qubit: zero(),
});

/** Lane the ship is in: |0> is left (0), |1> is right (1). */
export const laneOf = (run: Run): Lane => (abs2(run.qubit.beta) > abs2(run.qubit.alpha) ? 1 : 0);

export const applyAction = (run: Run, action: Action): Run => {
  switch (action.type) {
    case 'X':
      return { ...run, qubit: applyGate(run.qubit, X) };
  }
};

/** Advance simulation by a fixed dt (seconds). */
export const stepRun = (run: Run, dt: number): Run => ({
  ...run,
  time: run.time + dt,
  distance: run.distance + run.speed * dt,
});
