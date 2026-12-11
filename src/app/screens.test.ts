import { describe, expect, it } from 'vitest';
import { initialState, reduce, type AppEvent, type AppState } from './screens';

const at = (screen: AppState['screen'], resumeTo: AppState['resumeTo'] = 'playing'): AppState => ({
  screen,
  resumeTo,
});

describe('screen state machine', () => {
  it('first launch starts the tutorial, later launches show the title', () => {
    expect(initialState(false)).toMatchObject({
      state: { screen: 'tutorial' },
      effect: 'newTutorial',
    });
    expect(initialState(true)).toMatchObject({ state: { screen: 'title' } });
  });
  it('title -> play / tutorial / settings', () => {
    expect(reduce(at('title'), 'play')).toMatchObject({
      state: { screen: 'playing' },
      effect: 'newRun',
    });
    expect(reduce(at('title'), 'tutorial')).toMatchObject({
      state: { screen: 'tutorial' },
      effect: 'newTutorial',
    });
    expect(reduce(at('title'), 'settings').state.screen).toBe('settings');
    expect(reduce(at('settings'), 'back').state.screen).toBe('title');
  });
  it('pause and resume keep the mode', () => {
    const p = reduce(at('playing'), 'pause').state;
    expect(p.screen).toBe('paused');
    expect(reduce(p, 'resume').state.screen).toBe('playing');
    const t = reduce(at('tutorial', 'tutorial'), 'pause').state;
    expect(reduce(t, 'back').state.screen).toBe('tutorial');
    expect(reduce(t, 'restart')).toMatchObject({
      state: { screen: 'tutorial' },
      effect: 'newTutorial',
    });
  });
  it('restart from pause starts a new run; title from pause goes home', () => {
    const p = at('paused', 'playing');
    expect(reduce(p, 'restart')).toMatchObject({ state: { screen: 'playing' }, effect: 'newRun' });
    expect(reduce(p, 'title')).toMatchObject({ state: { screen: 'title' }, effect: 'idle' });
  });
  it('page hidden pauses gameplay only', () => {
    expect(reduce(at('playing'), 'hidden').state.screen).toBe('paused');
    expect(reduce(at('tutorial', 'tutorial'), 'hidden').state.resumeTo).toBe('tutorial');
    expect(reduce(at('title'), 'hidden').state.screen).toBe('title');
    expect(reduce(at('gameOver'), 'hidden').state.screen).toBe('gameOver');
  });
  it('game over -> retry / title / tutorial', () => {
    const g = reduce(at('playing'), 'gameOver').state;
    expect(g.screen).toBe('gameOver');
    expect(reduce(g, 'restart')).toMatchObject({ state: { screen: 'playing' }, effect: 'newRun' });
    expect(reduce(g, 'title').state.screen).toBe('title');
    expect(reduce(g, 'tutorial').state.screen).toBe('tutorial');
  });
  it('tutorial finishing starts a normal run', () => {
    expect(reduce(at('tutorial', 'tutorial'), 'tutorialFinished')).toMatchObject({
      state: { screen: 'playing' },
      effect: 'newRun',
    });
  });
  it('ignores events that make no sense on a screen', () => {
    const cases: [AppState['screen'], AppEvent][] = [
      ['playing', 'play'],
      ['playing', 'settings'],
      ['title', 'resume'],
      ['title', 'gameOver'],
      ['gameOver', 'pause'],
      ['paused', 'gameOver'],
      ['playing', 'tutorialFinished'],
    ];
    for (const [screen, ev] of cases) {
      const t = reduce(at(screen), ev);
      expect(t.state.screen, `${screen}+${ev}`).toBe(screen);
      expect(t.effect).toBeNull();
    }
  });
});
