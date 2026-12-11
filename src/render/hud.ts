import { CONFIG } from '../game/config';
import { coherenceFraction, isCoherenceLow } from '../game/coherence';
import { hCooldownRemaining, type Run } from '../game/run';
import { multiplierOf, totalScore, type Score } from '../game/score';
import { en } from '../i18n/en';
import { probabilities, type Qubit } from '../quantum/qubit';
import { displayAmplitudes } from './phase';

/** Avoid printing "-0.00". */
const fmt = (x: number): string => {
  const s = Math.abs(x).toFixed(2);
  return x < 0 && s !== '0.00' ? `-${s}` : s;
};

/** `|ψ⟩ = 0.71|0⟩ + 0.71|1⟩`; v1 amplitudes are real. Global phase is normalised away. */
export const formatState = (q: Qubit): string => {
  const [da, db] = displayAmplitudes(q);
  const a = fmt(da.re);
  const b = fmt(db.re);
  const sign = b.startsWith('-') ? '-' : '+';
  return `|ψ⟩ = ${a}|0⟩ ${sign} ${b.replace('-', '')}|1⟩`;
};

/** `Lives ♥♥♡` */
export const formatLives = (lives: number, max: number = CONFIG.lives): string =>
  `${en.hud.lives} ${'♥'.repeat(Math.max(0, lives))}${'♡'.repeat(Math.max(0, max - lives))}`;

export const formatLanePercents = (q: Qubit): readonly [string, string] => {
  const [p0, p1] = probabilities(q);
  return [`${Math.round(p0 * 100)}%`, `${Math.round(p1 * 100)}%`];
};

/** 1 right after H, 0 when ready. */
export const hCooldownFraction = (run: Run): number =>
  hCooldownRemaining(run) / CONFIG.hCooldownSeconds;

/** `Score 1234  x2` */
export const formatScore = (s: Score): string =>
  `${en.hud.score} ${Math.floor(totalScore(s))}  ×${multiplierOf(s)}`;

/** `Pool 120` */
export const formatPool = (s: Score): string => `${en.hud.pool} ${Math.floor(s.pool)}`;

export interface HudLayout {
  /** Side panel on wide screens, top bar on narrow/portrait. */
  readonly mode: 'side' | 'top';
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly fontPx: number;
}

// Rows: score, pool, coherence label+bar, |ψ⟩, lane %, H label+bar, lives.
// The last text row (lives) starts at 10.5·fs and is fs tall; pad top and bottom.
const heightFor = (fontPx: number): number => Math.ceil(fontPx * 11.5 + 18);
// Compact: score|lives row, |ψ⟩ row, two thin bars.
const compactHeightFor = (fontPx: number): number => Math.ceil(fontPx * 2.9 + 24);

export const hudLayout = (colX: number, colW: number): HudLayout => {
  const sideW = Math.min(280, colX - 16);
  if (sideW >= 200) {
    return { mode: 'side', x: colX - sideW - 8, y: 16, w: sideW, h: heightFor(15), fontPx: 15 };
  }
  const fontPx = Math.max(11, Math.min(16, (colW - 16) / 24));
  return { mode: 'top', x: colX + 8, y: 6, w: colW - 16, h: compactHeightFor(fontPx), fontPx };
};

