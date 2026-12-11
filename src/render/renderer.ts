import { CONFIG } from '../game/config';
import { isInvulnerable, type GameEvent, type Run } from '../game/run';
import { en } from '../i18n/en';
import { format } from '../i18n/format';
import { probabilities } from '../quantum/qubit';
import { displayAmplitudes, phaseColor, phaseSymbol } from './phase';
import { totalScore } from '../game/score';
import { drawHud, hudLayout } from './hud';
import { effectsFor, shakeAmplitude } from './effects';
import { createParticlePool } from './particles';
import { menuRects, menuTopFraction, pauseButtonRect, type MenuItem, type Rect } from '../app/menu';
import type { Screen } from '../app/screens';

const COLORS = {
  bg: '#05060f',
  lane: '#19e6ff',
  grid: '#7a2cff',
  ship: '#ff3df2',
  wall: '#ff5c1a',
  good: '#4dff9a',
  phase: '#b46cff',
  detector: '#ffd84d',
  life: '#4dff9a',
  bad: '#ff3355',
  text: '#e8f9ff',
};
/** Particle colour palette (index stored in the pool). */
const PARTICLE_COLORS = [COLORS.lane, COLORS.ship, COLORS.wall, COLORS.good] as const;
const LANE_SPACING = 8; // metres between scrolling lines
const SHAKE_SECONDS = 0.3;
const FLASH_SECONDS = 0.25;

/** High score info for the game over screen (storage lives in main.ts). */
export interface BestInfo {
  readonly best: number;
  readonly newBest: boolean;
}

/** Everything the renderer needs besides the run itself. */
export interface UiState {
  readonly screen: Screen;
  readonly menu: readonly MenuItem[];
  readonly focus: number;
  readonly best: BestInfo;
  readonly reduceMotion: boolean;
  /** Tutorial hint text (lines separated by \n), drawn near the top of the play column. */
  readonly hint?: string;
}

export interface Renderer {
  resize(): void;
  draw(run: Run, frameSeconds: number, events: readonly GameEvent[], ui: UiState): void;
  /** Button rectangles (CSS px) for hit-testing, same layout `draw` uses for `screen`. */
  menuRects(screen: Screen, count: number): Rect[];
  pauseRect(): Rect;
}

