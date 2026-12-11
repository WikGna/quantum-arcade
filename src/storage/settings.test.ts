import { describe, expect, it } from 'vitest';
import { defaultSettings, loadSettings, saveSettings, SETTINGS_KEY } from './settings';

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('settings storage', () => {
  it('defaults follow prefers-reduced-motion', () => {
    expect(loadSettings(false, memory())).toEqual({ sound: true, reduceMotion: false });
    expect(loadSettings(true, memory())).toEqual({ sound: true, reduceMotion: true });
  });
  it('round-trips and a saved value beats the OS default', () => {
    const s = memory();
    saveSettings({ sound: false, reduceMotion: false }, s);
    expect(loadSettings(true, s)).toEqual({ sound: false, reduceMotion: false });
  });
  it('falls back per field on garbage', () => {
    const s = memory();
    s.setItem(SETTINGS_KEY, '{"sound":"x","reduceMotion":true}');
    expect(loadSettings(false, s)).toEqual({ sound: true, reduceMotion: true });
    s.setItem(SETTINGS_KEY, 'not json');
    expect(loadSettings(false, s)).toEqual(defaultSettings(false));
    s.setItem(SETTINGS_KEY, 'null');
    expect(loadSettings(false, s)).toEqual(defaultSettings(false));
  });
  it('survives missing or throwing storage', () => {
    const bad = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(loadSettings(false, null)).toEqual(defaultSettings(false));
    expect(loadSettings(false, bad)).toEqual(defaultSettings(false));
    expect(() => saveSettings(defaultSettings(false), bad)).not.toThrow();
    expect(() => saveSettings(defaultSettings(false), null)).not.toThrow();
  });
});
