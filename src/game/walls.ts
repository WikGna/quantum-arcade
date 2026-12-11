import { nextRandom } from '../quantum/rng';
import { CONFIG } from './config';

export type WallLane = 0 | 1;

/** A measurement wall blocking one lane at a given distance along the track. */
export interface Wall {
  readonly lane: WallLane;
  /** Track position in metres (compare with Run.distance). */
  readonly distance: number;
}

/** Pure, seeded generator state. */
export interface Spawner {
  /** Distance at which the next wall will be placed. */
  readonly nextDistance: number;
  readonly rngState: number;
}

export const createSpawner = (seed: number): Spawner => ({
  nextDistance: CONFIG.firstWallDistance,
  rngState: seed >>> 0,
});

/**
 * Minimum distance between consecutive walls: enough time for HH (H cooldown)
 * plus a reaction margin. Single X always fits.
 */
export const minWallGap = (speed: number): number =>
  speed * (CONFIG.hCooldownSeconds + CONFIG.wallReactionSeconds);

/**
 * Produce all walls whose position is <= `upTo`. Walls are strictly increasing in
 * distance with gap >= minWallGap, hence never two walls (never both lanes) at one position.
 */
export const spawnAhead = (
  spawner: Spawner,
  upTo: number,
  speed: number,
): { readonly walls: readonly Wall[]; readonly spawner: Spawner } => {
  const walls: Wall[] = [];
  let { nextDistance, rngState } = spawner;
  while (nextDistance <= upTo) {
    const [rl, s1] = nextRandom(rngState);
    const [rg, s2] = nextRandom(s1);
    rngState = s2;
    walls.push({ lane: rl < 0.5 ? 0 : 1, distance: nextDistance });
    nextDistance += minWallGap(speed) + rg * speed * CONFIG.wallExtraSeconds;
  }
  return { walls, spawner: { nextDistance, rngState } };
};
