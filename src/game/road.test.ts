import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { speedAt } from './difficulty';
import { createSpawner, minWallGap, spawnAhead, type RoadObject, type Spawner } from './road';

/** Generate objects like the game does: small distance chunks, speed from the ramp. */
const generate = (seed: number, metres: number, lives: number = CONFIG.lives): RoadObject[] => {
  const out: RoadObject[] = [];
  let sp: Spawner = createSpawner(seed);
  for (let d = 0; d <= metres; d += 0.5) {
    const r = spawnAhead(sp, d + CONFIG.wallHorizon, speedAt(d), lives);
    sp = r.spawner;
    out.push(...r.objects);
  }
  return out;
};

describe('road generator', () => {
  const metres = CONFIG.maxSpeed * 60 * 10;

  it.each([1, 2, 3, 42, 1234, 99999, 2 ** 31])(
    'seed %i: consecutive objects leave time to react over 10 min',
    (seed) => {
      const objs = generate(seed, metres, 2);
      expect(objs.length).toBeGreaterThan(100);
      // Needs time for X/Z, or for HH (cooldown 0.5 s) plus a reaction margin.
      expect(minWallGap(1)).toBeGreaterThanOrEqual(CONFIG.hCooldownSeconds + 0.3);
      for (let i = 1; i < objs.length; i++) {
        const a = objs[i - 1] as RoadObject;
        const b = objs[i] as RoadObject;
        expect(b.distance).toBeGreaterThan(a.distance);
        // Time to travel the gap at the (monotone) speed ramp, measured at the far object.
        const seconds = (b.distance - a.distance) / speedAt(b.distance);
        expect(seconds).toBeGreaterThanOrEqual(CONFIG.hCooldownSeconds + 0.3);
        // Only walls hurt: a wall is never at the same position as another object.
      }
      const kinds = new Set(objs.map((o) => o.kind));
      expect(kinds).toEqual(new Set(['wall', 'phase', 'detector', 'life']));
      const walls = objs.filter((o) => o.kind === 'wall');
      expect(walls.some((w) => w.lane === 0)).toBe(true);
      expect(walls.some((w) => w.lane === 1)).toBe(true);
    },
  );

  it.each([1, 7, 2024])('seed %i: objects never appear before their thresholds', (seed) => {
    const objs = generate(seed, 8000, 1);
    for (const o of objs) {
      if (o.kind === 'phase') expect(o.distance).toBeGreaterThanOrEqual(CONFIG.phaseFieldStart);
      if (o.kind === 'detector') expect(o.distance).toBeGreaterThanOrEqual(CONFIG.detectorStart);
      if (o.kind === 'life') expect(o.distance).toBeGreaterThanOrEqual(CONFIG.lifeInterval);
    }
    expect(objs.some((o) => o.kind === 'phase')).toBe(true);
    expect(objs.some((o) => o.kind === 'detector')).toBe(true);
    expect(objs.filter((o) => o.kind === 'life').length).toBeGreaterThanOrEqual(3);
  });

  it('life pickups come roughly every lifeInterval metres', () => {
    const lives = generate(3, 10000, 1).filter((o) => o.kind === 'life');
    for (let i = 1; i < lives.length; i++) {
      const gap = (lives[i] as RoadObject).distance - (lives[i - 1] as RoadObject).distance;
      expect(gap).toBeGreaterThanOrEqual(CONFIG.lifeInterval);
    }
  });

  it('never spawns a life pickup at full lives', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      expect(generate(seed, 10000, CONFIG.lives).some((o) => o.kind === 'life')).toBe(false);
    }
  });

  it('is deterministic per seed and differs between seeds', () => {
    const gen = (seed: number): readonly RoadObject[] =>
      spawnAhead(createSpawner(seed), 500, CONFIG.baseSpeed).objects;
    expect(gen(5)).toEqual(gen(5));
    expect(gen(5)).not.toEqual(gen(6));
  });

  it('gap scales with speed', () => {
    expect(minWallGap(24)).toBeCloseTo(2 * minWallGap(12), 9);
  });
});
