/** Source of uniform random numbers in [0, 1). */
export interface Rng {
  next(): number;
}

/** An Rng whose internal state can be read back (to store it in immutable game state). */
export interface StatefulRng extends Rng {
  readonly state: number;
}

const INC = 0x6d2b79f5;

/** Pure mulberry32 step: (state) -> [value in [0,1), next state]. */
export const nextRandom = (state: number): readonly [number, number] => {
  const s = (state + INC) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
};

/** Seeded mulberry32 generator; `state` can be fed back into `createRng` or `nextRandom`. */
export const createRng = (seed: number): StatefulRng => {
  let state = seed >>> 0;
  return {
    get state() {
      return state;
    },
    next() {
      const [v, s] = nextRandom(state);
      state = s;
      return v;
    },
  };
};
