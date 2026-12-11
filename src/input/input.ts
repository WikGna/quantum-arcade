import type { Action } from '../game/actions';
import { CONFIG } from '../game/config';

/** Wires swipe and keyboard to actions. Returns a disposer. */
export const attachInput = (canvas: HTMLElement, dispatch: (a: Action) => void): (() => void) => {
  let startX: number | null = null;
  let pointerId: number | null = null;

  const onDown = (e: PointerEvent): void => {
    startX = e.clientX;
    pointerId = e.pointerId;
  };
  const onMove = (e: PointerEvent): void => {
    if (startX === null || e.pointerId !== pointerId) return;
    if (Math.abs(e.clientX - startX) >= CONFIG.swipeThresholdPx) {
      dispatch({ type: 'X' });
      startX = null; // one action per gesture; fires without waiting for release
    }
  };
  const onUp = (e: PointerEvent): void => {
    if (e.pointerId === pointerId) {
      startX = null;
      pointerId = null;
    }
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      dispatch({ type: 'X' });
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
