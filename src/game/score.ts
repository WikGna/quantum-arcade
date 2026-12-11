import { CONFIG } from './config';

/** Score state: `banked` is safe, `pool` is at risk until banked by a gate exit. */
export interface Score {
  readonly banked: number;
  readonly pool: number;
  /** Continuous game seconds spent in superposition (drives the multiplier). */
  readonly superTime: number;
}

export const createScore = (): Score => ({ banked: 0, pool: 0, superTime: 0 });

export type Multiplier = 1 | 2 | 4;

export const multiplierOf = (s: Score): Multiplier =>
  s.superTime >= CONFIG.multiplier4Seconds ? 4 : s.superTime >= CONFIG.multiplier2Seconds ? 2 : 1;

export const totalScore = (s: Score): number => s.banked + s.pool;

/**
 * Earn `metres` of distance during `gdt` game seconds. In superposition the points go to the
 * pool at the multiplier; otherwise straight to `banked` at x1 and the timer resets.
 */
export const earnDistance = (s: Score, metres: number, gdt: number, inSuper: boolean): Score => {
  if (!inSuper) return { ...s, banked: s.banked + metres, superTime: 0 };
  const superTime = s.superTime + gdt;
  const m = multiplierOf({ ...s, superTime });
  return { ...s, pool: s.pool + metres * m, superTime };
};

/** Gate exit to a basis state: bank the pool plus bonus; reset multiplier. */
export const bankPerfect = (s: Score): { score: Score; bonus: number; banked: number } => {
  const bonus = CONFIG.perfectBonus * multiplierOf(s);
  const banked = s.pool + bonus;
  return { score: { banked: s.banked + banked, pool: 0, superTime: 0 }, bonus, banked };
};

/** Measurement (wall or decoherence): the pool is lost; multiplier resets. */
export const burnPool = (s: Score): { score: Score; lost: number } => ({
  score: { banked: s.banked, pool: 0, superTime: 0 },
  lost: s.pool,
});

/** Add points straight to `banked` (e.g. a detector bonus); the pool and multiplier are untouched. */
export const addBanked = (s: Score, points: number): Score => ({ ...s, banked: s.banked + points });
