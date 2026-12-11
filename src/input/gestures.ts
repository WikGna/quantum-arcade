/** Pure, DOM-free per-pointer gesture tracking (swipe = X, bottom-zone tap = H/Z, menu tap). */

export interface GestureConfig {
  swipeThresholdPx: number;
  tapMaxMovePx: number;
}

export type GestureEvent =
  | {
      type: 'down';
      id: number;
      x: number;
      y: number;
      /** Mode when the pointer went down. */
      mode: 'game' | 'menu';
      /** Game mode: which tap the press would be (bottom zone half), or null outside the zone. */
      zone: 'H' | 'Z' | null;
    }
  | { type: 'move'; id: number; x: number; y: number }
  | { type: 'up'; id: number; x: number; y: number; mode: 'game' | 'menu' | 'none' }
  | { type: 'cancel'; id: number };

export type GestureAction = { type: 'X' | 'H' | 'Z' } | { type: 'menuPoint'; x: number; y: number };

interface GestureState {
  mode: 'game' | 'menu';
  startX: number;
  startY: number;
  tap: 'H' | 'Z' | null;
  swiped: boolean;
}

export interface GestureTracker {
  handle(e: GestureEvent): GestureAction[];
  /** Number of pointers currently tracked. */
  size(): number;
}

export const createGestureTracker = (cfg: GestureConfig): GestureTracker => {
  const states = new Map<number, GestureState>();
  return {
    size: () => states.size,
    handle(e) {
      if (e.type === 'down') {
        states.set(e.id, {
          mode: e.mode,
          startX: e.x,
          startY: e.y,
          tap: e.mode === 'game' ? e.zone : null,
          swiped: false,
        });
        return [];
      }
      const s = states.get(e.id);
      if (!s) return [];
      if (e.type === 'move') {
        if (s.mode !== 'game' || s.swiped) return [];
        if (Math.hypot(e.x - s.startX, e.y - s.startY) > cfg.tapMaxMovePx) s.tap = null;
        if (Math.abs(e.x - s.startX) >= cfg.swipeThresholdPx) {
          s.swiped = true; // one action per gesture; fires without waiting for release
          s.tap = null;
          return [{ type: 'X' }];
        }
        return [];
      }
      states.delete(e.id);
      if (e.type === 'cancel') return [];
      if (s.mode === 'menu' && e.mode === 'menu') return [{ type: 'menuPoint', x: e.x, y: e.y }];
      if (s.mode === 'game' && s.tap && e.mode === 'game') return [{ type: s.tap }];
      return [];
    },
  };
};