const drawCompactHud = (ctx: CanvasRenderingContext2D, run: Run, l: HudLayout): void => {
  const fs = l.fontPx;
  const pad = 8;
  const inner = l.w - 2 * pad;
  const frac = hCooldownFraction(run);
  const low = isCoherenceLow(run.coherence);
  ctx.fillStyle = '#e8f9ff';
  ctx.font = `${fs}px monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(formatScore(run.score), l.x + pad, l.y + 5, inner * 0.55);
  ctx.fillStyle = '#ff5c7a';
  ctx.textAlign = 'right';
  ctx.fillText(formatLives(run.lives), l.x + l.w - pad, l.y + 5, inner * 0.43);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f9ff';
  ctx.fillText(formatState(run.qubit), l.x + pad, l.y + 5 + fs * 1.4, inner);
  const barH = 4;
  const by = l.y + 5 + fs * 2.8 + 4;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(l.x + pad, by, inner, barH);
  ctx.fillRect(l.x + pad, by + barH + 3, inner, barH);
  ctx.globalAlpha = low ? 0.55 + 0.45 * Math.sin(run.time * 12) ** 2 : 1;
  ctx.fillStyle = low ? '#ff3355' : '#4dff9a';
  ctx.fillRect(l.x + pad, by, inner * coherenceFraction(run.coherence), barH);
  ctx.globalAlpha = 1;
  ctx.fillStyle = frac > 0 ? '#ff3df2' : '#19e6ff';
  ctx.fillRect(l.x + pad, by + barH + 3, inner * (1 - frac), barH);
};

/** Draws the HUD purely from engine state. */
export const drawHud = (ctx: CanvasRenderingContext2D, run: Run, l: HudLayout): void => {
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(5,6,15,0.6)';
  ctx.fillRect(l.x, l.y, l.w, l.h);
  ctx.strokeStyle = '#7a2cff';
  ctx.strokeRect(l.x, l.y, l.w, l.h);
  if (l.mode === 'top') {
    drawCompactHud(ctx, run, l);
    ctx.restore();
    return;
  }
  const [p0, p1] = formatLanePercents(run.qubit);
  const frac = hCooldownFraction(run);
  const fs = l.fontPx;
  ctx.fillStyle = '#e8f9ff';
  ctx.font = `${fs}px monospace`;
  ctx.textBaseline = 'top';
  const pad = 8;
  ctx.fillText(formatScore(run.score), l.x + pad, l.y + pad, l.w - 2 * pad);
  ctx.fillStyle = '#4dff9a';
  ctx.fillText(formatPool(run.score), l.x + pad, l.y + pad + fs * 1.3, l.w - 2 * pad);
  // Coherence bar; pulses (simple alpha sine on game time) below the low threshold.
  const cohY = l.y + pad + fs * 2.7;
  const low = isCoherenceLow(run.coherence);
  ctx.fillStyle = '#e8f9ff';
  ctx.fillText(en.hud.coherence, l.x + pad, cohY);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(l.x + pad, cohY + fs * 1.3, l.w - 2 * pad, 6);
  ctx.globalAlpha = low ? 0.55 + 0.45 * Math.sin(run.time * 12) ** 2 : 1;
  ctx.fillStyle = low ? '#ff3355' : '#4dff9a';
  ctx.fillRect(l.x + pad, cohY + fs * 1.3, (l.w - 2 * pad) * coherenceFraction(run.coherence), 6);
  ctx.globalAlpha = 1;
  // Below the coherence bar (which ends at ~4.0·fs + 6px).
  const top = fs * 4.9;
  ctx.fillStyle = '#e8f9ff';
  ctx.fillText(formatState(run.qubit), l.x + pad, l.y + pad + top, l.w - 2 * pad);
  ctx.fillText(`${en.hud.laneLeft} ${p0}`, l.x + pad, l.y + pad + top + fs * 1.5);
  ctx.textAlign = 'right';
  ctx.fillText(`${en.hud.laneRight} ${p1}`, l.x + l.w - pad, l.y + pad + top + fs * 1.5);
  ctx.textAlign = 'left';
  const barY = l.y + pad + top + fs * 3.2;
  const barW = l.w - 2 * pad;
  ctx.fillStyle = '#19e6ff';
  ctx.fillText(frac > 0 ? en.hud.hCooldown : en.hud.hReady, l.x + pad, barY);
  ctx.fillStyle = '#ff5c7a';
  ctx.fillText(formatLives(run.lives), l.x + pad, barY + fs * 2.4);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(l.x + pad, barY + fs * 1.3, barW, 6);
  ctx.fillStyle = frac > 0 ? '#ff3df2' : '#19e6ff';
  ctx.fillRect(l.x + pad, barY + fs * 1.3, barW * (1 - frac), 6);
  ctx.restore();
};
