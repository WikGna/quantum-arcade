import { CONFIG } from '../game/config';
import { laneOf, type Run } from '../game/run';

const COLORS = { bg: '#05060f', lane: '#19e6ff', grid: '#7a2cff', ship: '#ff3df2' };
const LANE_SPACING = 8; // metres between scrolling lines

export interface Renderer {
  resize(): void;
  draw(run: Run, frameSeconds: number): void;
}

export const createRenderer = (canvas: HTMLCanvasElement): Renderer => {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not supported');
  let cssW = 0;
  let cssH = 0;
  let shipLane = 0; // visual lane position 0..1, eased toward the logical lane

  const resize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (run: Run, frameSeconds: number): void => {
    // Portrait column centred in the window.
    const colW = Math.min(cssW, cssH * CONFIG.columnAspect);
    const colX = (cssW - colW) / 2;
    const laneX = [colX + colW * 0.3, colX + colW * 0.7] as const;

    const target = laneOf(run);
    const stepSize = frameSeconds / CONFIG.laneTransitionSeconds;
    shipLane += Math.max(-stepSize, Math.min(stepSize, target - shipLane));
    const shipX = laneX[0] + (laneX[1] - laneX[0]) * shipLane;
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

    // Ship: glowing triangle.
    const s = colW * 0.06;
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 20;
    ctx.fillStyle = COLORS.ship;
    ctx.beginPath();
    ctx.moveTo(shipX, shipY - s * 1.4);
    ctx.lineTo(shipX + s, shipY + s);
    ctx.lineTo(shipX - s, shipY + s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Column edges.
    ctx.strokeStyle = COLORS.grid;
    ctx.globalAlpha = 0.6;
    ctx.strokeRect(colX, 0, colW, cssH);
    ctx.globalAlpha = 1;
  };

  resize();
  return { resize, draw };
};
