import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../game/run';
import { SFX, sfxForAction, sfxForEvent, sfxForEvents, type SfxId } from './sfx';

describe('sfx mapping', () => {
  it('maps actions', () => {
    expect(sfxForAction({ type: 'X' })).toBe('x');
    expect(sfxForAction({ type: 'H' })).toBe('h');
    expect(sfxForAction({ type: 'Z' })).toBe('z');
    expect(sfxForAction({ type: 'restart' })).toBeNull();
  });
  it('maps events', () => {
    const m = (e: GameEvent): SfxId | null => sfxForEvent(e);
    expect(m({ type: 'measured', p: 0.5, outcome: 0, survived: true })).toBe('measure');
    expect(m({ type: 'hit' })).toBe('hit');
    expect(m({ type: 'perfectInterference', bonus: 1, banked: 2 })).toBe('perfect');
    expect(m({ type: 'detected', expected: '+', outcome: '+', success: true, bonus: 5 })).toBe(
      'detectOk',
    );
    expect(m({ type: 'detected', expected: '+', outcome: '-', success: false, bonus: 0 })).toBe(
      'detectMiss',
    );
    expect(m({ type: 'lifeGained', lives: 3 })).toBe('life');
    expect(m({ type: 'gameOver' })).toBe('gameOver');
    expect(m({ type: 'poolLost', amount: 3 })).toBeNull();
  });
  it('drops silent events and keeps order', () => {
    const ids = sfxForEvents([
      { type: 'measured', p: 0.5, outcome: 1, survived: false },
      { type: 'poolLost', amount: 1 },
      { type: 'hit' },
    ]);
    expect(ids).toEqual(['measure', 'hit']);
  });
  it('every sound has at least one sane layer', () => {
    for (const layers of Object.values(SFX)) {
      expect(layers.length).toBeGreaterThan(0);
      for (const l of layers) {
        expect(l.duration).toBeGreaterThan(0);
        expect(l.gain).toBeGreaterThan(0);
        expect(l.gain).toBeLessThanOrEqual(0.3);
      }
    }
  });
});
