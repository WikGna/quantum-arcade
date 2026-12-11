/** High score persistence. game/ never touches storage; main.ts calls this. */
export const HIGH_SCORE_KEY = 'qa.highscore';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStore = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // storage blocked (privacy mode)
  }
};

export const loadHighScore = (store: Store | null = defaultStore()): number => {
  try {
    const n = Number(store?.getItem(HIGH_SCORE_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
};

export const saveHighScore = (score: number, store: Store | null = defaultStore()): void => {
  try {
    store?.setItem(HIGH_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // ignore quota/blocked storage
  }
};
