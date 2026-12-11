import { describe, expect, it } from 'vitest';
import { loadTutorialDone, saveTutorialDone, TUTORIAL_DONE_KEY } from './tutorial';

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('tutorial flag', () => {
  it('is false by default and true after saving', () => {
    const s = memory();
    expect(loadTutorialDone(s)).toBe(false);
    saveTutorialDone(s);
    expect(s.getItem(TUTORIAL_DONE_KEY)).toBe('1');
    expect(loadTutorialDone(s)).toBe(true);
  });
  it('survives missing or throwing storage', () => {
    expect(loadTutorialDone(null)).toBe(false);
    const bad = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(loadTutorialDone(bad)).toBe(false);
    expect(() => saveTutorialDone(bad)).not.toThrow();
  });
});
