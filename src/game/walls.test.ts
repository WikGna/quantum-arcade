import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { createSpawner, minWallGap, spawnAhead, type Wall } from './walls';

describe('wall generator', () => {
  const minutes = 10;
  const metres = CONFIG.baseSpeed * 60 * minutes;

  it.each([1, 2, 3, 42, 1234, 99999, 2 ** 31])(
    'seed %i: every wall pair is passable over 10 min',
    (seed) => {
      const walls: Wall[] = [];
      let sp = createSpawner(seed);
      // Advance in small chunks like the game does.
      for (let d = 0; d <= metres; d += 0.5) {
        const r = spawnAhead(sp, d, CONFIG.baseSpeed);
        sp = r.spawner;
        walls.push(...r.walls);
      }
      expect(walls.length).toBeGreaterThan(100);
      const need = minWallGap(CONFIG.baseSpeed);
      // Needs time for X, or for HH (cooldown 0.5 s) plus a reaction margin.
      expect(need / CONFIG.baseSpeed).toBeGreaterThanOrEqual(CONFIG.hCooldownSeconds + 0.3);
      for (let i = 1; i < walls.length; i++) {
        const a = walls[i - 1] as Wall;
        const b = walls[i] as Wall;
        // Strictly ordered: never two walls (so never both lanes) at the same position.
        expect(b.distance).toBeGreaterThan(a.distance);
        expect(b.distance - a.distance).toBeGreaterThanOrEqual(need - 1e-9);
      }
      expect(walls.some((w) => w.lane === 0)).toBe(true);
      expect(walls.some((w) => w.lane === 1)).toBe(true);
    },
  );

  it('is deterministic per seed and differs between seeds', () => {
    const gen = (seed: number): readonly Wall[] =>
      spawnAhead(createSpawner(seed), 500, CONFIG.baseSpeed).walls;
    expect(gen(5)).toEqual(gen(5));
    expect(gen(5)).not.toEqual(gen(6));
  });

  it('gap scales with speed', () => {
    expect(minWallGap(24)).toBeCloseTo(2 * minWallGap(12), 9);
  });
});
