import { nextRandom } from '../quantum/rng';
import { CONFIG } from './config';
import { speedAt } from './difficulty';

export type RoadLane = 0 | 1;

interface Positioned {
  /** Track position in metres (compare with Run.distance). */
  readonly distance: number;
}

/** Measurement wall blocking one lane. */
export interface Wall extends Positioned {
  readonly kind: 'wall';
  readonly lane: RoadLane;
}
/** Multiplies the amplitude of one lane by -1 when passed (lane 1: Z, lane 0: -Z). */
export interface PhaseField extends Positioned {
  readonly kind: 'phase';
  readonly lane: RoadLane;
}
/** Spans both lanes; measures X on pass and pays a bonus when the outcome matches. */
export interface Detector extends Positioned {
  readonly kind: 'detector';
  readonly expected: '+' | '-';
}
/** Extra life; collected only by a ship in the basis state of that lane. */
export interface LifePickup extends Positioned {
  readonly kind: 'life';
  readonly lane: RoadLane;
}

export type RoadObject = Wall | PhaseField | Detector | LifePickup;

/** Pure, seeded generator state. */
export interface Spawner {
  /** Distance at which the next object will be placed. */
  readonly nextDistance: number;
  readonly rngState: number;
  /** Earliest distance for the next life pickup. */
  readonly nextLifeAt: number;
}

export const createSpawner = (seed: number): Spawner => ({
  nextDistance: CONFIG.firstWallDistance,
  rngState: seed >>> 0,
  nextLifeAt: CONFIG.lifeInterval,
});

/**
 * Minimum distance between consecutive objects: enough time for HH (H cooldown)
 * plus a reaction margin. Single X / Z always fits; also leaves room to correct phase
 * after a phase field and to prepare |+>/|-> (HH-prep) before a detector.
 */
export const minWallGap = (speed: number): number =>
  speed * (CONFIG.hCooldownSeconds + CONFIG.wallReactionSeconds);

/**
 * Produce all objects whose position is <= `upTo`, strictly increasing in distance with
 * gap >= minWallGap (computed with the speed at the far end, since speed ramps up).
 * `lives` is the player's lives at spawn time: life pickups are only produced below the max.
 * Every slot consumes the same four random draws, so the stream is deterministic per seed.
 */
export const spawnAhead = (
  spawner: Spawner,
  upTo: number,
  speed: number,
  lives: number = CONFIG.lives,
): { readonly objects: readonly RoadObject[]; readonly spawner: Spawner } => {
  const objects: RoadObject[] = [];
  let { nextDistance, rngState, nextLifeAt } = spawner;
  while (nextDistance <= upTo) {
    const [rk, s1] = nextRandom(rngState);
    const [rl, s2] = nextRandom(s1);
    const [re, s3] = nextRandom(s2);
    const [rg, s4] = nextRandom(s3);
    rngState = s4;
    const d = nextDistance;
    const lane: RoadLane = rl < 0.5 ? 0 : 1;
    if (d >= nextLifeAt && lives < CONFIG.lives) {
      objects.push({ kind: 'life', lane, distance: d });
      nextLifeAt = d + CONFIG.lifeInterval;
    } else if (d >= CONFIG.detectorStart && rk < CONFIG.detectorChance) {
      objects.push({ kind: 'detector', expected: re < 0.5 ? '+' : '-', distance: d });
    } else if (d >= CONFIG.phaseFieldStart && rk >= 0.5 && rk < 0.5 + CONFIG.phaseChance) {
      objects.push({ kind: 'phase', lane, distance: d });
    } else {
      objects.push({ kind: 'wall', lane, distance: d });
    }
    const gapSpeed = Math.max(speed, speedAt(d + CONFIG.wallHorizon * 2));
    nextDistance += minWallGap(gapSpeed) + rg * gapSpeed * CONFIG.wallExtraSeconds;
  }
  return { objects, spawner: { nextDistance, rngState, nextLifeAt } };
};
