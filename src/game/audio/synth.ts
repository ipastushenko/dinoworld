/**
 * Every sound of the game is made right here with WebAudio, from noise and simple tones:
 * no sound files to download. Loops (wind, rain, lava...) run all the time at some volume;
 * short sounds (a bird, a step, a roar) are played once.
 */
import type { Layer, Surface } from './mix';

let noise: AudioBuffer | null = null;
/** Two seconds of white noise, shared by every noisy sound. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = b;
  return b;
}

function noiseSource(ctx: BaseAudioContext): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  s.loop = true;
  return s;
}

function filter(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}

/** A slow wobble added to a parameter (wind gusts, waves). */
function wobble(ctx: BaseAudioContext, param: AudioParam, rate: number, depth: number) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
  return lfo;
}

export interface Loop {
  gain: GainNode;
  stop: () => void;
}

/** A sound that never stops (its volume follows the mix). Event layers have no loop. */
export function makeLoop(ctx: AudioContext, layer: Layer, out: AudioNode): Loop | null {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(out);
  const src = noiseSource(ctx);
  const stops: (() => void)[] = [
    () => {
      src.stop();
    },
  ];
  const chain = (...nodes: AudioNode[]) => {
    let at: AudioNode = src;
    for (const n of nodes) at = at.connect(n);
    at.connect(gain);
  };
  switch (layer) {
    case 'wind': {
      const f = filter(ctx, 'bandpass', 420, 0.6);
      const swell = ctx.createGain();
      swell.gain.value = 0.7;
      stops.push(
        stopOf(wobble(ctx, f.frequency, 0.07, 180)),
        stopOf(wobble(ctx, swell.gain, 0.11, 0.3)),
      );
      chain(f, swell);
      break;
    }
    case 'howl': {
      const f = filter(ctx, 'bandpass', 850, 9);
      stops.push(stopOf(wobble(ctx, f.frequency, 0.05, 260)));
      const lift = ctx.createGain();
      lift.gain.value = 2.2;
      chain(f, lift);
      break;
    }
    case 'rain':
      chain(filter(ctx, 'highpass', 900), filter(ctx, 'lowpass', 7000));
      break;
    case 'lava': {
      const f = filter(ctx, 'lowpass', 160, 1.2);
      const lift = ctx.createGain();
      lift.gain.value = 1.8;
      chain(f, lift);
      break;
    }
    case 'breeze':
      chain(filter(ctx, 'lowpass', 340), filter(ctx, 'highpass', 90));
      break;
    case 'leaves': {
      // Many small leaves: bright, soft noise that swells with the gusts.
      const swell = ctx.createGain();
      swell.gain.value = 0.6;
      stops.push(stopOf(wobble(ctx, swell.gain, 0.17, 0.4)));
      const lift = ctx.createGain();
      lift.gain.value = 0.7;
      chain(filter(ctx, 'highpass', 2600), filter(ctx, 'lowpass', 7500), swell, lift);
      break;
    }
    case 'fire': {
      // The low breath of a fire.
      const f = filter(ctx, 'lowpass', 420, 0.7);
      stops.push(stopOf(wobble(ctx, f.frequency, 0.6, 120)));
      chain(f);
      break;
    }
    default:
      // Birds, crickets, frogs and drips are short sounds played now and then.
      src.disconnect();
      gain.disconnect();
      return null;
  }
  src.start();
  return {
    gain,
    stop: () => {
      for (const s of stops) s();
    },
  };
}

const stopOf = (o: OscillatorNode) => () => {
  o.stop();
};

/** A short tone with an envelope: the building block of birds, crickets and chimes. */
function tone(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  {
    type = 'sine',
    from,
    to = from,
    length,
    volume,
    attack = 0.01,
  }: {
    type?: OscillatorType;
    from: number;
    to?: number;
    length: number;
    volume: number;
    attack?: number;
  },
) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(volume, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + length + 0.05);
}

/** A burst of filtered noise: steps, splashes, puffs, thunder. */
function burst(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  {
    type,
    frequency,
    to = frequency,
    q = 0.8,
    length,
    volume,
    attack = 0.005,
  }: {
    type: BiquadFilterType;
    frequency: number;
    to?: number;
    q?: number;
    length: number;
    volume: number;
    attack?: number;
  },
) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  const f = filter(ctx, type, frequency, q);
  f.frequency.setValueAtTime(frequency, at);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(volume, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  s.connect(f).connect(g).connect(out);
  s.start(at, Math.random() * 1.5);
  s.stop(at + length + 0.05);
}

