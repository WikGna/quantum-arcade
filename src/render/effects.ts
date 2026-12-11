/** Which visual effects are allowed; reduce motion removes flashes, shake and heavy particles. */
export interface EffectsConfig {
  readonly shake: boolean;
  readonly flash: boolean;
  readonly trail: boolean;
  /** Particles spawned when a measured-away ghost collapses. */
  readonly collapseParticles: number;
}

export const FULL_EFFECTS: EffectsConfig = {
  shake: true,
  flash: true,
  trail: true,
  collapseParticles: 28,
};
export const REDUCED_EFFECTS: EffectsConfig = {
  shake: false,
  flash: false,
  trail: false,
  collapseParticles: 6,
};

export const effectsFor = (reduceMotion: boolean): EffectsConfig =>
  reduceMotion ? REDUCED_EFFECTS : FULL_EFFECTS;

/** Screen shake offset amplitude (px) for a remaining shake time; 0 when disallowed. */
export const shakeAmplitude = (fx: EffectsConfig, remaining: number, maxPx = 7): number =>
  fx.shake && remaining > 0 ? Math.min(1, remaining / 0.3) * maxPx : 0;
