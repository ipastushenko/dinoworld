import type { Vector3 } from 'three';

import type { AirSpec } from '@/components/biomes/Air';
import { RECIPES } from '@/components/biomes/recipes';
import type { BiomeSound } from '@/components/biomes/sound';
import {
  blendLooks,
  JUNGLE_LOOKS,
  newLiveLook,
  type LiveLook,
  type Look,
  type TimeName,
} from '@/components/jungle/timeOfDay';
import type { Biome } from '@/game/world3d/noise';

/**
 * The air of each of the game's ten places, from its showcase: its light and sky by day, at
 * sunset and at night, how thick its haze is, what moves in its air (leaves, fluff, snow, ash,
 * dragonflies, fireflies...) and its sounds. The game blends two places at their border.
 */
export interface PlaceAir {
  looks: Record<TimeName, Look>;
  /** Haze walking and flying (the showcases' own numbers). */
  fog: readonly [number, number];
  air: readonly AirSpec[];
  sound: BiomeSound;
}

const FIREFLIES: AirSpec = {
  key: 'jungle-fireflies',
  count: 160,
  half: 24,
  height: 6,
  below: 1,
  colors: ['#d8ff7a', '#fff08a'],
  size: 0.12,
  fall: 0,
  wind: [0.2, 0.1],
  sway: 1.4,
  swaySpeed: 0.6,
  shape: 'dot',
  glow: true,
  blink: true,
  day: 0,
  night: 1,
};

const POLLEN: AirSpec = {
  key: 'jungle-pollen',
  count: 220,
  half: 24,
  height: 9,
  below: 2,
  colors: ['#fff6c8', '#f0ffd0'],
  size: 0.05,
  fall: -0.03,
  wind: [0.3, 0.2],
  sway: 0.5,
  swaySpeed: 0.5,
  shape: 'flake',
  alpha: 0.8,
  day: 1,
  night: 0,
};

const recipe = (id: keyof typeof RECIPES) => {
  const r = RECIPES[id];
  if (!r) throw new Error(`no biome recipe ${id}`);
  return { looks: r.looks, fog: r.fog, air: r.air, sound: r.sound };
};

export const PLACE_AIR: Record<Biome, PlaceAir> = {
  forest: recipe('forest'),
  pine: recipe('taiga'),
  meadow: recipe('meadow'),
  rocky: recipe('rocks'),
  lake: recipe('lake'),
  desert: recipe('desert'),
  swamp: recipe('swamp'),
  snow: recipe('snow'),
  volcano: recipe('volcano'),
  jungle: {
    looks: JUNGLE_LOOKS,
    fog: [0.0026, 0.0019],
    air: [POLLEN, FIREFLIES],
    sound: {
      day: { birds: 0.9, drips: 0.35, leaves: 0.3 },
      night: { crickets: 0.8, frogs: 0.4, drips: 0.3 },
    },
  },
};

/** The time of the day as two looks and how far between them (the game's clock). */
const STEPS: readonly [number, TimeName][] = [
  [5.4, 'night'],
  [6.6, 'sunset'],
  [8, 'day'],
  [17.8, 'day'],
  [19.6, 'sunset'],
  [20.8, 'night'],
  [29, 'night'],
];

export function timeOf(hour: number): { from: TimeName; to: TimeName; t: number } {
  const h = hour < 5 ? hour + 24 : hour;
  for (let i = 0; i + 1 < STEPS.length; i++) {
    const a = STEPS[i];
    const b = STEPS[i + 1];
    if (!a || !b || h < a[0] || h > b[0]) continue;
    return { from: a[1], to: b[1], t: (h - a[0]) / Math.max(1e-3, b[0] - a[0]) };
  }
  return { from: 'night', to: 'night', t: 1 };
}

const la = newLiveLook();
const lb = newLiveLook();

/** Mixes two live looks into `out` (t of the way from a to b). */
function mixLive(out: LiveLook, a: LiveLook, b: LiveLook, t: number): void {
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
  out.sun.copy(a.sun).lerp(b.sun, t);
  out.sunIntensity = a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t;
  out.skyTop.copy(a.skyTop).lerp(b.skyTop, t);
  out.skyHorizon.copy(a.skyHorizon).lerp(b.skyHorizon, t);
  out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, t);
  out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  out.hemiIntensity = a.hemiIntensity + (b.hemiIntensity - a.hemiIntensity) * t;
  out.fog.copy(a.fog).lerp(b.fog, t);
  out.glow = a.glow + (b.glow - a.glow) * t;
  out.disc = a.disc + (b.disc - a.disc) * t;
  out.water.copy(a.water).lerp(b.water, t);
  out.gloom.copy(a.gloom).lerp(b.gloom, t);
  out.shafts = a.shafts + (b.shafts - a.shafts) * t;
  out.lowFog = a.lowFog + (b.lowFog - a.lowFog) * t;
  out.night = a.night + (b.night - a.night) * t;
  out.saturation = a.saturation + (b.saturation - a.saturation) * t;
  out.tint.copy(a.tint).lerp(b.tint, t);
  out.lift.copy(a.lift).lerp(b.lift, t);
}

/**
 * The look of the moment: the two places around (a of them `1 - t`, b `t`) at the game's hour.
 * The sun stands where the game's clock puts it (its shadows follow it).
 */
export function placeLook(
  a: Biome,
  b: Biome,
  t: number,
  hour: number,
  sun: Vector3,
  out: LiveLook,
): void {
  const time = timeOf(hour);
  blendLooks(PLACE_AIR[a].looks, time.from, time.to, time.t, la);
  if (t > 0.001 && b !== a) {
    blendLooks(PLACE_AIR[b].looks, time.from, time.to, time.t, lb);
    mixLive(out, la, lb, t);
  } else mixLive(out, la, la, 0);
  if (sun.lengthSq() > 0) out.sunDir.copy(sun).normalize();
}
