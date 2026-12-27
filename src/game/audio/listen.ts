/** What the sound needs to know about the hero's surroundings, gathered from the world. */
import { SPECIES } from '@/game/species';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { Weather } from '@/game/world3d/weather';
import type { World } from '@/game/world3d/world';

import type { Listen } from './engine';

/** Farther than this outside the farm, nothing is hushed any more. */
const FARM_FADE = 40;
/** A fire is heard this far. */
const FIRE_RANGE = 25;

const outsideBy = (p: Vec2, r: Rect) =>
  Math.hypot(Math.max(r.minX - p.x, 0, p.x - r.maxX), Math.max(r.minZ - p.z, 0, p.z - r.maxZ));

export function nearFarm(world: World, p: Vec2): number {
  return Math.max(0, 1 - outsideBy(p, world.landmarks.farm.rect) / FARM_FADE);
}

/** How much of the land around (15 m away in eight directions) is water. */
export function nearWater(world: World, p: Vec2): number {
  let wet = 0;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (world.height(p.x + Math.sin(a) * 15, p.z + Math.cos(a) * 15) < WATER_LEVEL) wet++;
  }
  return wet / 8;
}

export interface Around {
  hero: Vec2 & { angle: number };
  speed: number;
  running: boolean;
  flying: boolean;
  underRoof: boolean;
  daylight: number;
  weather: Weather;
  /** Metres to the nearest burning fire (Infinity when none). */
  fireAt: number;
  wild: readonly (Vec2 & {
    id: string;
    species: keyof typeof SPECIES;
    baby: boolean;
    mode: string;
  })[];
}

export function listen(world: World, a: Around): Listen {
  const { hero } = a;
  const h = world.height(hero.x, hero.z);
  return {
    x: hero.x,
    z: hero.z,
    angle: hero.angle,
    speed: a.speed,
    running: a.running,
    swimming: !a.flying && h < WATER_LEVEL - 0.6,
    flying: a.flying,
    underRoof: a.underRoof,
    daylight: a.daylight,
    weather: a.weather,
    biome: world.biome(hero.x, hero.z, h),
    nearFarm: nearFarm(world, hero),
    nearWater: nearWater(world, hero),
    nearFire: Math.max(0, 1 - a.fireAt / FIRE_RANGE),
    voices: a.wild
      .filter((d) => Math.abs(d.x - hero.x) < 90 && Math.abs(d.z - hero.z) < 90)
      .map((d) => ({
        id: d.id,
        x: d.x,
        z: d.z,
        size: SPECIES[d.species].size * (d.baby ? 0.5 : 1),
        predator: SPECIES[d.species].predator,
        awake: d.mode !== 'sleep',
      })),
  };
}
