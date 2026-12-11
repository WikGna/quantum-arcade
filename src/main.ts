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
import { attachInput, type InputMode } from './input/input';
import { loadHighScore, saveHighScore } from './storage/highscore';
import { createRenderer, type UiState } from './render/renderer';
import { loadTutorialDone, saveTutorialDone } from './storage/tutorial';
import { loadSettings, saveSettings, type Settings } from './storage/settings';
import {
  createTutorial,
  isTutorialFinished,
  stepTutorial,
  tutorialAction,
  type Tutorial,
} from './game/tutorial';
import { en } from './i18n/en';
import { initialState, isGameplay, reduce, type AppEvent, type AppState } from './app/screens';
import { defaultFocus, hitTest, inRect, menuFor, moveFocus, type MenuId } from './app/menu';
import { createAudio } from './audio/engine';
import { sfxForAction, sfxForEvents } from './audio/sfx';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());
window.visualViewport?.addEventListener('resize', () => renderer.resize());

const prefersReducedMotion =
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
let settings: Settings = loadSettings(prefersReducedMotion);
const audio = createAudio(() => settings.sound);

// The seed is chosen here; game/ never reads the clock.
const newRun = (): Run => createRun(Date.now() >>> 0);

let events: GameEvent[] = [];
let run = newRun();
// Non-null while the tutorial runs; `run` is parked until it ends.
let tutorial: Tutorial | null = null;
let best = loadHighScore();
let newBest = false;
let focus = defaultFocus();

const recordBest = (): void => {
  const final = Math.floor(totalScore(run.score));
  if (final > best) {
    best = final;
    newBest = true;
    saveHighScore(best);
  }
};

let app: AppState;
const send = (ev: AppEvent): void => {
  const t = reduce(app, ev);
  const changed = t.state.screen !== app.screen;
  app = t.state;
  if (t.effect === 'newRun' || t.effect === 'idle') {
    run = newRun();
    tutorial = null;
    newBest = false;
    events = [];
  } else if (t.effect === 'newTutorial') {
    tutorial = createTutorial(Date.now() >>> 0);
    events = [];
  }
  if (changed) focus = defaultFocus();
};
{
  const t = initialState(loadTutorialDone());
  app = t.state;
  if (t.effect === 'newTutorial') tutorial = createTutorial(Date.now() >>> 0);
}

const currentMenu = () => menuFor(app.screen, settings);

const activate = (id: MenuId): void => {
  audio.play('click');
  switch (id) {
    case 'play':
      return send('play');
    case 'tutorial':
      return send('tutorial');
    case 'settings':
      return send('settings');
    case 'resume':
      return send('resume');
    case 'restart':
      return send('restart');
    case 'title':
      return send('title');
    case 'back':
      return send('back');
    case 'retry':
      if (canRestart(run)) send('restart');
      return;
    case 'toggleSound':
      settings = { ...settings, sound: !settings.sound };
      saveSettings(settings);
      return;
    case 'toggleReduceMotion':
      settings = { ...settings, reduceMotion: !settings.reduceMotion };
      saveSettings(settings);
      return;
  }
};

const dispatchAction = (action: Parameters<typeof applyActionWithEvents>[1]): void => {
  if (tutorial) {
    const before = tutorial.run;
    const res = tutorialAction(tutorial, action);
    tutorial = res.tutorial;
    events.push(...res.events);
    const id = res.tutorial.run !== before ? sfxForAction(action) : null;
    if (id) audio.play(id);
    return;
  }
  const res = applyActionWithEvents(run, action);
  const id = res.run !== run ? sfxForAction(action) : null;
  run = res.run;
  events.push(...res.events);
  if (id) audio.play(id);
};

attachInput(canvas, {
  mode: (): InputMode =>
    isGameplay(app.screen) ? 'game' : currentMenu().length > 0 ? 'menu' : 'none',
  action: dispatchAction,
  pause: () => send('pause'),
  isPauseHit: (x, y) => inRect(renderer.pauseRect(), x, y),
  menuNav: (d) => {
    focus = moveFocus(focus, d, currentMenu().length);
  },
  menuConfirm: () => {
    const it = currentMenu()[focus];
    if (it) activate(it.id);
  },
  menuPrimary: () => {
    const menu = currentMenu();
    const it = app.screen === 'settings' ? menu[focus] : menu[0];
    if (it) activate(it.id);
  },
  menuBack: () => send('back'),
  menuPoint: (x, y) => {
    const menu = currentMenu();
    const i = hitTest(renderer.menuRects(app.screen, menu.length), x, y);
    const it = menu[i];
    if (it) {
      focus = i;
      activate(it.id);
    } else if (app.screen === 'gameOver') {
      activate('retry'); // tap anywhere else = retry
    }
  },
  gesture: () => audio.unlock(),
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) send('hidden');
});

const loop = createLoop((dt) => {
  if (tutorial) {
    const res = stepTutorial(tutorial, dt);
    tutorial = res.tutorial;
    events.push(...res.events);
    if (isTutorialFinished(tutorial)) {
      saveTutorialDone();
      send('tutorialFinished');
    }
    return;
  }
  const step = stepRunWithEvents(run, dt);
  run = step.run;
  events.push(...step.events);
  if (step.events.some((e) => e.type === 'gameOver')) {
    recordBest();
    send('gameOver');
  }
});

let last = performance.now();
const frame = (now: number): void => {
  const seconds = (now - last) / 1000;
  last = now;
  // The game over screen keeps stepping so `overTime` (retry delay) advances.
  if (isGameplay(app.screen) || app.screen === 'gameOver') loop.advance(seconds);
  for (const id of sfxForEvents(events)) audio.play(id);
  const ui: UiState = {
    screen: app.screen,
    menu: currentMenu(),
    focus,
    best: { best, newBest },
    reduceMotion: settings.reduceMotion,
    hint: tutorial ? en.tutorial[tutorial.step === 'done' ? 'complete' : tutorial.step] : undefined,
  };
  renderer.draw(tutorial ? tutorial.run : run, seconds, events, ui);
  events = [];
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
