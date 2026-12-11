import type { Action } from '../game/actions';
import type { GameEvent } from '../game/run';

/** Pure description of the synthesized sounds; engine.ts turns them into WebAudio nodes. */
export type SfxId =
  | 'x'
  | 'h'
  | 'z'
  | 'measure'
  | 'hit'
  | 'perfect'
  | 'detectOk'
  | 'detectMiss'
  | 'life'
  | 'gameOver'
  | 'click';

export type Layer =
  | {
      readonly kind: 'tone';
      readonly wave: OscillatorType;
      /** Start and end frequency in Hz (exponential sweep). */
      readonly f0: number;
      readonly f1: number;
      readonly duration: number;
      readonly gain: number;
      /** Seconds after the sound starts. */
      readonly delay?: number;
      /** Frequency modulation (vibrato / wobble). */
      readonly modHz?: number;
      readonly modDepthHz?: number;
    }
  | {
      readonly kind: 'noise';
      readonly duration: number;
      readonly gain: number;
      readonly delay?: number;
      /** Band-pass centre; omit for raw noise. */
      readonly filterHz?: number;
    };

export const SFX: Readonly<Record<SfxId, readonly Layer[]>> = {
  x: [{ kind: 'tone', wave: 'square', f0: 660, f1: 880, duration: 0.07, gain: 0.12 }],
  h: [
    { kind: 'tone', wave: 'sawtooth', f0: 180, f1: 1400, duration: 0.28, gain: 0.1 },
    { kind: 'noise', duration: 0.28, gain: 0.06, filterHz: 2000 },
  ],
  z: [
    {
      kind: 'tone',
      wave: 'triangle',
      f0: 440,
      f1: 440,
      duration: 0.16,
      gain: 0.16,
      modHz: 40,
      modDepthHz: 60,
    },
  ],
  measure: [
    { kind: 'noise', duration: 0.05, gain: 0.2, filterHz: 3500 },
    { kind: 'tone', wave: 'square', f0: 1800, f1: 1200, duration: 0.03, gain: 0.08 },
  ],
  hit: [
    { kind: 'noise', duration: 0.3, gain: 0.25, filterHz: 500 },
    { kind: 'tone', wave: 'sawtooth', f0: 220, f1: 50, duration: 0.3, gain: 0.2 },
  ],
  perfect: [
    { kind: 'tone', wave: 'sine', f0: 523.25, f1: 523.25, duration: 0.6, gain: 0.1 },
    { kind: 'tone', wave: 'sine', f0: 659.25, f1: 659.25, duration: 0.6, gain: 0.1, delay: 0.04 },
    { kind: 'tone', wave: 'sine', f0: 783.99, f1: 783.99, duration: 0.6, gain: 0.1, delay: 0.08 },
    { kind: 'tone', wave: 'sine', f0: 1046.5, f1: 1046.5, duration: 0.6, gain: 0.08, delay: 0.12 },
  ],
  detectOk: [
    { kind: 'tone', wave: 'square', f0: 880, f1: 880, duration: 0.08, gain: 0.1 },
    { kind: 'tone', wave: 'square', f0: 1320, f1: 1320, duration: 0.14, gain: 0.1, delay: 0.08 },
  ],
  detectMiss: [{ kind: 'tone', wave: 'square', f0: 330, f1: 180, duration: 0.2, gain: 0.1 }],
  life: [
    { kind: 'tone', wave: 'triangle', f0: 523.25, f1: 523.25, duration: 0.1, gain: 0.14 },
    {
      kind: 'tone',
      wave: 'triangle',
      f0: 659.25,
      f1: 659.25,
      duration: 0.1,
      gain: 0.14,
      delay: 0.1,
    },
    {
      kind: 'tone',
      wave: 'triangle',
      f0: 1046.5,
      f1: 1046.5,
      duration: 0.2,
      gain: 0.14,
      delay: 0.2,
    },
  ],
  gameOver: [
    { kind: 'tone', wave: 'sawtooth', f0: 440, f1: 55, duration: 0.9, gain: 0.16 },
    { kind: 'noise', duration: 0.5, gain: 0.1, filterHz: 400 },
  ],
  click: [{ kind: 'tone', wave: 'square', f0: 1000, f1: 700, duration: 0.03, gain: 0.07 }],
};

/** Sounds for one engine event (null when the event is silent). */
export const sfxForEvent = (e: GameEvent): SfxId | null => {
  switch (e.type) {
    case 'measured':
    case 'decohered':
      return 'measure';
    case 'hit':
      return 'hit';
    case 'perfectInterference':
      return 'perfect';
    case 'detected':
      return e.success ? 'detectOk' : 'detectMiss';
    case 'lifeGained':
      return 'life';
    case 'gameOver':
      return 'gameOver';
    default:
      return null;
  }
};

export const sfxForEvents = (events: readonly GameEvent[]): SfxId[] => {
  const out: SfxId[] = [];
  for (const e of events) {
    const id = sfxForEvent(e);
    if (id) out.push(id);
  }
  return out;
};

/** Sound for a player action that actually changed the state. */
export const sfxForAction = (a: Action): SfxId | null =>
  a.type === 'X' ? 'x' : a.type === 'H' ? 'h' : a.type === 'Z' ? 'z' : null;
