import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { inSuperposition, laneOf, type GameEvent } from './run';
import {
  TUTORIAL_DONE_SECONDS,
  createTutorial,
  isTutorialFinished,
  stepTutorial,
  tutorialHintKey,
  tutorialAction,
  type Tutorial,
} from './tutorial';
import { en } from '../i18n/en';
import type { Action } from './actions';

const DT = 1 / CONFIG.stepHz;
const X: Action = { type: 'X' };
const H: Action = { type: 'H' };
const Z: Action = { type: 'Z' };

const act = (t: Tutorial, a: Action, log: GameEvent[] = []): Tutorial => {
  const r = tutorialAction(t, a);
  log.push(...r.events);
  return r.tutorial;
};
const run = (t: Tutorial, seconds: number, log: GameEvent[] = []): Tutorial => {
  let cur = t;
  for (let i = 0; i < seconds / DT; i++) {
    const r = stepTutorial(cur, DT);
    log.push(...r.events);
    cur = r.tutorial;
  }
  return cur;
};

describe('tutorial', () => {
  it('starts at the lane step with a wall on the ship lane', () => {
    const t = createTutorial();
    expect(t.step).toBe('lane');
    expect(t.run.mode).toBe('tutorial');
    expect(t.run.objects[0]).toMatchObject({ kind: 'wall', lane: laneOf(t.run) });
  });

  it('holds before the wall until the ship has switched lanes', () => {
    let t = run(createTutorial(), 10);
    expect(t.step).toBe('lane');
    const wall = t.run.objects[0];
    expect(wall).toBeDefined();
    expect(t.run.distance).toBeLessThan((wall?.distance ?? 0) - 1);
    t = act(t, X);
    t = run(t, 3);
    expect(t.step).toBe('hadamard');
    expect(laneOf(t.run)).toBe(1);
  });

  it('ignores wrong actions in a step', () => {
    let t = createTutorial();
    t = act(act(t, H), Z);
    expect(t.step).toBe('lane');
    expect(inSuperposition(t.run)).toBe(false);
    t = act(t, X);
    t = run(t, 3);
    expect(t.step).toBe('hadamard');
    t = act(act(t, X), Z);
    expect(t.step).toBe('hadamard');
    expect(inSuperposition(t.run)).toBe(false);
  });

  it('walks through all steps and never loses a life', () => {
    const log: GameEvent[] = [];
    let t = createTutorial(7);
    t = run(act(t, X, log), 3, log); // lane
    expect(t.step).toBe('hadamard');
    t = act(t, H, log); // hadamard
    expect(t.step).toBe('measure');
    expect(inSuperposition(t.run)).toBe(true);
    t = run(t, 10, log); // wall in superposition: measured
    expect(log.some((e) => e.type === 'measured')).toBe(true);
    expect(t.step).toBe('interference');
    t = run(t, CONFIG.hCooldownSeconds + 0.1, log);
    t = act(t, H, log);
    expect(t.step).toBe('interference'); // not yet back
    t = run(t, CONFIG.hCooldownSeconds + 0.1, log);
    t = act(t, H, log);
    expect(log.some((e) => e.type === 'perfectInterference')).toBe(true);
    expect(t.step).toBe('hzh');
    expect(laneOf(t.run)).toBe(0);
    // X is ignored; H, Z, H switches lane for sure.
    t = act(t, X, log);
    expect(laneOf(t.run)).toBe(0);
    t = act(t, H, log);
    t = act(t, Z, log);
    t = run(t, CONFIG.hCooldownSeconds + 0.1, log);
    t = act(t, H, log);
    expect(laneOf(t.run)).toBe(1);
    const before = log.filter((e) => e.type === 'measured').length;
    t = run(t, 2.6, log);
    expect(log.filter((e) => e.type === 'measured').length).toBe(before);
    expect(t.step).toBe('done');
    expect(log.some((e) => e.type === 'hit' || e.type === 'gameOver')).toBe(false);
    expect(t.run.lives).toBe(CONFIG.lives);
    t = run(t, TUTORIAL_DONE_SECONDS + 0.1, log);
    expect(isTutorialFinished(t)).toBe(true);
  });

  it('measure step waits for superposition before the wall arrives', () => {
    let t = run(act(createTutorial(), X), 3);
    t = act(t, H);
    t = act(t, H); // ignored cooldown; stays in superposition
    t = run(t, 0.6);
    t = act(t, H); // leaves superposition (HH)
    expect(inSuperposition(t.run)).toBe(false);
    t = run(t, 10);
    expect(t.step).toBe('measure');
    t = run(act(t, H), 10);
    expect(t.step).toBe('interference');
  });

  it('keeps coherence frozen in the tutorial', () => {
    let t = run(act(createTutorial(), X), 3);
    t = act(t, H);
    const c = t.run.coherence;
    t = run(t, 2);
    expect(t.run.coherence).toBe(c);
  });
});

describe('tutorial hint selection', () => {
  it('only instructs before H and confirms superposition after it', () => {
    let t = run(act(createTutorial(), X), 10);
    expect(t.step).toBe('hadamard');
    expect(tutorialHintKey(t)).toBe('hadamard');
    t = act(t, H);
    expect(inSuperposition(t.run)).toBe(true);
    expect(tutorialHintKey(t)).toBe('measure');
  });

  it('falls back to the instruction when superposition is lost in the measure step', () => {
    let t = act(run(act(createTutorial(), X), 10), H);
    t = act(run(t, 1), H);
    expect(t.step).toBe('measure');
    expect(inSuperposition(t.run)).toBe(false);
    expect(tutorialHintKey(t)).toBe('hadamard');
  });

  it('hadamard hint does not claim both lanes', () => {
    expect(en.tutorial.hadamard).not.toMatch(/both lanes/);
    expect(en.tutorial.measure).toMatch(/both lanes/);
  });
});
