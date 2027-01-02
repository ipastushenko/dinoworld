/**
 * The sound of the game. It starts on the first key press or click (browsers want that),
 * pauses when the tab is hidden, and its volume and "no sound" live in localStorage.
 * The game loop tells it where the hero is (`update`) and what happened (`onEvents`).
 */
import { LAYERS, ambienceMix, fallOff, surfaceOf, type Layer, type Mix, type Scene } from './mix';
import {
  CALLS_PER_SECOND,
  chime,
  creak,
  dart,
  layerCall,
  makeLoop,
  puff,
  roar,
  sleepy,
  snap,
  snort,
  splash,
  step,
  thud,
  thunder,
  rumble,
  wingFlap,
  type Loop,
} from './synth';

const KEY = 'dinoworld:sound';

export interface SoundSettings {
  /** 0…1 */
  volume: number;
  muted: boolean;
  /** 0…1: how loud the sounds of the land are (wind, leaves, birds, fire...). */
  ambience: number;
}

const DEFAULTS: SoundSettings = { volume: 0.6, muted: false, ambience: 1 };

function load(): SoundSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const v = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      volume: typeof v.volume === 'number' ? Math.max(0, Math.min(1, v.volume)) : DEFAULTS.volume,
      muted: v.muted === true,
      ambience:
        typeof v.ambience === 'number' ? Math.max(0, Math.min(1, v.ambience)) : DEFAULTS.ambience,
    };
  } catch {
    return DEFAULTS;
  }
}

let settings: SoundSettings | null = null;
const listeners = new Set<() => void>();

export function getSoundSettings(): SoundSettings {
  settings ??= load();
  return settings;
}

