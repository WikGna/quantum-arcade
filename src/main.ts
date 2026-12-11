import { createLoop } from './game/loop';
import { applyAction, createRun, stepRun } from './game/run';
import { attachInput } from './input/input';
import { createRenderer } from './render/renderer';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());

let run = createRun();
attachInput(canvas, (action) => {
  run = applyAction(run, action);
});

const loop = createLoop((dt) => {
  run = stepRun(run, dt);
});

let last = performance.now();
const frame = (now: number): void => {
  const seconds = (now - last) / 1000;
  last = now;
  loop.advance(seconds);
  renderer.draw(run, seconds);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
