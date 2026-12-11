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
import { createRenderer } from './render/renderer';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());

// The seed is chosen here; game/ never reads the clock.
const newRun = (): Run => createRun(Date.now() >>> 0);

let run = newRun();
let events: GameEvent[] = [];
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
  () => run.status === 'gameOver',
);

const loop = createLoop((dt) => {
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
  renderer.draw(run, seconds, events, { best, newBest });
  events = [];
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
