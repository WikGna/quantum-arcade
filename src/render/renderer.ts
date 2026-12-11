import { CONFIG } from '../game/config';
import { isInvulnerable, type GameEvent, type Run } from '../game/run';
import { en } from '../i18n/en';
import { probabilities } from '../quantum/qubit';
import { phaseColor, phaseSymbol } from './phase';
import { totalScore } from '../game/score';
import { drawHud, hudLayout } from './hud';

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
};
/** Vertical position (fraction of height) of the game over Tutorial button. */
export const GAME_OVER_TUTORIAL_Y = 0.8;
const LANE_SPACING = 8; // metres between scrolling lines

/** High score info for the game over screen (storage lives in main.ts). */
export interface BestInfo {
  readonly best: number;
  readonly newBest: boolean;
}

export interface Renderer {
  resize(): void;
  draw(
    run: Run,
    frameSeconds: number,
    events?: readonly GameEvent[],
    best?: BestInfo,
    /** Tutorial hint text (lines separated by \n), drawn near the top of the play column. */
    hint?: string,
  ): void;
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

  const resize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (
    run: Run,
    frameSeconds: number,
    events: readonly GameEvent[] = [],
    bestInfo: BestInfo = { best: 0, newBest: false },
    hint?: string,
  ): void => {
    for (const e of events) {
      if (e.type === 'perfectInterference') {
        popup = {
          text: `${en.perfect.title} +${Math.round(e.bonus)}`,
          good: true,
          ttl: POPUP_SECONDS,
        };
      } else if (e.type === 'decohered') {
        popup = { text: en.perfect.decohered, good: false, ttl: POPUP_SECONDS };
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
        const msg = e.survived ? en.measure.survived : en.measure.hit;
        banner = {
          text: `${Math.round(e.p * 100)}% → ${msg}`,
          good: e.survived,
          ttl: BANNER_SECONDS,
        };
      }
    }
    // Portrait column centred in the window.
    const colW = Math.min(cssW, cssH * CONFIG.columnAspect);
    const colX = (cssW - colW) / 2;
    const laneX = [colX + colW * 0.3, colX + colW * 0.7] as const;

    const target = probabilities(run.qubit);
    const stepSize = frameSeconds / CONFIG.laneTransitionSeconds;
    for (const i of [0, 1] as const) {
      ghost[i] += Math.max(-stepSize, Math.min(stepSize, target[i] - ghost[i]));
    }
    const shipY = cssH * 0.78;

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(colX, 0, colW, cssH);
    ctx.clip();

    // Scrolling cross lines convey motion.
    const pxPerMetre = cssH / 40;
    const offset = (run.distance % LANE_SPACING) * pxPerMetre;
    ctx.strokeStyle = COLORS.grid;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    for (let y = -LANE_SPACING * pxPerMetre + offset; y < cssH; y += LANE_SPACING * pxPerMetre) {
      ctx.beginPath();
      ctx.moveTo(colX, y);
      ctx.lineTo(colX + colW, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Neon lanes.
    ctx.strokeStyle = COLORS.lane;
    ctx.shadowColor = COLORS.lane;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    for (const x of laneX) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, cssH);
      ctx.stroke();
    }

    // Road objects: walls, phase fields, detector gates, life pickups.
    const wallW = colW * 0.34;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const o of run.objects) {
      const y = shipY - (o.distance - run.distance) * pxPerMetre;
      if (y < -40 || y > cssH + 40) continue;
      switch (o.kind) {
        case 'wall':
          ctx.fillStyle = COLORS.wall;
          ctx.shadowColor = COLORS.wall;
          ctx.shadowBlur = 18;
          ctx.fillRect(laneX[o.lane] - wallW / 2, y - 10, wallW, 20);
          break;
        case 'phase': {
          // Translucent band over the lane with a phi symbol.
          ctx.shadowColor = COLORS.phase;
          ctx.shadowBlur = 14;
          ctx.fillStyle = COLORS.phase;
          ctx.globalAlpha = 0.3;
          ctx.fillRect(laneX[o.lane] - wallW / 2, y - 18, wallW, 36);
          ctx.globalAlpha = 1;
          ctx.shadowBlur = 0;
          ctx.font = `bold ${Math.round(colW * 0.07)}px monospace`;
          ctx.fillText(en.road.phase, laneX[o.lane], y);
          break;
        }
        case 'detector': {
          // Gate across both lanes with the expected outcome.
          ctx.shadowColor = COLORS.detector;
          ctx.shadowBlur = 16;
          ctx.strokeStyle = COLORS.detector;
          ctx.lineWidth = 4;
          ctx.strokeRect(colX + colW * 0.06, y - 14, colW * 0.88, 28);
          ctx.shadowBlur = 0;
          ctx.fillStyle = COLORS.detector;
          ctx.font = `bold ${Math.round(colW * 0.07)}px monospace`;
          ctx.fillText(o.expected === '+' ? en.road.plus : en.road.minus, colX + colW / 2, y);
          break;
        }
        case 'life': {
          ctx.shadowColor = COLORS.life;
          ctx.shadowBlur = 16;
          ctx.fillStyle = COLORS.life;
          ctx.beginPath();
          ctx.arc(laneX[o.lane], y, colW * 0.04, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = COLORS.bg;
          ctx.font = `bold ${Math.round(colW * 0.04)}px monospace`;
          ctx.fillText(en.road.life, laneX[o.lane], y);
          break;
        }
      }
    }
    ctx.lineWidth = 3;

    // Ghosts: glowing triangle per lane, alpha ~ probability.
    const s = colW * 0.06;
    const blinkOff = isInvulnerable(run) && Math.floor(run.invulnerable * 10) % 2 === 0;
    for (const i of [0, 1] as const) {
      const a = ghost[i];
      if (a < 0.01 || blinkOff) continue;
      const x = laneX[i];
      const amp = i === 0 ? run.qubit.alpha : run.qubit.beta;
      const color = phaseColor(amp);
      ctx.shadowColor = color;
      ctx.shadowBlur = 20;
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.min(1, a);
      ctx.beginPath();
      ctx.moveTo(x, shipY - s * 1.4);
      ctx.lineTo(x + s, shipY + s);
      ctx.lineTo(x - s, shipY + s);
      ctx.closePath();
      ctx.fill();
      // Sign symbol (readable without colour): dark glyph on the ghost.
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.bg;
      ctx.font = `bold ${Math.round(s * 1.5)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(phaseSymbol(amp), x, shipY + s * 0.2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Tap-zone hints: left half = H, right half = Z.
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#e8f9ff';
    ctx.font = `bold ${Math.round(colW * 0.07)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hintY = cssH * (1 - CONFIG.tapZoneFraction / 2);
    ctx.fillText(en.zones.h, colX + colW * 0.25, hintY);
    ctx.fillText(en.zones.z, colX + colW * 0.75, hintY);
    ctx.restore();

    // Column edges.
    ctx.strokeStyle = COLORS.grid;
    ctx.globalAlpha = 0.6;
    ctx.strokeRect(colX, 0, colW, cssH);
    ctx.globalAlpha = 1;

    drawHud(ctx, run, hudLayout(colX, colW));

    if (banner) {
      banner.ttl -= frameSeconds;
      if (banner.ttl <= 0) banner = null;
    }
    if (banner) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner.ttl / 0.3);
      ctx.fillStyle = banner.good ? COLORS.good : COLORS.bad;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 16;
      ctx.font = `bold ${Math.round(colW * 0.075)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(banner.text, colX + colW / 2, cssH * 0.45, colW - 16);
      ctx.restore();
    }

    if (popup) {
      popup.ttl -= frameSeconds;
      if (popup.ttl <= 0) popup = null;
    }
    if (popup) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, popup.ttl / 0.3);
      ctx.fillStyle = popup.good ? COLORS.good : COLORS.bad;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 16;
      ctx.font = `bold ${Math.round(colW * 0.06)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, colX + colW / 2, cssH * 0.35, colW - 16);
      ctx.restore();
    }

    if (hint) {
      ctx.save();
      ctx.fillStyle = '#e8f9ff';
      ctx.shadowColor = COLORS.lane;
      ctx.shadowBlur = 12;
      ctx.font = `bold ${Math.round(colW * 0.055)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      hint.split('\n').forEach((line, i) => {
        ctx.fillText(line, colX + colW / 2, cssH * 0.22 + i * colW * 0.08, colW - 16);
      });
      ctx.restore();
    }

    if (run.status === 'gameOver') {
      ctx.save();
      ctx.fillStyle = 'rgba(5,6,15,0.78)';
      ctx.fillRect(colX, 0, colW, cssH);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = COLORS.bad;
      ctx.shadowBlur = 20;
      ctx.fillStyle = COLORS.bad;
      ctx.font = `bold ${Math.round(colW * 0.11)}px monospace`;
      ctx.fillText(en.gameOver.title, colX + colW / 2, cssH * 0.38, colW - 16);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e8f9ff';
      ctx.font = `${Math.round(colW * 0.06)}px monospace`;
      const cx = colX + colW / 2;
      ctx.fillText(
        `${en.gameOver.score}: ${Math.floor(totalScore(run.score))}`,
        cx,
        cssH * 0.46,
        colW - 16,
      );
      ctx.fillText(`${en.gameOver.best}: ${bestInfo.best}`, cx, cssH * 0.52, colW - 16);
      if (bestInfo.newBest) {
        ctx.fillStyle = COLORS.good;
        ctx.fillText(en.gameOver.newBest, cx, cssH * 0.58, colW - 16);
        ctx.fillStyle = '#e8f9ff';
      }
      ctx.fillText(
        `${en.gameOver.distance}: ${Math.floor(run.distance)} m`,
        cx,
        cssH * 0.64,
        colW - 16,
      );
      ctx.fillStyle = COLORS.lane;
      ctx.fillText(en.gameOver.retry, cx, cssH * 0.72, colW - 16);
      ctx.fillText(en.gameOver.tutorial, cx, cssH * GAME_OVER_TUTORIAL_Y, colW - 16);
      ctx.restore();
    }
  };

  resize();
  return { resize, draw };
};
