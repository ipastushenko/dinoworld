import { live } from '@/components/jungle/timeOfDay';
import type { Layer } from '@/game/audio/mix';
import { CALLS_PER_SECOND, layerCall, makeLoop, type Loop } from '@/game/audio/synth';

/** A biome's sound: how loud each layer of the game's synth is by day and at night. */
export interface BiomeSound {
  day: Partial<Record<Layer, number>>;
  night: Partial<Record<Layer, number>>;
}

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
  }

  dispose(): void {
    for (const l of this.loops.values()) l.stop();
    this.loops.clear();
    void this.ctx?.close();
    this.ctx = null;
  }
}
