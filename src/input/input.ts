import type { Action } from '../game/actions';
import { CONFIG } from '../game/config';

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
  let startX: number | null = null;
  let startY = 0;
  let tapCandidate: 'H' | 'Z' | null = null; // pressed in a bottom zone half, not yet a swipe
  let pointerId: number | null = null;
  let downMode: InputMode = 'none';

  const onDown = (e: PointerEvent): void => {
    h.gesture();
    downMode = h.mode();
    pointerId = e.pointerId;
    startX = null;
    tapCandidate = null;
    if (downMode === 'menu') return; // acted on at pointerup
    if (downMode !== 'game') return;
    if (h.isPauseHit(e.clientX, e.clientY)) {
      downMode = 'none';
      h.pause();
      return;
    }
    startX = e.clientX;
    startY = e.clientY;
    const r = canvas.getBoundingClientRect();
    const inZone = e.clientY >= r.bottom - r.height * CONFIG.tapZoneFraction;
    // Left half = H, right half = Z.
    tapCandidate = !inZone ? null : e.clientX < r.left + r.width / 2 ? 'H' : 'Z';
  };
  const onMove = (e: PointerEvent): void => {
    if (startX === null || e.pointerId !== pointerId || downMode !== 'game') return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > CONFIG.tapMaxMovePx) {
      tapCandidate = null; // moving: not a tap
    }
    if (Math.abs(e.clientX - startX) >= CONFIG.swipeThresholdPx) {
      h.action({ type: 'X' });
      tapCandidate = null;
      startX = null; // one action per gesture; fires without waiting for release
    }
  };
  const onUp = (e: PointerEvent): void => {
    if (e.pointerId !== pointerId) return;
    if (e.type === 'pointerup') {
      if (downMode === 'menu' && h.mode() === 'menu') h.menuPoint(e.clientX, e.clientY);
      else if (downMode === 'game' && tapCandidate && h.mode() === 'game') {
        h.action({ type: tapCandidate });
      }
    }
    tapCandidate = null;
    startX = null;
    pointerId = null;
    downMode = 'none';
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
