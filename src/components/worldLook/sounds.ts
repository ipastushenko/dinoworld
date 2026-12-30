import { knock, noiseBuffer, type Call } from '../biomes/sound';

/** One-off sounds of the showcases, made with WebAudio (no files). */

/** Noise through a filter, swelling and dying away. */
function rush(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  o: { type: BiquadFilterType; freq: number; to?: number; length: number; volume: number },
) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type;
  f.frequency.setValueAtTime(o.freq, at);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + o.length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(o.volume, at + Math.min(0.03, o.length * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, at + o.length);
  s.connect(f).connect(g).connect(out);
  s.start(at);
  s.stop(at + o.length + 0.05);
}

/** The axe biting into wood: a dull knock and a short crack. */
export const chopSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  knock(ctx, out, t, 320 + Math.random() * 60, volume * 0.9, 0.09);
  knock(ctx, out, t + 0.005, 1500 + Math.random() * 300, volume * 0.35, 0.04);
};

/** The trunk giving way: a long creak going up, then a crack. */
export const creakSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.02;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(70, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.9);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 600;
  f.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume * 0.06, t + 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  o.stop(t + 1.05);
  knock(ctx, out, t + 0.95, 900, volume * 0.6, 0.12);
};

/** A tree hitting the ground: a deep thud and the leaves rustling. */
export const thudSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  rush(ctx, out, t, { type: 'lowpass', freq: 220, to: 50, length: 0.7, volume: volume * 0.7 });
  rush(ctx, out, t + 0.02, { type: 'highpass', freq: 2500, length: 0.9, volume: volume * 0.12 });
};

/** Wood splitting into planks: two quick cracks. */
export const splitSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  knock(ctx, out, t, 1100, volume * 0.5, 0.06);
  knock(ctx, out, t + 0.12, 800, volume * 0.5, 0.07);
};

/** A pickaxe on rock: a bright ring and grit (for the mine). */
export const pickSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  knock(ctx, out, t, 2400 + Math.random() * 400, volume * 0.6, 0.12);
  rush(ctx, out, t, { type: 'highpass', freq: 3000, length: 0.25, volume: volume * 0.08 });
};

/** A fire catching: a soft rush of air going up. */
export const whooshSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  rush(ctx, out, t, { type: 'bandpass', freq: 300, to: 1400, length: 0.9, volume: volume * 0.35 });
  rush(ctx, out, t + 0.1, {
    type: 'lowpass',
    freq: 400,
    to: 120,
    length: 1.2,
    volume: volume * 0.3,
  });
};

/** Wood in a fire: a few small cracks. */
export const crackleSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  for (let k = 0; k < 5; k++)
    knock(
      ctx,
      out,
      t + Math.random() * 0.5,
      1800 + Math.random() * 2400,
      volume * (0.1 + Math.random() * 0.15),
      0.02,
    );
};

/** A lantern's little door shutting on its lit wick. */
export const clickSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  knock(ctx, out, t, 2600, volume * 0.2, 0.025);
  knock(ctx, out, t + 0.06, 1900, volume * 0.12, 0.02);
};

/** A crow: two harsh caws. */
export const crowSound: Call = (ctx, out, volume) => {
  const t0 = ctx.currentTime + 0.02;
  for (const t of [t0, t0 + 0.32]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(640, t);
    o.frequency.exponentialRampToValueAtTime(430, t + 0.2);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1300;
    f.Q.value = 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume * 0.08, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(f).connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.25);
  }
};

/** A deep bell far away in the town. */
export const bellSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.02;
  for (const [freq, k] of [
    [196, 1],
    [392, 0.5],
    [523, 0.25],
    [247, 0.3],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume * 0.07 * k, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 3.6);
  }
};

/** Iron falling on the ground: a cage door. */
export const clangSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  knock(ctx, out, t, 900, volume * 0.5, 0.12);
  knock(ctx, out, t + 0.004, 2400, volume * 0.3, 0.3);
  knock(ctx, out, t + 0.16, 1100, volume * 0.2, 0.08);
};

/** Feet running off over the ground. */
export const runSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  for (let k = 0; k < 10; k++)
    knock(ctx, out, t + k * 0.14, 180 + Math.random() * 80, volume * 0.25 * (1 - k / 12), 0.05);
};

/** A happy little dinosaur: a chirp going up. */
export const chirpSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  for (const [at, from, to] of [
    [0, 700, 1200],
    [0.16, 800, 1500],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(from, t + at);
    o.frequency.exponentialRampToValueAtTime(to, t + at + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(volume * 0.12, t + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.14);
    o.connect(g).connect(out);
    o.start(t + at);
    o.stop(t + at + 0.16);
  }
};

/** The crystal changing: bright notes rising. */
export const shineSound: Call = (ctx, out, volume) => {
  const t = ctx.currentTime + 0.01;
  [523, 659, 784, 1047].forEach((freq, k) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + k * 0.12);
    g.gain.exponentialRampToValueAtTime(volume * 0.1, t + k * 0.12 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.12 + 1.4);
    o.connect(g).connect(out);
    o.start(t + k * 0.12);
    o.stop(t + k * 0.12 + 1.5);
  });
};
