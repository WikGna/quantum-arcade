import type { Action } from './actions';
import {
  applyActionWithEvents,
  createRun,
  inSuperposition,
  laneOf,
  stepRunWithEvents,
  type GameEvent,
  type Run,
} from './run';
import type { RoadObject } from './road';
import { zero, isBasis } from '../quantum/qubit';

/**
 * Scripted tutorial: a state machine of steps on top of a normal Run (mode 'tutorial':
 * no life loss, frozen coherence). The road never runs out: the driver places each wall
 * a fixed distance ahead and, while the player is not yet in the required state, FREEZES
 * forward motion (speed 0, time and H cooldown still tick) HOLD_MARGIN metres before the
 * wall. So the wall is passed only when the step's precondition holds.
 * Wrong actions (not allowed in the step) are ignored, so the step never advances by accident.
 */
export type TutorialStepId = 'lane' | 'hadamard' | 'measure' | 'interference' | 'hzh' | 'done';

export interface Tutorial {
  readonly run: Run;
  readonly step: TutorialStepId;
  /** Real seconds spent in 'done'. */
  readonly doneTime: number;
}

const WALL_AHEAD = 25;
const HOLD_MARGIN = 3;
/** Seconds the "complete" message is shown before the tutorial ends. */
export const TUTORIAL_DONE_SECONDS = 2.5;

const ORDER: readonly TutorialStepId[] = [
  'lane',
  'hadamard',
  'measure',
  'interference',
  'hzh',
  'done',
];

/** Actions that do something in each step; everything else is ignored. */
const ALLOWED: Record<TutorialStepId, readonly Action['type'][]> = {
  lane: ['X'],
  hadamard: ['H'],
  measure: ['H', 'Z', 'X'],
  interference: ['H'],
  hzh: ['H', 'Z'],
  done: [],
};

/** Wall lane per step, or null when the step has no wall. */
const WALL_LANE: Record<TutorialStepId, 0 | 1 | null> = {
  lane: 0,
  hadamard: null,
  measure: 0,
  interference: null,
  hzh: 0,
  done: null,
};

/** Precondition for passing the step's wall. */
const ready = (step: TutorialStepId, run: Run): boolean => {
  switch (step) {
    case 'lane':
    case 'hzh':
      return isBasis(run.qubit) && laneOf(run) === 1; // out of the wall's lane
    case 'measure':
      return inSuperposition(run);
    default:
      return true;
  }
};

const withWall = (run: Run, step: TutorialStepId): Run => {
  const lane = WALL_LANE[step];
  if (lane === null) return { ...run, objects: [] };
  const wall: RoadObject = { kind: 'wall', lane, distance: run.distance + WALL_AHEAD };
  return { ...run, objects: [wall] };
};

/** Enter a step: place its objects (and reset the qubit where the step needs it). */
const enter = (run: Run, step: TutorialStepId): Run => {
  const base = step === 'hzh' ? { ...run, qubit: zero(), hCooldown: 0 } : run;
  return withWall(base, step);
};

export const createTutorial = (seed = 1): Tutorial => {
  const run0 = createRun(seed, 'tutorial');
  const run = { ...run0, spawner: { ...run0.spawner, nextDistance: Infinity } };
  return { run: enter(run, 'lane'), step: 'lane', doneTime: 0 };
};

export const isTutorialFinished = (t: Tutorial): boolean =>
  t.step === 'done' && t.doneTime >= TUTORIAL_DONE_SECONDS;

const next = (step: TutorialStepId): TutorialStepId => ORDER[ORDER.indexOf(step) + 1] ?? 'done';

const advance = (t: Tutorial, run: Run): Tutorial => {
  const step = next(t.step);
  return { ...t, step, run: enter(run, step) };
};

/** Apply a player action; advances the step on its completion condition. */
export const tutorialAction = (
  t: Tutorial,
  action: Action,
): { readonly tutorial: Tutorial; readonly events: readonly GameEvent[] } => {
  if (!ALLOWED[t.step].includes(action.type)) return { tutorial: t, events: [] };
  const res = applyActionWithEvents(t.run, action);
  let tutorial: Tutorial = { ...t, run: res.run };
  const done =
    (t.step === 'hadamard' && inSuperposition(res.run)) ||
    (t.step === 'interference' && res.events.some((e) => e.type === 'perfectInterference'));
  if (done) tutorial = advance(tutorial, res.run);
  return { tutorial, events: res.events };
};

/** Advance by real dt; freezes before an unready wall, advances the step once a wall is passed. */
export const stepTutorial = (
  t: Tutorial,
  dt: number,
): { readonly tutorial: Tutorial; readonly events: readonly GameEvent[] } => {
  if (t.step === 'done') {
    const run = stepRunWithEvents(t.run, dt).run;
    return { tutorial: { ...t, run, doneTime: t.doneTime + dt }, events: [] };
  }
  const wall = t.run.objects[0];
  const hold =
    wall !== undefined &&
    !ready(t.step, t.run) &&
    t.run.distance + t.run.speed * dt * 1.0 >= wall.distance - HOLD_MARGIN;
  const stepped = stepRunWithEvents(hold ? { ...t.run, speed: 0 } : t.run, dt);
  let tutorial: Tutorial = { ...t, run: stepped.run };
  const passed = wall !== undefined && stepped.run.objects.length === 0;
  const measured = stepped.events.some((e) => e.type === 'measured');
  if ((t.step === 'measure' && measured) || ((t.step === 'lane' || t.step === 'hzh') && passed)) {
    tutorial = advance(tutorial, stepped.run);
  }
  return { tutorial, events: stepped.events };
};

/**
 * Which hint string to show: the instruction ('hadamard') until the ship is actually in
 * superposition, then the confirmation + measurement hint ('measure'). Never announces an
 * effect before it has happened.
 */
export const tutorialHintKey = (
  t: Tutorial,
): 'lane' | 'hadamard' | 'measure' | 'interference' | 'hzh' | 'complete' => {
  if (t.step === 'done') return 'complete';
  if (t.step === 'measure') return inSuperposition(t.run) ? 'measure' : 'hadamard';
  return t.step;
};
