/** Tunable gameplay numbers. */
export const CONFIG = {
  /** Fixed logic rate (Hz). */
  stepHz: 120,
  /** Max real time consumed per frame (s); avoids spiral of death after tab pause. */
  maxFrameSeconds: 0.25,
  /** Forward speed in metres per second. */
  baseSpeed: 12,
  /** Duration of the purely visual lane-change animation (s). */
  laneTransitionSeconds: 0.1,
  /** Seconds of run time before H can be used again. */
  hCooldownSeconds: 0.5,
  /** Horizontal swipe distance (px) that fires X. */
  swipeThresholdPx: 30,
  /** Fraction of screen height (from the bottom) that forms the tap zone. */
  tapZoneFraction: 0.35,
  /** Max pointer travel (px) for a press to count as a tap. */
  tapMaxMovePx: 10,
  /** Max logical width/height ratio of the portrait column. */
  columnAspect: 9 / 16,
  /** Starting lives. */
  lives: 3,
  /** Invulnerability after a hit (s). */
  invulnerableSeconds: 1.5,
  /** Real-time length of the measurement slow-mo (s). */
  slowMoSeconds: 0.4,
  /** Game-time factor during slow-mo. */
  slowMoScale: 0.3,
  /** Distance of the first wall (m). */
  firstWallDistance: 40,
  /** Walls are spawned this far ahead of the ship (m). */
  wallHorizon: 60,
  /** Spare reaction time on top of the H cooldown in the minimum wall gap (s). */
  wallReactionSeconds: 0.4,
  /** Extra random gap, up to this many seconds of travel, on top of the minimum. */
  wallExtraSeconds: 1.6,
  /** Seconds after game over before a restart is accepted (avoids accidental taps). */
  restartDelaySeconds: 0.4,
  /** Continuous superposition (game s) before the multiplier becomes x2. */
  multiplier2Seconds: 1.5,
  /** Continuous superposition (game s) before the multiplier becomes x4. */
  multiplier4Seconds: 3,
  /** Perfect interference bonus, multiplied by the current multiplier. */
  perfectBonus: 100,
  /** Coherence capacity (game s of superposition). */
  coherenceMax: 4,
  /** Base coherence drained per game second in superposition (tier 0). */
  coherenceDrainRate: 1,
  /** Higher drain rates from a given distance (m); ascending. */
  drainTiers: [
    { from: 1500, rate: 1.25 },
    { from: 3000, rate: 1.5 },
    { from: 5000, rate: 1.8 },
  ],
  /** Speed cap (m/s) and acceleration per metre travelled. */
  maxSpeed: 20,
  speedPerMetre: 0.003,
  /** Phase fields appear from this distance (m). */
  phaseFieldStart: 500,
  /** Detectors appear from this distance (m). */
  detectorStart: 1200,
  /** Approximate distance between life pickups (m); only spawned below max lives. */
  lifeInterval: 1000,
  /** Chance an eligible slot becomes a detector / a phase field (disjoint roll ranges). */
  detectorChance: 0.18,
  phaseChance: 0.28,
  /** Detector hit bonus, multiplied by the current multiplier. */
  detectorBonus: 500,
  /** Coherence regenerated per game second in a basis state. */
  coherenceRegenRate: 1,
  /** Coherence bar pulses below this fraction. */
  coherenceLowFraction: 0.25,
} as const;
