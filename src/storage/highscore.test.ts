import { describe, expect, it } from 'vitest';
import { HIGH_SCORE_KEY, loadHighScore, saveHighScore } from './highscore';

const fake = (): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
};

describe('highscore storage', () => {
  it('is 0 when empty or corrupt', () => {
    const s = fake();
    expect(loadHighScore(s)).toBe(0);
    s.data.set(HIGH_SCORE_KEY, 'abc');
    expect(loadHighScore(s)).toBe(0);
    expect(loadHighScore(null)).toBe(0);
  });
  it('round-trips under qa.highscore', () => {
    const s = fake();
    saveHighScore(1234.9, s);
    expect(s.data.get('qa.highscore')).toBe('1234');
    expect(loadHighScore(s)).toBe(1234);
  });
  it('survives a throwing store', () => {
    const bad = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(loadHighScore(bad)).toBe(0);
    expect(() => saveHighScore(5, bad)).not.toThrow();
  });
});
