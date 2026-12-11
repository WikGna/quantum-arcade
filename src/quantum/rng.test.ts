import { describe, expect, it } from 'vitest';
import { createRng, nextRandom } from './rng';

describe('rng', () => {
  it('is deterministic per seed and in [0,1)', () => {
    const a = createRng(123);
    const b = createRng(123);
    for (let i = 0; i < 1000; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });
  it('pure nextRandom matches the stateful generator', () => {
    const r = createRng(7);
    let s = 7;
    for (let i = 0; i < 50; i++) {
      const [v, ns] = nextRandom(s);
      s = ns;
      expect(v).toBe(r.next());
    }
    expect(r.state).toBe(s);
  });
});
