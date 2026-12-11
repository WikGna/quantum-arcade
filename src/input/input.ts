import type { Action } from '../game/actions';
import { CONFIG } from '../game/config';
import { createGestureTracker, type GestureAction } from './gestures';

/** 'game': swipe/tap/keys are game actions; 'menu': they drive buttons; 'none': ignored. */
export type InputMode = 'game' | 'menu' | 'none';

export interface InputHandlers {
  mode(): InputMode;
  /** A game action (mode 'game'). */
  action(a: Action): void;
  pause(): void;
  /** True if the point (client px) is on the pause button. */
  isPauseHit(x: number, y: number): boolean;
  /** Menu mode: arrows (-1 = previous, 1 = next), Enter, Space, Esc/P, and taps. */
  menuNav(delta: -1 | 1): void;
  menuConfirm(): void;
  /** Space: always the primary action (e.g. Retry on game over). */
  menuPrimary(): void;
  menuBack(): void;
  menuPoint(x: number, y: number): void;
  /** Called on every user gesture (to unlock audio). */
  gesture(): void;
}

/** Wires swipe, tap and keyboard. Returns a disposer. */
export const attachInput = (canvas: HTMLElement, h: InputHandlers): (() => void) => {
  const tracker = createGestureTracker(CONFIG);
  const ignored = new Set<number>(); // pointers that hit the pause button

  const onDown = (e: PointerEvent): void => {
    h.gesture();
    const mode = h.mode();
    if (mode === 'none') return;
    if (mode === 'game' && h.isPauseHit(e.clientX, e.clientY)) {
      ignored.add(e.pointerId);
      h.pause();
      return;
    }
    let zone: 'H' | 'Z' | null = null;
    if (mode === 'game') {
      const r = canvas.getBoundingClientRect();
      const inZone = e.clientY >= r.bottom - r.height * CONFIG.tapZoneFraction;
      // Left half = H, right half = Z.
      zone = !inZone ? null : e.clientX < r.left + r.width / 2 ? 'H' : 'Z';
    }
    tracker.handle({ type: 'down', id: e.pointerId, x: e.clientX, y: e.clientY, mode, zone });
  };
  const dispatch = (actions: GestureAction[]): void => {
    for (const a of actions) {
      if (a.type === 'menuPoint') h.menuPoint(a.x, a.y);
      else h.action({ type: a.type });
    }
  };
  const onMove = (e: PointerEvent): void => {
    dispatch(tracker.handle({ type: 'move', id: e.pointerId, x: e.clientX, y: e.clientY }));
  };
  const onUp = (e: PointerEvent): void => {
    if (ignored.delete(e.pointerId)) return;
    if (e.type === 'pointercancel') {
      tracker.handle({ type: 'cancel', id: e.pointerId });
      return;
    }
    dispatch(
      tracker.handle({ type: 'up', id: e.pointerId, x: e.clientX, y: e.clientY, mode: h.mode() }),
    );
  };
  const onKey = (e: KeyboardEvent): void => {
    h.gesture();
    if (e.repeat) return;
    const mode = h.mode();
    const k = e.key;
    if (mode === 'game') {
      if (k === 'Escape' || k === 'p' || k === 'P') {
        e.preventDefault();
        h.pause();
      } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        e.preventDefault();
        h.action({ type: 'X' });
      } else if (k === 'a' || k === 'A' || k === 'j' || k === 'J') {
        h.action({ type: 'H' });
      } else if (k === 'd' || k === 'D' || k === 'l' || k === 'L') {
        h.action({ type: 'Z' });
      }
    } else if (mode === 'menu') {
      if (k === 'ArrowUp' || k === 'ArrowLeft') {
        e.preventDefault();
        h.menuNav(-1);
      } else if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'Tab') {
        e.preventDefault();
        h.menuNav(1);
      } else if (k === 'Enter') {
        e.preventDefault();
        h.menuConfirm();
      } else if (k === ' ') {
        e.preventDefault();
        h.menuPrimary();
      } else if (k === 'Escape' || k === 'p' || k === 'P') {
        e.preventDefault();
        h.menuBack();
      }
    }
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    window.removeEventListener('keydown', onKey);
  };
};
