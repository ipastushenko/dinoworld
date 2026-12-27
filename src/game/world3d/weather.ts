/**
 * The weather over the land. It is only for the eye and the ear (rain, a storm far away,
 * a rainbow after it, morning fog): it never changes the game itself, so the robot and the
 * saves do not care. It is the same in one world at the same time of the game.
 */
import { createRng } from '@/game/rng';
import { DAY_LENGTH, hourAt } from '@/game/world3d/dayNight';
import type { Biome } from '@/game/world3d/noise';

export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog';

export interface WeatherNow {
  kind: Weather;
  /** 0…1: it comes and goes softly at the edges of a spell. */
  strength: number;
  /** A rainbow hangs in the sky (0…1), just after rain in the daytime. */
  rainbow: number;
}

/** One spell of weather lasts this long (two game hours). */
export const SPELL = DAY_LENGTH / 12;
/** Share of the spell at each end that fades in or out. */
const EDGE = 0.18;

const wet = (k: Weather) => k === 'rain' || k === 'storm';
/** After rain or a storm at least this many spells stay dry. */
const DRY_AFTER = 3;

/** The weather a spell would have by its own dice. */
function diceKind(seed: number, index: number, hour: number): Weather {
  const r = createRng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0).next();
  // Mist lies in the hollows in the early morning.
  if (hour >= 4 && hour < 8 && r < 0.45) return 'fog';
  if (r < 0.68) return 'clear';
  if (r < 0.91) return 'cloudy';
  if (r < 0.975) return 'rain';
  return 'storm';
}

/**
 * The weather of a spell. Rain is rare (about one spell in 15, so roughly every 12 minutes of
 * play) and never comes back soon: a wet spell right after another one turns into clouds.
 */
function spellKind(seed: number, index: number, hour: number): Weather {
  const kind = diceKind(seed, index, hour);
  if (!wet(kind)) return kind;
  for (let i = index - DRY_AFTER; i < index; i++) {
    if (i >= 0 && wet(diceKind(seed, i, hourAt(i * SPELL)))) return 'cloudy';
  }
  return kind;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The weather of the world at a moment of the game. */
export function weatherAt(seed: number, time: number): WeatherNow {
  const index = Math.floor(time / SPELL);
  const into = time / SPELL - index;
  const startHour = hourAt(index * SPELL);
  const kind = spellKind(seed, index, startHour);
  const edge = Math.min(into, 1 - into) / EDGE;
  const strength = kind === 'clear' ? 0 : smooth(Math.min(1, edge));
  // After rain, while the sun is up: a rainbow for the first part of the next spell.
  const before = index > 0 ? spellKind(seed, index - 1, hourAt((index - 1) * SPELL)) : 'clear';
  const hour = hourAt(time);
  const sunUp = hour > 7 && hour < 19;
  const afterRain =
    wet(before) && (kind === 'clear' || kind === 'cloudy');
  const rainbow = afterRain && sunUp ? smooth(Math.max(0, 1 - Math.abs(into - 0.3) / 0.3)) : 0;
  return { kind, strength, rainbow };
}

/** What the weather looks like here: no rain over the desert or the volcano. */
export function localWeather(w: WeatherNow, biome: Biome): WeatherNow {
  if ((biome === 'desert' || biome === 'volcano') && (w.kind === 'rain' || w.kind === 'storm')) {
    return { ...w, kind: 'cloudy' };
  }
  return w;
}

/** The little picture by the clock. */
export const WEATHER_ICON: Record<Weather, string> = {
  clear: '',
  cloudy: '⛅',
  rain: '🌧️',
  storm: '⛈️',
  fog: '🌫️',
};
