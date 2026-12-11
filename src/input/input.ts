import type { Action } from '../game/actions';
import { CONFIG } from '../game/config';

/** Wires swipe and keyboard to actions. Returns a disposer. */
export const attachInput = (
  canvas: HTMLElement,
  dispatch: (a: Action) => void,
  /** While true, any press (and Space/Enter) means restart instead of a game action. */
  isGameOver: () => boolean = () => false,
): (() => void) => {
  let startX: number | null = null;
  let startY = 0;
  let tapCandidate: 'H' | 'Z' | null = null; // pressed in a bottom zone half, not yet a swipe
  let pointerId: number | null = null;

  const onDown = (e: PointerEvent): void => {
    if (isGameOver()) {
      dispatch({ type: 'restart' });
      tapCandidate = null;
      startX = null;
      pointerId = null;
      return;
    }
    startX = e.clientX;
    startY = e.clientY;
    pointerId = e.pointerId;
    const r = canvas.getBoundingClientRect();
    const inZone = e.clientY >= r.bottom - r.height * CONFIG.tapZoneFraction;
    // Left half = H, right half = Z.
    tapCandidate = !inZone ? null : e.clientX < r.left + r.width / 2 ? 'H' : 'Z';
  };
  const onMove = (e: PointerEvent): void => {
    if (startX === null || e.pointerId !== pointerId) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > CONFIG.tapMaxMovePx) {
      tapCandidate = null; // moving: not a tap
    }
    if (Math.abs(e.clientX - startX) >= CONFIG.swipeThresholdPx) {
      dispatch({ type: 'X' });
      tapCandidate = null;
      startX = null; // one action per gesture; fires without waiting for release
    }
  };
  const onUp = (e: PointerEvent): void => {
    if (e.pointerId === pointerId) {
      if (tapCandidate && e.type === 'pointerup') dispatch({ type: tapCandidate });
      tapCandidate = null;
      startX = null;
      pointerId = null;
    }
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      dispatch({ type: 'restart' });
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      dispatch({ type: 'X' });
    } else if (e.key === 'a' || e.key === 'A' || e.key === 'j' || e.key === 'J') {
      dispatch({ type: 'H' });
    } else if (e.key === 'd' || e.key === 'D' || e.key === 'l' || e.key === 'L') {
      dispatch({ type: 'Z' });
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
