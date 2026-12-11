import { createLoop } from './game/loop';
import {
  applyAction,
  canRestart,
  createRun,
  stepRunWithEvents,
  type GameEvent,
  type Run,
} from './game/run';
import { attachInput } from './input/input';
import { createRenderer } from './render/renderer';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());

// The seed is chosen here; game/ never reads the clock.
const newRun = (): Run => createRun(Date.now() >>> 0);

let run = newRun();
let events: GameEvent[] = [];
attachInput(
  canvas,
  (action) => {
    if (action.type === 'restart') {
      if (canRestart(run)) run = newRun();
      return;
    }
    run = applyAction(run, action);
  },
  () => run.status === 'gameOver',
);

const loop = createLoop((dt) => {
  const step = stepRunWithEvents(run, dt);
  run = step.run;
  events.push(...step.events);
});

let last = performance.now();
const frame = (now: number): void => {
  const seconds = (now - last) / 1000;
  last = now;
  loop.advance(seconds);
  renderer.draw(run, seconds, events);
  events = [];
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
