/** Tutorial-done flag persistence (same pattern as highscore.ts). */
export const TUTORIAL_DONE_KEY = 'qa.tutorialDone';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStore = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export const loadTutorialDone = (store: Store | null = defaultStore()): boolean => {
  try {
    return store?.getItem(TUTORIAL_DONE_KEY) === '1';
  } catch {
    return false;
  }
};

export const saveTutorialDone = (store: Store | null = defaultStore()): void => {
  try {
    store?.setItem(TUTORIAL_DONE_KEY, '1');
  } catch {
    // ignore quota/blocked storage
  }
};