/** One sound of an event layer: a bird's song, a cricket, a frog, a drop of water. */
export function layerCall(ctx: AudioContext, out: AudioNode, layer: Layer, volume: number) {
  const t = ctx.currentTime + 0.02;
  switch (layer) {
    case 'birds': {
      const base = 2200 + Math.random() * 2200;
      const notes = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < notes; i++) {
        const up = Math.random() < 0.5;
        tone(ctx, out, t + i * 0.13, {
          from: base * (up ? 0.85 : 1.15),
          to: base * (up ? 1.2 : 0.8),
          length: 0.09,
          volume: volume * 0.12,
        });
      }
      break;
    }
    case 'crickets': {
      const f = 4300 + Math.random() * 600;
      for (let i = 0; i < 3; i++) {
        tone(ctx, out, t + i * 0.06, { from: f, length: 0.035, volume: volume * 0.05 });
      }
      break;
    }
    case 'frogs': {
      const f = 110 + Math.random() * 90;
      for (let i = 0; i < 2; i++) {
        tone(ctx, out, t + i * 0.22, {
          type: 'square',
          from: f * 1.2,
          to: f,
          length: 0.16,
          volume: volume * 0.05,
        });
      }
      break;
    }
    case 'lap': {
      // Small waves of a lake lapping at the shore: a soft splash, sometimes a little "plop".
      burst(ctx, out, t, {
        type: 'bandpass',
        frequency: 700 + Math.random() * 500,
        to: 300,
        q: 1.2,
        length: 0.25 + Math.random() * 0.25,
        volume: volume * 0.07,
        attack: 0.04,
      });
      if (Math.random() < 0.3) {
        tone(ctx, out, t + 0.15 + Math.random() * 0.2, {
          from: 520 + Math.random() * 260,
          to: 260,
          length: 0.07,
          volume: volume * 0.05,
          attack: 0.003,
        });
      }
      break;
    }
    case 'crackle': {
      // A log cracks: one to three sharp clicks.
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        burst(ctx, out, t + i * (0.02 + Math.random() * 0.05), {
          type: 'highpass',
          frequency: 1800 + Math.random() * 2500,
          length: 0.02 + Math.random() * 0.03,
          volume: volume * (0.08 + Math.random() * 0.08),
          attack: 0.001,
        });
      }
      break;
    }
    case 'echo': {
      // A drop far in the dark of a ruin, and its echo off the stones.
      const f = 700 + Math.random() * 600;
      for (let i = 0; i < 3; i++) {
        tone(ctx, out, t + i * 0.19, {
          from: f,
          to: f * 0.6,
          length: 0.09,
          volume: volume * 0.09 * 0.45 ** i,
          attack: 0.002,
        });
      }
      break;
    }
    case 'gusts':
      // A gust rushes past over the rocks.
      burst(ctx, out, t, {
        type: 'bandpass',
        frequency: 300 + Math.random() * 200,
        to: 900 + Math.random() * 400,
        q: 0.7,
        length: 1.6 + Math.random() * 1.4,
        volume: volume * 0.16,
        attack: 0.7,
      });
      break;
    case 'drips':
      tone(ctx, out, t, {
        from: 900 + Math.random() * 700,
        to: 500,
        length: 0.08,
        volume: volume * 0.1,
        attack: 0.002,
      });
      break;
    default:
      break;
  }
}

/** How often an event layer calls, a second, at full volume. */
export const CALLS_PER_SECOND: Partial<Record<Layer, number>> = {
  birds: 0.9,
  crickets: 3,
  frogs: 0.8,
  drips: 1.6,
  lap: 0.7,
  crackle: 4,
  echo: 0.45,
  gusts: 0.12,
};

export function step(ctx: AudioContext, out: AudioNode, surface: Surface, volume: number) {
  const t = ctx.currentTime + 0.01;
  const look: Record<Surface, { type: BiquadFilterType; frequency: number; length: number }> = {
    grass: { type: 'bandpass', frequency: 1800, length: 0.09 },
    sand: { type: 'highpass', frequency: 2500, length: 0.12 },
    snow: { type: 'lowpass', frequency: 900, length: 0.16 },
    stone: { type: 'bandpass', frequency: 600, length: 0.05 },
    mud: { type: 'lowpass', frequency: 400, length: 0.14 },
  };
  burst(ctx, out, t, { ...look[surface], volume: volume * 0.12 });
}

export function splash(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.01, {
    type: 'bandpass',
    frequency: 1400,
    to: 500,
    length: 0.35,
    volume: volume * 0.18,
    attack: 0.02,
  });
}

/** One beat of big wings. */
export function wingFlap(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.01, {
    type: 'lowpass',
    frequency: 700,
    to: 220,
    length: 0.4,
    volume: volume * 0.22,
    attack: 0.12,
  });
}

export function dart(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.01, {
    type: 'highpass',
    frequency: 3000,
    to: 1500,
    length: 0.12,
    volume: volume * 0.25,
  });
}

export function puff(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.01, {
    type: 'lowpass',
    frequency: 1200,
    to: 300,
    length: 0.6,
    volume: volume * 0.2,
    attack: 0.05,
  });
}