export const createRenderer = (canvas: HTMLCanvasElement): Renderer => {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not supported');
  let cssW = 0;
  let cssH = 0;
  // Visual ghost opacity per lane, eased toward the engine probabilities.
  // The ship IS the two ghosts: lane i is drawn with alpha ~ p_i (p=1 looks like a plain ship).
  const ghost: [number, number] = [1, 0];

  // Measurement result banner (real seconds left); set from 'measured' events.
  let banner: { text: string; good: boolean; ttl: number } | null = null;
  const BANNER_SECONDS = 1.2;
  // Transient popups (perfect interference, decoherence); real seconds left.
  let popup: { text: string; good: boolean; ttl: number } | null = null;
  const POPUP_SECONDS = 1.4;

  const particles = createParticlePool();
  let shake = 0;
  let flash = 0;
  let flashColor: string = COLORS.bad;
  let menuScroll = 0;

  // --- caches -------------------------------------------------------------
  const fontCache = new Map<number, string>();
  const bold = (px: number): string => {
    let f = fontCache.get(px);
    if (!f) fontCache.set(px, (f = `bold ${px}px monospace`));
    return f;
  };
  const plainCache = new Map<number, string>();
  const plain = (px: number): string => {
    let f = plainCache.get(px);
    if (!f) plainCache.set(px, (f = `${px}px monospace`));
    return f;
  };

  /** Pre-rendered radial glow, one per colour: cheaper than shadowBlur every frame. */
  const glowSprites = new Map<string, HTMLCanvasElement>();
  const glowSprite = (color: string): HTMLCanvasElement => {
    let c = glowSprites.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      if (g) {
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
      }
      glowSprites.set(color, c);
    }
    return c;
  };
  const glow = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    alpha: number,
  ): void => {
    ctx.globalAlpha = alpha;
    ctx.drawImage(glowSprite(color), x - rx, y - ry, rx * 2, ry * 2);
  };

  /** Static neon lanes + column border, redrawn only on resize (the only shadowBlur use per frame is avoided). */
  let staticLayer: HTMLCanvasElement | null = null;
  const buildStatic = (colX: number, colW: number, dpr: number): void => {
    staticLayer ??= document.createElement('canvas');
    staticLayer.width = Math.round(cssW * dpr);
    staticLayer.height = Math.round(cssH * dpr);
    const g = staticLayer.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.strokeStyle = COLORS.lane;
    g.shadowColor = COLORS.lane;
    g.shadowBlur = 12;
    g.lineWidth = 3;
    for (const f of [0.3, 0.7]) {
      const x = colX + colW * f;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, cssH);
      g.stroke();
    }
    g.shadowBlur = 0;
    g.strokeStyle = COLORS.grid;
    g.globalAlpha = 0.6;
    g.lineWidth = 1;
    g.strokeRect(colX, 0, colW, cssH);
  };

  const colGeom = (): { colW: number; colX: number } => {
    const colW = Math.min(cssW, cssH * CONFIG.columnAspect);
    return { colW, colX: (cssW - colW) / 2 };
  };

  const resize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const vv = window.visualViewport;
    cssW = Math.round(vv?.width ?? window.innerWidth);
    cssH = Math.round(vv?.height ?? window.innerHeight);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { colW, colX } = colGeom();
    buildStatic(colX, colW, dpr);
  };

  // Particle drawing without closures per frame.
  let pColor = -1;
  const drawParticle = (x: number, y: number, size: number, alpha: number, color: number): void => {
    if (color !== pColor) {
      ctx.fillStyle = PARTICLE_COLORS[color] ?? COLORS.lane;
      pColor = color;
    }
    ctx.globalAlpha = alpha;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  };

  const burst = (x: number, y: number, count: number, color: number, speed: number): void => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      particles.spawn(
        x,
        y,
        Math.cos(a) * v,
        Math.sin(a) * v,
        0.4 + Math.random() * 0.4,
        2 + Math.random() * 2.5,
        color,
      );
    }
  };

  const text = (
    s: string,
    x: number,
    y: number,
    maxW: number,
    px: number,
    color: string,
    glowColor?: string,
    isBold = false,
  ): void => {
    ctx.save();
    ctx.fillStyle = color;
    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 16;
    }
    ctx.font = isBold ? bold(px) : plain(px);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y, maxW);
    ctx.restore();
  };

  const drawButtons = (
    items: readonly MenuItem[],
    focus: number,
    rects: readonly Rect[],
    px: number,
  ): void => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    items.forEach((it, i) => {
      const r = rects[i];
      if (!r) return;
      const f = i === focus;
      ctx.fillStyle = f ? 'rgba(25,230,255,0.18)' : 'rgba(5,6,15,0.7)';
      ctx.strokeStyle = f ? COLORS.lane : COLORS.grid;
      ctx.lineWidth = f ? 3 : 1.5;
      ctx.shadowColor = COLORS.lane;
      ctx.shadowBlur = f ? 14 : 0;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.shadowBlur = 0;
      ctx.fillStyle = f ? COLORS.text : '#9fb8c4';
      ctx.font = bold(px);
      ctx.fillText(it.label, r.x + r.w / 2, r.y + r.h / 2, r.w - 12);
    });
    ctx.restore();
  };

  const draw = (
    run: Run,
    frameSeconds: number,
    events: readonly GameEvent[],
    ui: UiState,
  ): void => {
    const fx = effectsFor(ui.reduceMotion);
    const { colW, colX } = colGeom();
    const laneX0 = colX + colW * 0.3;
    const laneX1 = colX + colW * 0.7;
    const shipY = cssH * 0.78;
    const isMenuBg = ui.screen === 'title' || ui.screen === 'settings';

    for (const e of events) {
      if (e.type === 'perfectInterference') {
        popup = {
          text: `${en.perfect.title} +${Math.round(e.bonus)}`,
          good: true,
          ttl: POPUP_SECONDS,
        };
        if (fx.flash) {
          flash = FLASH_SECONDS * 0.6;
          flashColor = COLORS.lane;
        }
      } else if (e.type === 'decohered') {
        popup = { text: en.perfect.decohered, good: false, ttl: POPUP_SECONDS };
        burst(e.outcome === 0 ? laneX1 : laneX0, shipY, fx.collapseParticles, 1 - e.outcome, 160);
      }
      if (e.type === 'detected') {
        const sym = e.expected === '+' ? en.road.plus : en.road.minus;
        popup = {
          text: e.success
            ? `${en.detect.detected} ${sym} +${Math.round(e.bonus)}`
            : en.detect.missed,
          good: e.success,
          ttl: POPUP_SECONDS,
        };
      } else if (e.type === 'lifeGained') {
        popup = { text: en.detect.life, good: true, ttl: POPUP_SECONDS };
      }
      if (e.type === 'measured') {
        const p = Math.round(e.p * 100);
        banner = {
          text:
            !e.survived && run.mode === 'tutorial'
              ? format(en.measure.tutorialHit, { p })
              : format(en.measure.result, {
                  p,
                  outcome: e.survived ? en.measure.survived : en.measure.hit,
                }),
          good: e.survived,
          ttl: BANNER_SECONDS,
        };
        // The branch that did not happen collapses into particles.
        burst(e.outcome === 0 ? laneX1 : laneX0, shipY, fx.collapseParticles, 1 - e.outcome, 200);
      } else if (e.type === 'hit' && fx.shake) {
        shake = SHAKE_SECONDS;
      }
      if (e.type === 'hit' && fx.flash) {
        flash = FLASH_SECONDS;
        flashColor = COLORS.bad;
      }
    }

    const target = probabilities(run.qubit);
    const stepSize = frameSeconds / CONFIG.laneTransitionSeconds;
    for (const i of [0, 1] as const) {
      ghost[i] += Math.max(-stepSize, Math.min(stepSize, target[i] - ghost[i]));
    }

    const live = ui.screen === 'playing' || ui.screen === 'tutorial';
    if (live && fx.trail && run.status === 'playing') {
      for (const i of [0, 1] as const) {
        if (ghost[i] > 0.2) {
          particles.spawn(
            i === 0 ? laneX0 : laneX1,
            shipY + colW * 0.06,
            (Math.random() - 0.5) * 24,
            90 + Math.random() * 60,
            0.35,
            2.5,
            i,
          );
        }
      }
    }
    if (live || ui.screen === 'paused' || ui.screen === 'gameOver') {
      // Particles freeze while paused.
      if (ui.screen !== 'paused') particles.update(frameSeconds);
    } else {
      particles.clear();
    }
    if (ui.screen !== 'paused') {
      shake = Math.max(0, shake - frameSeconds);
      flash = Math.max(0, flash - frameSeconds);
      menuScroll += frameSeconds * 6;
    }

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const amp = shakeAmplitude(fx, shake);
    ctx.save();
    if (amp > 0) ctx.translate((Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(colX, 0, colW, cssH);
    ctx.clip();

    // Scrolling cross lines convey motion.
    const pxPerMetre = cssH / 40;
    const dist = isMenuBg ? menuScroll : run.distance;
    const offset = (dist % LANE_SPACING) * pxPerMetre;
    ctx.strokeStyle = COLORS.grid;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = -LANE_SPACING * pxPerMetre + offset; y < cssH; y += LANE_SPACING * pxPerMetre) {
      ctx.moveTo(colX, y);
      ctx.lineTo(colX + colW, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (staticLayer) ctx.drawImage(staticLayer, 0, 0, cssW, cssH);

    if (!isMenuBg) {
      // Road objects: walls, phase fields, detector gates, life pickups.
      const wallW = colW * 0.34;
      const objFont = bold(Math.round(colW * 0.07));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const o of run.objects) {
        const y = shipY - (o.distance - run.distance) * pxPerMetre;
        if (y < -40 || y > cssH + 40) continue;
        switch (o.kind) {
          case 'wall': {
            const x = o.lane === 0 ? laneX0 : laneX1;
            glow(x, y, wallW * 0.8, 34, COLORS.wall, 0.55);
            ctx.globalAlpha = 1;
            ctx.fillStyle = COLORS.wall;
            ctx.fillRect(x - wallW / 2, y - 10, wallW, 20);
            break;
          }
          case 'phase': {
            const x = o.lane === 0 ? laneX0 : laneX1;
            glow(x, y, wallW * 0.8, 36, COLORS.phase, 0.4);
            ctx.fillStyle = COLORS.phase;
            ctx.globalAlpha = 0.3;
            ctx.fillRect(x - wallW / 2, y - 18, wallW, 36);
            ctx.globalAlpha = 1;
            ctx.font = objFont;
            ctx.fillText(en.road.phase, x, y);
            break;
          }
          case 'detector': {
            glow(colX + colW / 2, y, colW * 0.5, 34, COLORS.detector, 0.3);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = COLORS.detector;
            ctx.lineWidth = 4;
            ctx.strokeRect(colX + colW * 0.06, y - 14, colW * 0.88, 28);
            ctx.fillStyle = COLORS.detector;
            ctx.font = objFont;
            ctx.fillText(o.expected === '+' ? en.road.plus : en.road.minus, colX + colW / 2, y);
            break;
          }
          case 'life': {
            const x = o.lane === 0 ? laneX0 : laneX1;
            glow(x, y, colW * 0.09, colW * 0.09, COLORS.life, 0.7);
            ctx.globalAlpha = 1;
            ctx.fillStyle = COLORS.life;
            ctx.beginPath();
            ctx.arc(x, y, colW * 0.04, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = COLORS.bg;
            ctx.font = bold(Math.round(colW * 0.04));
            ctx.fillText(en.road.life, x, y);
            break;
          }
        }
      }
      ctx.lineWidth = 3;

      // Particles (trail + collapse) under the ghosts.
      pColor = -1;
      particles.forEach(drawParticle);
      ctx.globalAlpha = 1;

      // Ghosts: glowing triangle per lane, alpha ~ probability.
      const s = colW * 0.06;
      const blinkOff = isInvulnerable(run) && Math.floor(run.invulnerable * 10) % 2 === 0;
      for (const i of [0, 1] as const) {
        const a = ghost[i];
        if (a < 0.01 || blinkOff) continue;
        const x = i === 0 ? laneX0 : laneX1;
        const amp0 = displayAmplitudes(run.qubit)[i];
        const color = phaseColor(amp0);
        glow(x, shipY, s * 2.6, s * 2.6, color, Math.min(1, a) * 0.7);
        ctx.globalAlpha = Math.min(1, a);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, shipY - s * 1.4);
        ctx.lineTo(x + s, shipY + s);
        ctx.lineTo(x - s, shipY + s);
        ctx.closePath();
        ctx.fill();
        // Sign symbol (readable without colour): dark glyph on the ghost.
        ctx.fillStyle = COLORS.bg;
        ctx.font = bold(Math.round(s * 1.5));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(phaseSymbol(amp0), x, shipY + s * 0.2);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (!isMenuBg) {
      // Tap-zone hints: left half = H, right half = Z.
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = COLORS.text;
      ctx.font = bold(Math.round(colW * 0.07));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const hintY = cssH * (1 - CONFIG.tapZoneFraction / 2);
      ctx.fillText(en.zones.h, colX + colW * 0.25, hintY);
      ctx.fillText(en.zones.z, colX + colW * 0.75, hintY);
      ctx.restore();
    }
    ctx.restore(); // shake

    if (flash > 0 && fx.flash) {
      ctx.globalAlpha = Math.min(0.35, (flash / FLASH_SECONDS) * 0.35);
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.globalAlpha = 1;
    }

    const layout = hudLayout(colX, colW);
    const cx = colX + colW / 2;
    const textMax = colW - 16;

    const overlayOver = ui.screen === 'paused' || ui.screen === 'gameOver';
    if (!isMenuBg && !(overlayOver && layout.mode === 'top')) {
      drawHud(ctx, run, layout);
    }

    const pauseBottom = (): number => {
      const pr = pauseButtonRect(colX, colW, layout.mode === 'top' ? layout.y + layout.h : 4);
      return pr.y + pr.h;
    };
    if (live) {
      const r = pauseButtonRect(colX, colW, layout.mode === 'top' ? layout.y + layout.h : 4);
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = COLORS.lane;
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = COLORS.lane;
      ctx.fillRect(r.x + r.w * 0.32, r.y + r.h * 0.25, r.w * 0.12, r.h * 0.5);
      ctx.fillRect(r.x + r.w * 0.56, r.y + r.h * 0.25, r.w * 0.12, r.h * 0.5);
      ctx.restore();
    }

    if (banner) {
      banner.ttl -= frameSeconds;
      if (banner.ttl <= 0) banner = null;
    }
    if (banner && live) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner.ttl / 0.3);
      ctx.fillStyle = banner.good ? COLORS.good : COLORS.bad;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 16;
      ctx.font = bold(Math.round(colW * 0.075));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(banner.text, cx, cssH * 0.45, textMax);
      ctx.restore();
    }

    if (popup) {
      popup.ttl -= frameSeconds;
      if (popup.ttl <= 0) popup = null;
    }
    if (popup && live) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, popup.ttl / 0.3);
      ctx.fillStyle = popup.good ? COLORS.good : COLORS.bad;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 16;
      ctx.font = bold(Math.round(colW * 0.06));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, cx, cssH * 0.35, textMax);
      ctx.restore();
    }

    if (ui.hint && live) {
      ctx.save();
      ctx.fillStyle = COLORS.text;
      ctx.shadowColor = COLORS.lane;
      ctx.shadowBlur = 12;
      ctx.font = bold(Math.round(colW * 0.055));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const hintTop = pauseBottom() + 8 + colW * 0.04;
      ui.hint.split('\n').forEach((line, i) => {
        ctx.fillText(line, cx, hintTop + i * colW * 0.08, textMax);
      });
      ctx.restore();
    }

    // Overlays and menus.
    const btnPx = Math.round(Math.min(22, colW * 0.05));
    const rects = menuRects(ui.menu.length, colX, colW, cssH, menuTopFraction(ui.screen));
    if (ui.screen === 'title') {
      text(
        en.title.name,
        cx,
        cssH * 0.22,
        textMax,
        Math.round(colW * 0.085),
        COLORS.text,
        COLORS.lane,
        true,
      );
      text(
        en.title.subtitle,
        cx,
        cssH * 0.29,
        textMax,
        Math.round(colW * 0.04),
        COLORS.ship,
        COLORS.ship,
      );
      drawButtons(ui.menu, ui.focus, rects, btnPx);
    } else if (ui.screen === 'settings') {
      text(
        en.settings.title,
        cx,
        cssH * 0.22,
        textMax,
        Math.round(colW * 0.09),
        COLORS.lane,
        COLORS.lane,
        true,
      );
      drawButtons(ui.menu, ui.focus, rects, btnPx);
    } else if (ui.screen === 'paused') {
      ctx.fillStyle = 'rgba(5,6,15,0.78)';
      ctx.fillRect(colX, 0, colW, cssH);
      text(
        en.menu.paused,
        cx,
        cssH * 0.25,
        textMax,
        Math.round(colW * 0.1),
        COLORS.lane,
        COLORS.lane,
        true,
      );
      drawButtons(ui.menu, ui.focus, rects, btnPx);
    } else if (ui.screen === 'gameOver') {
      ctx.fillStyle = 'rgba(5,6,15,0.78)';
      ctx.fillRect(colX, 0, colW, cssH);
      const big = Math.round(colW * 0.06);
      text(
        en.gameOver.title,
        cx,
        cssH * 0.2,
        textMax,
        Math.round(colW * 0.11),
        COLORS.bad,
        COLORS.bad,
        true,
      );
      text(
        `${en.gameOver.score}: ${Math.floor(totalScore(run.score))}`,
        cx,
        cssH * 0.29,
        textMax,
        big,
        COLORS.text,
      );
      text(`${en.gameOver.best}: ${ui.best.best}`, cx, cssH * 0.34, textMax, big, COLORS.text);
      if (ui.best.newBest) {
        text(en.gameOver.newBest, cx, cssH * 0.39, textMax, big, COLORS.good, COLORS.good, true);
      }
      text(
        `${en.gameOver.distance}: ${Math.floor(run.distance)} m`,
        cx,
        cssH * 0.44,
        textMax,
        big,
        COLORS.text,
      );
      text(en.gameOver.retryHint, cx, cssH * 0.54, textMax, Math.round(colW * 0.04), COLORS.lane);
      drawButtons(ui.menu, ui.focus, rects, btnPx);
    }
    ctx.globalAlpha = 1;
  };

  resize();
  return {
    resize,
    draw,
    menuRects: (screen, count) => {
      const { colW, colX } = colGeom();
      return menuRects(count, colX, colW, cssH, menuTopFraction(screen));
    },
    pauseRect: () => {
      const { colW, colX } = colGeom();
      const l = hudLayout(colX, colW);
      return pauseButtonRect(colX, colW, l.mode === 'top' ? l.y + l.h : 4);
    },
  };
};
