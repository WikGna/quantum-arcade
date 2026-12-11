/** Screen state machine (pure; main.ts performs the side effects named by `effect`). */
export type Screen = 'title' | 'playing' | 'tutorial' | 'paused' | 'gameOver' | 'settings';

export interface AppState {
  readonly screen: Screen;
  /** Where Resume goes while paused. */
  readonly resumeTo: 'playing' | 'tutorial';
}

export type AppEvent =
  | 'play'
  | 'tutorial'
  | 'settings'
  | 'pause'
  | 'resume'
  | 'restart'
  | 'title'
  /** The run ended (engine emitted gameOver). */
  | 'gameOver'
  | 'tutorialFinished'
  /** Page hidden (visibilitychange). */
  | 'hidden'
  /** Esc / P / back. */
  | 'back';

/** What main.ts must set up when entering the new screen. */
export type Effect = 'newRun' | 'newTutorial' | 'idle' | null;

export interface Transition {
  readonly state: AppState;
  readonly effect: Effect;
}

export const initialState = (tutorialDone: boolean): Transition =>
  tutorialDone
    ? { state: { screen: 'title', resumeTo: 'playing' }, effect: 'idle' }
    : { state: { screen: 'tutorial', resumeTo: 'tutorial' }, effect: 'newTutorial' };

export const isGameplay = (s: Screen): boolean => s === 'playing' || s === 'tutorial';

export const reduce = (state: AppState, event: AppEvent): Transition => {
  const stay: Transition = { state, effect: null };
  const go = (screen: Screen, effect: Effect = null): Transition => ({
    state: { ...state, screen },
    effect,
  });
  const { screen } = state;
  switch (event) {
    case 'play':
      return screen === 'title' || screen === 'gameOver' ? go('playing', 'newRun') : stay;
    case 'tutorial':
      return screen === 'title' || screen === 'gameOver'
        ? { state: { screen: 'tutorial', resumeTo: 'tutorial' }, effect: 'newTutorial' }
        : stay;
    case 'settings':
      return screen === 'title' ? go('settings') : stay;
    case 'pause':
      return isGameplay(screen)
        ? {
            state: { screen: 'paused', resumeTo: screen === 'tutorial' ? 'tutorial' : 'playing' },
            effect: null,
          }
        : stay;
    case 'hidden':
      return reduce(state, 'pause');
    case 'resume':
      return screen === 'paused' ? go(state.resumeTo) : stay;
    case 'restart':
      if (screen === 'gameOver') return go('playing', 'newRun');
      if (screen === 'paused') {
        return state.resumeTo === 'tutorial'
          ? go('tutorial', 'newTutorial')
          : go('playing', 'newRun');
      }
      return stay;
    case 'title':
      return screen === 'paused' || screen === 'gameOver' || screen === 'settings'
        ? go('title', 'idle')
        : stay;
    case 'gameOver':
      return screen === 'playing' ? go('gameOver') : stay;
    case 'tutorialFinished':
      return screen === 'tutorial' ? go('playing', 'newRun') : stay;
    case 'back':
      if (screen === 'paused') return go(state.resumeTo);
      if (screen === 'settings') return go('title');
      return stay;
  }
};