/** A friendly little tune: a dinosaur caught, an egg found. */
export function chime(ctx: AudioContext, out: AudioNode, volume: number, notes = [523, 659, 784]) {
  const t = ctx.currentTime + 0.02;
  notes.forEach((f, i) => {
    tone(ctx, out, t + i * 0.11, {
      type: 'triangle',
      from: f,
      length: 0.35,
      volume: volume * 0.12,
    });
  });
}

/** Sleepy and soft, falling down: a dinosaur fell asleep, or the hero fainted. */
export function sleepy(ctx: AudioContext, out: AudioNode, volume: number) {
  tone(ctx, out, ctx.currentTime + 0.02, {
    type: 'triangle',
    from: 520,
    to: 260,
    length: 0.7,
    volume: volume * 0.12,
    attack: 0.05,
  });
}

export function thud(ctx: AudioContext, out: AudioNode, volume: number) {
  tone(ctx, out, ctx.currentTime + 0.01, { from: 120, to: 50, length: 0.25, volume: volume * 0.3 });
}

export function snap(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.01, {
    type: 'bandpass',
    frequency: 2200,
    length: 0.06,
    volume: volume * 0.3,
  });
}

/** An old beam creaking in a ruin. */
export function creak(ctx: AudioContext, out: AudioNode, volume: number) {
  const t = ctx.currentTime + 0.02;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(190 + Math.random() * 60, t);
  o.frequency.linearRampToValueAtTime(140, t + 0.9);
  const vib = ctx.createOscillator();
  vib.frequency.value = 23;
  const vibAmount = ctx.createGain();
  vibAmount.gain.value = 12;
  vib.connect(vibAmount).connect(o.frequency);
  const f = filter(ctx, 'bandpass', 700, 4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume * 0.05, t + 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  vib.start(t);
  o.stop(t + 1);
  vib.stop(t + 1);
}

/**
 * A dinosaur's voice: big ones roar low and long, small ones chirp and honk higher. Plant
 * eaters honk softly; meat eaters roar.
 */
export function roar(
  ctx: AudioContext,
  out: AudioNode,
  { size, predator, volume, pan }: { size: number; predator: boolean; volume: number; pan: number },
) {
  const t = ctx.currentTime + 0.02;
  const length = 0.5 + Math.min(2, size) * 0.45;
  const pitch = predator ? 170 / Math.max(0.6, size) : 260 / Math.max(0.6, size);
  const o = ctx.createOscillator();
  o.type = predator ? 'sawtooth' : 'triangle';
  o.frequency.setValueAtTime(pitch * 1.25, t);
  o.frequency.exponentialRampToValueAtTime(pitch * 0.8, t + length);
  const vib = ctx.createOscillator();
  vib.frequency.value = predator ? 9 : 5;
  const vibAmount = ctx.createGain();
  vibAmount.gain.value = pitch * 0.05;
  vib.connect(vibAmount).connect(o.frequency);
  const f = filter(ctx, 'lowpass', predator ? 900 : 1400, 2);
  f.frequency.setValueAtTime(predator ? 1400 : 1800, t);
  f.frequency.exponentialRampToValueAtTime(400, t + length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume * (predator ? 0.22 : 0.14), t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  o.connect(f).connect(g).connect(p).connect(out);
  // A breathy rasp on top of the voice of a big meat eater.
  if (predator && size > 1) {
    burst(ctx, p, t, {
      type: 'bandpass',
      frequency: 600,
      length,
      volume: volume * 0.08,
      attack: 0.12,
    });
  }
  o.start(t);
  vib.start(t);
  o.stop(t + length + 0.05);
  vib.stop(t + length + 0.05);
}

/** Sleepy snorting from a pen on the farm: soft and rare. */
export function snort(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.02, {
    type: 'lowpass',
    frequency: 500,
    to: 250,
    length: 0.45,
    volume: volume * 0.09,
    attack: 0.08,
  });
}

/** Thunder far away: a long low rumble. */
export function thunder(ctx: AudioContext, out: AudioNode, volume: number) {
  burst(ctx, out, ctx.currentTime + 0.02, {
    type: 'lowpass',
    frequency: 260,
    to: 60,
    length: 3.2,
    volume: volume * 0.4,
    attack: 0.25,
  });
}

/** A volcano wakes up: a deep, long rumble that swells and rolls, with a crack at the start. */
export function rumble(ctx: AudioContext, out: AudioNode, volume: number) {
  const t = ctx.currentTime + 0.02;
  burst(ctx, out, t, {
    type: 'lowpass',
    frequency: 120,
    to: 40,
    length: 6,
    volume: volume * 0.55,
    attack: 1.2,
  });
  burst(ctx, out, t + 0.1, {
    type: 'lowpass',
    frequency: 700,
    to: 90,
    length: 1.4,
    volume: volume * 0.25,
    attack: 0.03,
  });
}
