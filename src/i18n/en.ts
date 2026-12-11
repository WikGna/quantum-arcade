/** UI strings (English). */
export const en = {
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
    retry: 'Tap / Space to retry',
  },
} as const;
