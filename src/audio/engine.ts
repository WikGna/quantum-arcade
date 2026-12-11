import { SFX, type Layer, type SfxId } from './sfx';

export interface Audio {
  /** Create/resume the AudioContext; call from a user gesture. */
  unlock(): void;
  play(id: SfxId): void;
}

type Ctor = typeof AudioContext;

/** WebAudio synthesis only. `isEnabled` is read on every play (settings can change at runtime). */
export const createAudio = (isEnabled: () => boolean): Audio => {
  let ctx: AudioContext | null = null;
  let noise: AudioBuffer | null = null;

  const unlock = (): void => {
    try {
      if (!ctx) {
        const C: Ctor | undefined =
          globalThis.AudioContext ??
          (globalThis as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
        if (!C) return;
        ctx = new C();
      }
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      ctx = null;
    }
  };

  const noiseBuffer = (c: AudioContext): AudioBuffer => {
    if (!noise) {
      noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noise;
  };

  const play1 = (c: AudioContext, l: Layer, t0: number): void => {
    const t = t0 + (l.delay ?? 0);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(l.gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + l.duration);
    g.connect(c.destination);
    if (l.kind === 'tone') {
      const o = c.createOscillator();
      o.type = l.wave;
      o.frequency.setValueAtTime(l.f0, t);
      if (l.f1 !== l.f0) o.frequency.exponentialRampToValueAtTime(l.f1, t + l.duration);
      if (l.modHz && l.modDepthHz) {
        const lfo = c.createOscillator();
        const depth = c.createGain();
        lfo.frequency.value = l.modHz;
        depth.gain.value = l.modDepthHz;
        lfo.connect(depth).connect(o.frequency);
        lfo.start(t);
        lfo.stop(t + l.duration + 0.02);
      }
      o.connect(g);
      o.start(t);
      o.stop(t + l.duration + 0.02);
    } else {
      const s = c.createBufferSource();
      s.buffer = noiseBuffer(c);
      if (l.filterHz) {
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = l.filterHz;
        s.connect(f).connect(g);
      } else {
        s.connect(g);
      }
      s.start(t);
      s.stop(t + Math.min(l.duration + 0.02, 0.5));
    }
  };

  const play = (id: SfxId): void => {
    if (!ctx || ctx.state !== 'running' || !isEnabled()) return;
    const t0 = ctx.currentTime;
    for (const layer of SFX[id]) play1(ctx, layer, t0);
  };

  return { unlock, play };
};
