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
} as const;
