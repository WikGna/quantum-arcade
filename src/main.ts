import { createLoop } from './game/loop';
import {
  applyActionWithEvents,
  canRestart,
  createRun,
  stepRunWithEvents,
  type GameEvent,
  type Run,
} from './game/run';
import { totalScore } from './game/score';
import { attachInput } from './input/input';
import { loadHighScore, saveHighScore } from './storage/highscore';
import { createRenderer, GAME_OVER_TUTORIAL_Y } from './render/renderer';
import { loadTutorialDone, saveTutorialDone } from './storage/tutorial';
import {
  createTutorial,
  isTutorialFinished,
  stepTutorial,
  tutorialAction,
  type Tutorial,
} from './game/tutorial';
import { en } from './i18n/en';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());

// The seed is chosen here; game/ never reads the clock.
const newRun = (): Run => createRun(Date.now() >>> 0);

let events: GameEvent[] = [];
let run = newRun();
// Non-null while the tutorial is running; `run` is parked until it ends.
let tutorial: Tutorial | null = null;

/** Entry point for the tutorial (S8's title menu calls this too). */
const startTutorial = (): void => {
  tutorial = createTutorial(Date.now() >>> 0);
  events = [];
};
const endTutorial = (): void => {
  tutorial = null;
  saveTutorialDone();
  run = newRun();
  newBest = false;
};
let best = loadHighScore();
let newBest = false;
const recordBest = (): void => {
  const final = Math.floor(totalScore(run.score));
  if (final > best) {
    best = final;
    newBest = true;
    saveHighScore(best);
  }
};
attachInput(
  canvas,
  (action) => {
    if (tutorial) {
      if (action.type === 'restart') return;
      const res = tutorialAction(tutorial, action);
      tutorial = res.tutorial;
      events.push(...res.events);
      return;
    }
    if (action.type === 'restart') {
      if (canRestart(run)) {
        run = newRun();
        newBest = false;
      }
      return;
    }
    const res = applyActionWithEvents(run, action);
    run = res.run;
    events.push(...res.events);
  },
  () => !tutorial && run.status === 'gameOver',
);

// Game over: T key or a tap on the Tutorial line starts the tutorial.
window.addEventListener('keydown', (e) => {
  if ((e.key === 't' || e.key === 'T') && !tutorial && run.status === 'gameOver') startTutorial();
});
window.addEventListener(
  'pointerdown',
  (e) => {
    if (tutorial || run.status !== 'gameOver') return;
    if (Math.abs(e.clientY / window.innerHeight - GAME_OVER_TUTORIAL_Y) < 0.04) {
      e.stopPropagation(); // do not also restart
      startTutorial();
    }
  },
  true,
);

if (!loadTutorialDone()) startTutorial();

const loop = createLoop((dt) => {
  if (tutorial) {
    const res = stepTutorial(tutorial, dt);
    tutorial = res.tutorial;
    events.push(...res.events);
    if (isTutorialFinished(tutorial)) endTutorial();
    return;
  }
  const step = stepRunWithEvents(run, dt);
  run = step.run;
  events.push(...step.events);
  if (step.events.some((e) => e.type === 'gameOver')) recordBest();
});

let last = performance.now();
const frame = (now: number): void => {
  const seconds = (now - last) / 1000;
  last = now;
  loop.advance(seconds);
  const hint = tutorial
    ? en.tutorial[tutorial.step === 'done' ? 'complete' : tutorial.step]
    : undefined;
  renderer.draw(tutorial ? tutorial.run : run, seconds, events, { best, newBest }, hint);
  events = [];
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
