import { CONFIG } from './config';

/** Forward speed (m/s) at a given distance: ramps linearly up to a cap. */
export const speedAt = (distance: number): number =>
  Math.min(CONFIG.maxSpeed, CONFIG.baseSpeed + Math.max(0, distance) * CONFIG.speedPerMetre);

/** Coherence drain rate (per game second in superposition) for the tier reached at `distance`. */
export const drainRateAt = (distance: number): number => {
  let rate: number = CONFIG.coherenceDrainRate;
  for (const tier of CONFIG.drainTiers) if (distance >= tier.from) rate = tier.rate;
  return rate;
};
