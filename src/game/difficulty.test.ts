import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { drainRateAt, speedAt } from './difficulty';

describe('difficulty', () => {
  it('speed starts at base, grows monotonically and is capped', () => {
    expect(speedAt(0)).toBe(CONFIG.baseSpeed);
    let prev = 0;
    for (let d = 0; d < 20000; d += 50) {
      const s = speedAt(d);
      expect(s).toBeGreaterThanOrEqual(prev);
      expect(s).toBeLessThanOrEqual(CONFIG.maxSpeed);
      prev = s;
    }
    expect(speedAt(1e6)).toBe(CONFIG.maxSpeed);
  });
  it('drain rate rises with the tiers', () => {
    expect(drainRateAt(0)).toBe(CONFIG.coherenceDrainRate);
    for (const t of CONFIG.drainTiers) {
      expect(drainRateAt(t.from)).toBe(t.rate);
      expect(t.rate).toBeGreaterThan(CONFIG.coherenceDrainRate);
    }
    expect(drainRateAt(1e6)).toBeGreaterThan(drainRateAt(0));
  });
});
