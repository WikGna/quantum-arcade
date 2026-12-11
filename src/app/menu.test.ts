import { describe, expect, it } from 'vitest';
import { hitTest, menuFor, menuRects, moveFocus } from './menu';

const settings = { sound: true, reduceMotion: false };

describe('menus', () => {
  it('title has Play, Tutorial, Settings', () => {
    expect(menuFor('title', settings).map((i) => i.id)).toEqual(['play', 'tutorial', 'settings']);
  });
  it('game over has retry first; gameplay has no menu', () => {
    expect(menuFor('gameOver', settings)[0]?.id).toBe('retry');
    expect(menuFor('playing', settings)).toEqual([]);
  });
  it('settings labels reflect the values', () => {
    const s = menuFor('settings', { sound: false, reduceMotion: true });
    expect(s[0]?.label).toContain('OFF');
    expect(s[1]?.label).toContain('ON');
  });
  it('focus wraps both ways', () => {
    expect(moveFocus(2, 1, 3)).toBe(0);
    expect(moveFocus(0, -1, 3)).toBe(2);
    expect(moveFocus(0, 1, 0)).toBe(0);
  });
  it('hit-tests buttons and misses the gaps', () => {
    const rects = menuRects(3, 100, 400, 800);
    for (const [i, r] of rects.entries()) {
      expect(hitTest(rects, r.x + r.w / 2, r.y + r.h / 2)).toBe(i);
    }
    expect(hitTest(rects, 0, 0)).toBe(-1);
  });
});
