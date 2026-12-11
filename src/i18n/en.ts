/** UI strings (English). All user-visible text lives here (and only here). */
export const en = {
  title: { name: 'SUPERPOSITION RUNNER', subtitle: 'be in two lanes at once' },
  menu: {
    play: 'Play',
    tutorial: 'Tutorial',
    settings: 'Settings',
    resume: 'Resume',
    restart: 'Restart',
    title: 'Title',
    retry: 'Retry',
    back: 'Back',
    pause: 'II',
    paused: 'PAUSED',
  },
  settings: {
    title: 'SETTINGS',
    sound: 'Sound: {state}',
    reduceMotion: 'Reduce motion: {state}',
    on: 'ON',
    off: 'OFF',
  },
  hud: {
    laneLeft: '|0⟩ left',
    laneRight: '|1⟩ right',
    hReady: 'H ready',
    hCooldown: 'H cooling',
    lives: 'Lives',
    score: 'Score',
    pool: 'Pool',
    coherence: 'Coherence',
  },
  zones: { h: 'H', z: 'Z' },
  phase: { plus: '+', minus: '−' },
  measure: {
    survived: 'SURVIVED',
    hit: 'HIT',
    result: '{p}% → {outcome}',
    tutorialHit: '{p}% → HIT (no damage in tutorial)',
  },
  road: { phase: 'φ', plus: '|+⟩', minus: '|−⟩', life: '+1' },
  detect: { detected: 'DETECTED', missed: 'MISSED', life: '+1 LIFE' },
  perfect: { title: 'PERFECT INTERFERENCE', decohered: 'DECOHERED' },
  gameOver: {
    title: 'GAME OVER',
    distance: 'Distance',
    score: 'Score',
    best: 'Best',
    newBest: 'NEW BEST',
    retryHint: 'Tap anywhere / Space to retry',
  },
  tutorial: {
    lane: 'Swipe / ← → to switch lanes (X)',
    hadamard: 'Tap left / A: Hadamard',
    measure: 'You are in both lanes!\nWall in superposition:\n50% - measurement!',
    interference: 'H twice = back for sure\nTap H, wait, tap H',
    hzh: 'H, Z, H = switch lane for sure\nTap H, Z, H (no swipe!)',
    complete: 'Tutorial complete!',
  },
} as const;

/** Widen literal types to `string` recursively: the shape every translation must match. */
type Widen<T> = T extends string ? string : { readonly [K in keyof T]: Widen<T[K]> };
export type Strings = Widen<typeof en>;
