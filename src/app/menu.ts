import { en } from '../i18n/en';
import { format } from '../i18n/format';
import type { Settings } from '../storage/settings';
import type { Screen } from './screens';

export type MenuId =
  | 'play'
  | 'tutorial'
  | 'settings'
  | 'resume'
  | 'restart'
  | 'title'
  | 'retry'
  | 'toggleSound'
  | 'toggleReduceMotion'
  | 'back';

export interface MenuItem {
  readonly id: MenuId;
  readonly label: string;
}

const item = (id: MenuId, label: string): MenuItem => ({ id, label });
const onOff = (v: boolean): string => (v ? en.settings.on : en.settings.off);

/** Buttons shown on a screen (empty for gameplay screens). */
export const menuFor = (screen: Screen, settings: Settings): readonly MenuItem[] => {
  switch (screen) {
    case 'title':
      return [
        item('play', en.menu.play),
        item('tutorial', en.menu.tutorial),
        item('settings', en.menu.settings),
      ];
    case 'paused':
      return [
        item('resume', en.menu.resume),
        item('restart', en.menu.restart),
        item('title', en.menu.title),
      ];
    case 'gameOver':
      return [
        item('retry', en.menu.retry),
        item('title', en.menu.title),
        item('tutorial', en.menu.tutorial),
      ];
    case 'settings':
      return [
        item('toggleSound', format(en.settings.sound, { state: onOff(settings.sound) })),
        item(
          'toggleReduceMotion',
          format(en.settings.reduceMotion, { state: onOff(settings.reduceMotion) }),
        ),
        item('back', en.menu.back),
      ];
    default:
      return [];
  }
};

/** Index of the item focused when a screen opens. */
export const defaultFocus = (): number => 0;

/** Wraps around. */
export const moveFocus = (focus: number, delta: -1 | 1, count: number): number =>
  count <= 0 ? 0 : (focus + delta + count) % count;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Vertical stack of buttons centred in the column. */
export const menuRects = (
  count: number,
  colX: number,
  colW: number,
  cssH: number,
  topFraction = 0.5,
): Rect[] => {
  const w = Math.min(colW * 0.7, 360);
  const h = Math.max(32, Math.min(56, cssH * 0.07));
  const gap = h * 0.35;
  const out: Rect[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ x: colX + (colW - w) / 2, y: cssH * topFraction + i * (h + gap), w, h });
  }
  return out;
};

export const inRect = (r: Rect, x: number, y: number): boolean =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Index of the button under the point, or -1. */
export const hitTest = (rects: readonly Rect[], x: number, y: number): number =>
  rects.findIndex((r) => inRect(r, x, y));

/** Pause button in the top-right of the play column, below the HUD when it is a top bar. */
export const pauseButtonRect = (colX: number, colW: number, hudBottom: number): Rect => {
  const size = 40;
  return { x: colX + colW - size - 8, y: hudBottom + 8, w: size, h: size };
};

/** Top of the button stack as a fraction of the window height. */
export const menuTopFraction = (screen: Screen): number =>
  screen === 'title' ? 0.48 : screen === 'gameOver' ? 0.6 : screen === 'settings' ? 0.38 : 0.42;