export function setSoundSettings(patch: Partial<SoundSettings>) {
  settings = { ...getSoundSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
  engine.applyVolume();
  for (const l of listeners) l();
}

export function onSoundSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** One wild dinosaur near the hero, as the sound needs it. */
export interface Voice {
  id: string;
  x: number;
  z: number;
  size: number;
  predator: boolean;
  awake: boolean;
}

/** What the game loop tells the sound every frame. */
export interface Listen extends Scene {
  x: number;
  z: number;
  /** Which way the hero (and the camera) looks, radians. */
  angle: number;
  /** Metres a second over the ground. */
  speed: number;
  swimming: boolean;
  running: boolean;
  voices: readonly Voice[];
}

/** The kinds of game events that make a sound. */
export interface Happened {
  type: string;
  /** How loud, 0…1 (for far sounds such as a volcano). */
  volume?: number;
}

class Engine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** The sounds of the land go through this, under their own slider. */
  private land: GainNode | null = null;
  private loops = new Map<Layer, Loop>();
  private mix: Mix = ambienceMix({
    biome: 'meadow',
    daylight: 1,
    nearFarm: 1,
    nearWater: 0,
    flying: false,
    underRoof: false,
    weather: 'clear',
    nearFire: 0,
  });
  private stepIn = 0;
  private flapIn = 0;
  private roarIn = 4;
  private creakIn = 6;
  private snortIn = 10;
  private last: Listen | null = null;
  private readonly heard = new Map<string, number>();

  /** Starts on the first press or click; safe to call many times. */
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext as typeof AudioContext | undefined;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.connect(ctx.destination);
    this.master = master;
    const land = ctx.createGain();
    land.connect(master);
    this.land = land;
    this.applyVolume();
    for (const layer of LAYERS) {
      const loop = makeLoop(ctx, layer, land);
      if (loop) this.loops.set(layer, loop);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
  }

  applyVolume() {
    const s = getSoundSettings();
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(s.muted ? 0 : s.volume, this.ctx.currentTime, 0.1);
    }
    if (this.land && this.ctx)
      this.land.gain.setTargetAtTime(s.ambience, this.ctx.currentTime, 0.1);
  }

  /**
   * One call of a place's own (a woodpecker, a lark, a duck...), through the land's sounds
   * (so the ambience slider sets it too). Skipped while the sound is off.
   */
  playCall(call: (ctx: AudioContext, out: AudioNode, volume: number) => void, volume: number) {
    const ctx = this.ctx;
    const out = this.land ?? this.master;
    if (!ctx || !out || ctx.state !== 'running') return;
    call(ctx, out, volume);
  }

  /** Called every frame by the game loop. */
  update(l: Listen, dt: number) {
    this.last = l;
    const ctx = this.ctx;
    const out = this.master;
    // The game loop calls about ten times a second: fade every loop towards the new mix.
    this.mix = ambienceMix(l);
    if (ctx) {
      for (const [layer, loop] of this.loops) {
        loop.gain.gain.setTargetAtTime(this.mix[layer], ctx.currentTime, 0.8);
      }
    }
    if (!ctx || !out || ctx.state !== 'running') return;

    // Birds, crickets, frogs and drops, now and then, as often as the mix says.
    for (const [layer, rate] of Object.entries(CALLS_PER_SECOND) as [Layer, number][]) {
      const v = this.mix[layer];
      if (v > 0.01 && Math.random() < rate * v * dt * 2) {
        layerCall(ctx, this.land ?? out, layer, 0.6 + v);
      }
    }

    // Steps (or strokes in the water), quicker when running.
    if (!l.flying && l.speed > 0.6) {
      this.stepIn -= dt;
      if (this.stepIn <= 0) {
        this.stepIn = l.running ? 0.3 : 0.45;
        if (l.swimming) splash(ctx, out, 0.5);
        else step(ctx, out, surfaceOf(l.biome), l.nearFarm > 0.5 ? 0.7 : 1);
      }
    } else this.stepIn = 0;

    // Wings beating up in the sky.
    if (l.flying) {
      this.flapIn -= dt;
      if (this.flapIn <= 0) {
        this.flapIn = 0.7 + Math.random() * 0.3;
        wingFlap(ctx, out, 0.8);
      }
    }

    // Wild dinosaurs call out now and then; you hear from which side.
    this.roarIn -= dt;
    if (this.roarIn <= 0) {
      this.roarIn = 5 + Math.random() * 7;
      const now = ctx.currentTime;
      const near = l.voices
        .filter((v) => v.awake && (this.heard.get(v.id) ?? -99) < now - 20)
        .map((v) => ({ v, d: Math.hypot(v.x - l.x, v.z - l.z) }))
        .filter(({ d }) => d < 70);
      const pick = near[Math.floor(Math.random() * near.length)];
      if (pick && l.nearFarm < 0.5) {
        this.heard.set(pick.v.id, now);
        const toward = Math.atan2(pick.v.x - l.x, pick.v.z - l.z);
        // Positive pan is to the right of where the hero looks.
        const pan = -Math.sin(toward - l.angle);
        roar(ctx, out, {
          size: pick.v.size,
          predator: pick.v.predator,
          volume: fallOff(pick.d, 80) * (l.flying ? 0.5 : 1),
          pan,
        });
      }
    }

    // An old beam creaks now and then while the hero is inside a ruin.
    if (l.underRoof) {
      this.creakIn -= dt;
      if (this.creakIn <= 0) {
        this.creakIn = 7 + Math.random() * 9;
        creak(ctx, out, 0.8);
      }
    }

    // The farm: only a sleepy snort from a pen, rarely.
    if (l.nearFarm > 0.7) {
      this.snortIn -= dt;
      if (this.snortIn <= 0) {
        this.snortIn = 14 + Math.random() * 16;
        snort(ctx, out, 0.8);
      }
    }
  }

  onEvents(events: readonly Happened[]) {
    const ctx = this.ctx;
    const out = this.master;
    if (!ctx || !out || ctx.state !== 'running') return;
    for (const e of events) {
      switch (e.type) {
        case 'dartFired':
          dart(ctx, out, 1);
          break;
        case 'dartHit':
          snap(ctx, out, 0.5);
          break;
        case 'asleep':
        case 'fainted':
          sleepy(ctx, out, 1);
          break;
        case 'caught':
        case 'egg':
        case 'goldCrate':
          chime(ctx, out, 1);
          break;
        case 'cloudThrown':
          puff(ctx, out, 1);
          break;
        case 'trapSprung':
          snap(ctx, out, 1);
          break;
        case 'tookOff':
          wingFlap(ctx, out, 1.2);
          break;
        case 'landed':
          thud(ctx, out, 0.6);
          break;
        case 'darts':
        case 'materials':
          chime(ctx, out, 0.6, [659, 784]);
          break;
        case 'thunder':
          thunder(ctx, out, 1);
          break;
        case 'rumble':
          rumble(ctx, out, e.volume ?? 1);
          break;
        case 'fishSplash':
          splash(ctx, out, 0.35);
          break;
        default:
          break;
      }
    }
  }

  /** For the tests and the F1 panel: is it on, and how loud is each layer. */
  info() {
    return {
      running: this.ctx?.state === 'running',
      settings: getSoundSettings(),
      mix: { ...this.mix },
      total: LAYERS.reduce((sum, k) => sum + this.mix[k], 0) - this.mix.breeze,
      where: this.last ? { biome: this.last.biome, nearFarm: this.last.nearFarm } : null,
    };
  }
}

export const engine = new Engine();
