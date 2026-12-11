import { CONFIG } from './config';

export interface Loop {
  /** Feed real elapsed seconds; runs as many fixed steps as fit. Returns steps run. */
  advance(frameSeconds: number): number;
  /** Fraction (0..1) of a step left in the accumulator, for render interpolation. */
  readonly alpha: number;
}

export const createLoop = (
  step: (dt: number) => void,
  stepHz: number = CONFIG.stepHz,
  maxFrameSeconds: number = CONFIG.maxFrameSeconds,
): Loop => {
  const dt = 1 / stepHz;
  let acc = 0;
  return {
    advance(frameSeconds) {
      acc += Math.min(Math.max(frameSeconds, 0), maxFrameSeconds);
      let n = 0;
      while (acc >= dt - 1e-12) {
        step(dt);
        acc -= dt;
        n++;
      }
      return n;
    },
    get alpha() {
      return Math.max(acc, 0) / dt;
    },
  };
};
