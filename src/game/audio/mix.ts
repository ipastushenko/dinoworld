/**
 * Which sounds of the land are heard, and how loud (0…1), from where the hero is and the
 * time of day. A pure function, so it is easy to test; the engine fades between its answers.
 * The farm is a quiet place: everything is much softer there, and there is no music.
 */
import type { Biome } from '@/game/world3d/noise';
import type { Weather } from '@/game/world3d/weather';

export const LAYERS = [
  'wind',
  'birds',
  'crickets',
  'frogs',
  'drips',
  'howl',
  'lava',
  'lap',
  'rain',
  'breeze',
  'leaves',
  'fire',
  'crackle',
  'echo',
  'gusts',
] as const;
export type Layer = (typeof LAYERS)[number];
export type Mix = Record<Layer, number>;

export interface Scene {
  biome: Biome;
  /** 0 at night … 1 at noon. */
  daylight: number;
  /** 1 on the farm, fading to 0 a little way outside it. */
  nearFarm: number;
  /** How much water is around (0…1). */
  nearWater: number;
  flying: boolean;
  underRoof: boolean;
  weather: Weather;
  /** 1 right by a burning fire, fading to 0 about 25 m away. */
  nearFire: number;
}

/** On the farm every sound of the wild plays at this share. */
export const FARM_SHARE = 0.25;

const LEAFY: readonly Biome[] = ['forest', 'pine', 'jungle', 'meadow'];
const TREES: readonly Biome[] = ['forest', 'pine', 'jungle'];
const GRASSY: readonly Biome[] = ['forest', 'pine', 'meadow', 'jungle', 'desert', 'rocky'];

export function ambienceMix(s: Scene): Mix {
  const day = Math.max(0, Math.min(1, s.daylight));
  const night = 1 - day;
  const wet = s.weather === 'rain' ? 1 : s.weather === 'storm' ? 1.3 : 0;
  const windy = s.weather === 'storm' ? 0.3 : s.weather === 'rain' ? 0.12 : 0;
  const windBase =
    s.biome === 'snow' ? 0.45 : s.biome === 'desert' || s.biome === 'rocky' ? 0.38 : 0.22;
  const birdBase = LEAFY.includes(s.biome) ? 0.5 : s.biome === 'swamp' ? 0.25 : 0.08;
  const mix: Mix = {
    wind: Math.min(1, (s.flying ? 0.75 : windBase) + windy),
    birds: birdBase * Math.max(0, day - 0.25) * (1 - Math.min(1, wet) * 0.75),
    crickets: GRASSY.includes(s.biome)
      ? 0.4 * Math.max(0, night - 0.3) * (1 - Math.min(1, wet))
      : 0,
    frogs: s.biome === 'swamp' ? 0.12 + 0.4 * night : Math.max(0, s.nearWater - 0.3) * 0.35 * night,
    drips: s.biome === 'jungle' ? 0.35 : s.biome === 'swamp' ? 0.12 : 0,
    howl: s.biome === 'snow' ? 0.4 + windy : 0,
    lava: s.biome === 'volcano' ? 0.5 : 0,
    // A lake laps quietly at the shore (no sea surf here).
    lap: s.nearWater * 0.3,
    rain: wet * 0.55,
    breeze: 0,
    // Leaves rustle in the woods, more in the wind.
    leaves: TREES.includes(s.biome)
      ? Math.min(1, 0.22 + windy * 1.5)
      : s.biome === 'meadow'
        ? 0.06
        : 0,
    // A fire roars softly and crackles.
    fire: Math.max(0, Math.min(1, s.nearFire)) * 0.3,
    crackle: Math.max(0, Math.min(1, s.nearFire)) * 0.8,
    // Inside a ruin drops fall somewhere in the dark and echo.
    echo: s.underRoof ? 0.55 : 0,
    // Wind comes in gusts in the mountains and in the snow.
    gusts: s.biome === 'rocky' || s.biome === 'snow' ? Math.min(1, 0.4 + windy) : 0,
  };
  if (s.flying) {
    // High in the sky the ground is far away: wind, a little of everything else.
    for (const k of LAYERS) if (k !== 'wind' && k !== 'rain') mix[k] *= 0.35;
  }
  if (s.underRoof) {
    mix.wind *= 0.55;
    mix.howl *= 0.55;
    mix.leaves *= 0.3;
    mix.gusts *= 0.4;
  }
  // The farm: hushed, with only a soft breeze of its own.
  const calm = 1 - (1 - FARM_SHARE) * Math.max(0, Math.min(1, s.nearFarm));
  for (const k of LAYERS) mix[k] *= calm;
  mix.breeze = 0.14 * Math.max(0, Math.min(1, s.nearFarm));
  return mix;
}

/** The ground under the feet, for the sound of steps. */
export type Surface = 'grass' | 'sand' | 'snow' | 'stone' | 'mud';
export function surfaceOf(biome: Biome): Surface {
  switch (biome) {
    case 'desert':
      return 'sand';
    case 'snow':
      return 'snow';
    case 'rocky':
    case 'volcano':
      return 'stone';
    case 'swamp':
      return 'mud';
    default:
      return 'grass';
  }
}

/** How loud a sound is from this far away (1 close by, 0 beyond `range`). */
export const fallOff = (distance: number, range: number) =>
  Math.max(0, 1 - distance / range) ** 1.6;
