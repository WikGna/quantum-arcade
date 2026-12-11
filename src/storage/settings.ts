/** Player settings persistence (same injectable-Store pattern as highscore.ts). */
export const SETTINGS_KEY = 'qa.settings';

export interface Settings {
  readonly sound: boolean;
  readonly reduceMotion: boolean;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStore = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** Defaults: sound on; reduce motion follows the OS preference. */
export const defaultSettings = (prefersReducedMotion: boolean): Settings => ({
  sound: true,
  reduceMotion: prefersReducedMotion,
});

export const loadSettings = (
  prefersReducedMotion: boolean,
  store: Store | null = defaultStore(),
): Settings => {
  const defaults = defaultSettings(prefersReducedMotion);
  try {
    const raw = store?.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const o: unknown = JSON.parse(raw);
    if (typeof o !== 'object' || o === null) return defaults;
    const r = o as Record<string, unknown>;
    return {
      sound: typeof r.sound === 'boolean' ? r.sound : defaults.sound,
      reduceMotion: typeof r.reduceMotion === 'boolean' ? r.reduceMotion : defaults.reduceMotion,
    };
  } catch {
    return defaults;
  }
};

export const saveSettings = (s: Settings, store: Store | null = defaultStore()): void => {
  try {
    store?.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // ignore quota/blocked storage
  }
};
