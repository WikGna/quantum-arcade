import { describe, expect, it } from 'vitest';
import { effectsFor, shakeAmplitude } from './effects';

describe('reduce motion gating', () => {
  it('full effects when off', () => {
    const fx = effectsFor(false);
    expect(fx.shake && fx.flash && fx.trail).toBe(true);
    expect(shakeAmplitude(fx, 0.3)).toBeGreaterThan(0);
  });
  it('no shake, flash or trail when on; collapse particles are light', () => {
    const fx = effectsFor(true);
    expect(fx.shake).toBe(false);
    expect(fx.flash).toBe(false);
    expect(fx.trail).toBe(false);
    expect(fx.collapseParticles).toBeLessThan(effectsFor(false).collapseParticles);
    expect(shakeAmplitude(fx, 0.3)).toBe(0);
  });
  it('shake decays to zero', () => {
    const fx = effectsFor(false);
    expect(shakeAmplitude(fx, 0.1)).toBeLessThan(shakeAmplitude(fx, 0.3));
    expect(shakeAmplitude(fx, 0)).toBe(0);
  });
});
