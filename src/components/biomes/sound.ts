import { live } from '@/components/jungle/timeOfDay';
import type { Layer } from '@/game/audio/mix';
import { CALLS_PER_SECOND, layerCall, makeLoop, type Loop } from '@/game/audio/synth';

/** A biome's sound: how loud each layer of the game's synth is by day and at night. */
export interface BiomeSound {
  day: Partial<Record<Layer, number>>;
  night: Partial<Record<Layer, number>>;
  /** The biome's own calls (a woodpecker, a lark...): how often a second, by day and at night. */
  calls?: readonly { play: Call; day: number; night: number }[];
}

export type Call = (ctx: AudioContext, out: AudioNode, volume: number) => void;

let noise: AudioBuffer | null = null;
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = b;
  return b;
}

/** A short knock of noise through a band (wood, a stone, a drop). */
export function knock(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  freq: number,
  volume: number,
  length = 0.03,
) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  s.connect(f).connect(g).connect(out);
  s.start(at, Math.random() * 0.5);
  s.stop(at + length + 0.02);
}

/** A woodpecker drumming on a trunk far off: a quick roll of knocks, fading. */
export const woodpecker: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.02;
  const n = 10 + Math.floor(Math.random() * 8);
  const freq = 900 + Math.random() * 500;
  for (let i = 0; i < n; i++)
    knock(ctx, out, t + i * 0.055, freq, volume * 0.5 * (1 - (i / n) * 0.6));
};

/**
 * The scene's sound, made from the game's WebAudio synth (no files). It starts on the first
 * click or key (browsers allow sound only then) and is switched with the 🔊 button.
 */
export class SoundScape {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private loops = new Map<Layer, Loop>();
  on = true;

  constructor(private readonly sound: BiomeSound) {}

  private level(layer: Layer): number {
    const d = this.sound.day[layer] ?? 0;
    const n = this.sound.night[layer] ?? 0;
    return d + (n - d) * live.night;
  }

  /** Called from a click or key: makes the sound (once) and lets it play. */
  wake(): void {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const out = ctx.createGain();
      out.gain.value = 0.8;
      out.connect(ctx.destination);
      const layers = new Set([...Object.keys(this.sound.day), ...Object.keys(this.sound.night)]);
      for (const l of layers as Set<Layer>) {
        const loop = makeLoop(ctx, l, out);
        if (loop) this.loops.set(l, loop);
      }
      this.ctx = ctx;
      this.out = out;
    }
    if (this.on) void this.ctx.resume();
  }

  setOn(on: boolean): void {
    this.on = on;
    if (!this.ctx) return;
    if (on) void this.ctx.resume();
    else void this.ctx.suspend();
  }

  update(dt: number): void {
    const ctx = this.ctx;
    const out = this.out;
    if (!ctx || !out || ctx.state !== 'running') return;
    for (const [layer, loop] of this.loops) {
      loop.gain.gain.setTargetAtTime(this.level(layer), ctx.currentTime, 0.8);
    }
    for (const [layer, rate] of Object.entries(CALLS_PER_SECOND) as [Layer, number][]) {
      const v = this.level(layer);
      if (v > 0.01 && Math.random() < rate * v * dt) layerCall(ctx, out, layer, 0.6 + v);
    }
    for (const c of this.sound.calls ?? []) {
      const rate = c.day + (c.night - c.day) * live.night;
      if (Math.random() < rate * dt) c.play(ctx, out, 0.8);
    }
  }

  /** A one-off sound now (a showcase's axe, a falling tree...), if the sound is on. */
  play(call: Call, volume = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.out || ctx.state !== 'running') return;
    call(ctx, this.out, volume);
  }

  dispose(): void {
    for (const l of this.loops.values()) l.stop();
    this.loops.clear();
    void this.ctx?.close();
    this.ctx = null;
  }
}

/** A lark high up: a long quick warble of high notes going up and down. */
export const lark: Call = (ctx, out, volume) => {
  const t0 = ctx.currentTime + 0.02;
  const n = 14 + Math.floor(Math.random() * 14);
  let f = 3200 + Math.random() * 800;
  for (let i = 0; i < n; i++) {
    const at = t0 + i * 0.075;
    f = Math.min(5600, Math.max(2600, f + (Math.random() - 0.5) * 1400));
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, at);
    o.frequency.linearRampToValueAtTime(f * (Math.random() < 0.5 ? 1.15 : 0.88), at + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume * 0.05, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.065);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.07);
  }
};

/** A pool bubbling: a few soft low blips, one after another. */
export const bubbles: Call = (ctx, out, volume) => {
  const t0 = ctx.currentTime + 0.02;
  const n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const at = t0 + i * (0.08 + Math.random() * 0.12);
    const f = 180 + Math.random() * 220;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(f * 2.2, at + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume * 0.18, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.09);
  }
};

/** A duck far off on the water: two or three short nasal quacks. */
export const duck: Call = (ctx, out, volume) => {
  const t0 = ctx.currentTime + 0.02;
  const n = 2 + Math.floor(Math.random() * 3);
  const base = 300 + Math.random() * 80;
  for (let i = 0; i < n; i++) {
    const at = t0 + i * (0.22 + Math.random() * 0.08);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 1.1, at);
    o.frequency.exponentialRampToValueAtTime(base * 0.8, at + 0.14);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume * 0.12, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(f).connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.18);
  }
};

/** A pterosaur's cry far off, echoing: a harsh falling screech, then its echo. */
export const screech: Call = (ctx, out, volume) => {
  for (const [delay, v] of [
    [0, 1],
    [0.45, 0.35],
  ] as const) {
    const at = ctx.currentTime + 0.02 + delay;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f0 = 1500 + Math.random() * 400;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.55, at + 0.5);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume * 0.07 * v, at + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    o.connect(f).connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.6);
  }
};
