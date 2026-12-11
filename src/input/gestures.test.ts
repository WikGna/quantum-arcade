import { describe, expect, it } from 'vitest';
import { createGestureTracker, type GestureEvent } from './gestures';

const cfg = { swipeThresholdPx: 30, tapMaxMovePx: 10 };
const down = (id: number, x: number, zone: 'H' | 'Z' | null = null): GestureEvent => ({
  type: 'down',
  id,
  x,
  y: 700,
  mode: 'game',
  zone,
});
const move = (id: number, x: number): GestureEvent => ({ type: 'move', id, x, y: 700 });
const up = (id: number, x: number): GestureEvent => ({
  type: 'up',
  id,
  x,
  y: 700,
  mode: 'game',
});

const run = (events: GestureEvent[]): string[] => {
  const t = createGestureTracker(cfg);
  return events.flatMap((e) => t.handle(e)).map((a) => a.type);
};

describe('gestures', () => {
  it('fires both overlapping taps (issue #21)', () => {
    expect(run([down(1, 90, 'H'), down(2, 280, 'Z'), up(1, 90), up(2, 280)])).toEqual(['H', 'Z']);
  });
  it('fires tap and concurrent swipe', () => {
    expect(
      run([down(1, 90, 'H'), down(2, 200), move(2, 240), move(2, 260), up(2, 260), up(1, 90)]),
    ).toEqual(['X', 'H']);
  });
  it('swipe cancels only its own tap', () => {
    expect(
      run([down(1, 90, 'H'), down(2, 280, 'Z'), move(1, 140), up(1, 140), up(2, 280)]),
    ).toEqual(['X', 'Z']);
  });
  it('swipe fires once per gesture', () => {
    expect(run([down(1, 100), move(1, 140), move(1, 200), up(1, 200)])).toEqual(['X']);
  });
  it('moving beyond tap radius cancels the tap', () => {
    expect(run([down(1, 90, 'H'), move(1, 105), up(1, 105)])).toEqual([]);
  });
  it('cancel cleans up without firing', () => {
    const t = createGestureTracker(cfg);
    t.handle(down(1, 90, 'H'));
    t.handle(down(2, 280, 'Z'));
    expect(t.handle({ type: 'cancel', id: 1 })).toEqual([]);
    expect(t.size()).toBe(1);
    expect(t.handle(up(1, 90))).toEqual([]);
    expect(t.handle(up(2, 280))).toEqual([{ type: 'Z' }]);
    expect(t.size()).toBe(0);
  });
  it('menu pointers report a point on release', () => {
    const t = createGestureTracker(cfg);
    t.handle({ type: 'down', id: 1, x: 5, y: 6, mode: 'menu', zone: null });
    expect(t.handle({ type: 'up', id: 1, x: 5, y: 6, mode: 'menu' })).toEqual([
      { type: 'menuPoint', x: 5, y: 6 },
    ]);
  });
});
