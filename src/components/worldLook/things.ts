/** The world's showcases and how each one is shown. */

import type { BiomeId } from '../biomes/world';

/** How long the chopping show runs, seconds. */
export const CHOP_END = 19;
/** How long the digging show in the mine runs, seconds. */
export const MINE_END = 12;
/** How long lighting the camp's lamps runs, seconds. */
export const CAMP_END = 8;
/** How long freeing the little dinosaur at the Dark Town runs, seconds. */
export const DARK_END = 10;
/** How long feeding and the hatching on the farm runs, seconds. */
export const FARM_END = 9;
/** How long exploring the places runs, seconds. */
export const PLACES_END = 8;
/** How long the explorers' show runs, seconds. */
export const HERO_END = 8;
/** How long feeding in the dinosaur park lasts, seconds. */
export const ZOO_END = 6;
/** How long the walk and the ride through the portals take, seconds. */
export const PORTAL_END = 14;

export const LOOK_THINGS = [
  'chop',
  'mine',
  'camp',
  'dark',
  'farm',
  'places',
  'hero',
  'zoo',
  'portals',
] as const;
export type LookThing = (typeof LOOK_THINGS)[number];
export const isThing = (s: string | null): s is LookThing =>
  (LOOK_THINGS as readonly string[]).includes(s ?? '');

export interface Thing {
  /** Radius of the glade it stands on. */
  stage: number;
  /** How long its show runs, seconds. */
  end: number;
  /** The show's moment the page opens at (default 0). */
  open?: number;
  /** The biomes it belongs in (the first is the default). */
  biomes: readonly BiomeId[];
  /** Camera spots round it: the eye (offset from the stage, up from the ground) and the aim. */
  views: Record<
    string,
    {
      dx: number;
      dz: number;
      up: number;
      ax: number;
      az: number;
      aim: number;
      /** The eye `up` from the stage's floor, not from the ground under it (inside things). */
      floor?: boolean;
    }
  >;
}

export const THINGS: Record<LookThing, Thing> = {
  chop: {
    stage: 16,
    end: CHOP_END,
    biomes: ['forest', 'taiga', 'meadow', 'swamp', 'lake', 'desert', 'rocks', 'snow', 'volcano'],
    views: {
      front: { dx: -2, dz: 12.5, up: 1.7, ax: 2, az: 0, aim: 4.2 },
      close: { dx: -1.5, dz: 5.5, up: 1.5, ax: 0, az: 0, aim: 1.2 },
      side: { dx: 3, dz: 11, up: 2.6, ax: 4.5, az: 0, aim: 1 },
    },
  },
  mine: {
    stage: 26,
    end: MINE_END,
    biomes: ['rocks', 'snow', 'volcano', 'desert'],
    views: {
      entrance: { dx: 5, dz: 21, up: 1.7, ax: 0, az: -2, aim: 3.5 },
      mouth: { dx: 1.2, dz: 8.5, up: 1.6, ax: 0, az: 0, aim: 1.8 },
      tunnel: { dx: 0.2, dz: -1, up: 1.6, ax: -2.5, az: -11, aim: 1.4, floor: true },
      hall: { dx: -2.4, dz: -13.9, up: 1.7, ax: -6.2, az: -17.4, aim: 1.1, floor: true },
      'from-air': { dx: 26, dz: 26, up: 24, ax: 0, az: -10, aim: 3 },
    },
  },
  camp: {
    stage: 17,
    end: CAMP_END,
    open: CAMP_END,
    biomes: ['meadow', 'forest', 'taiga', 'swamp', 'lake', 'desert', 'rocks', 'snow', 'volcano'],
    views: {
      gate: { dx: 13, dz: 3.5, up: 1.7, ax: 0, az: 0, aim: 1.4 },
      inside: { dx: 5.2, dz: -1.2, up: 1.7, ax: -5, az: 0.5, aim: 1 },
      fire: { dx: 3.4, dz: 0.9, up: 1.8, ax: 0.6, az: 0, aim: 0.5 },
      tower: { dx: -2.5, dz: 1, up: 1.6, ax: 5.4, az: 5.4, aim: 3 },
      'from-air': { dx: 15, dz: 15, up: 13, ax: 0, az: 0, aim: 0 },
    },
  },
  dark: {
    stage: 34,
    end: DARK_END,
    biomes: ['swamp', 'rocks', 'volcano', 'desert'],
    views: {
      far: { dx: -22, dz: 42, up: 2.5, ax: 0, az: 0, aim: 12 },
      gate: { dx: -21, dz: 5, up: 1.7, ax: -12, az: 0, aim: 3 },
      camp: { dx: -17, dz: 3.8, up: 2.2, ax: -23.5, az: 0.5, aim: 0.6 },
      street: { dx: -10, dz: 1.3, up: 1.7, ax: 4, az: -0.5, aim: 4 },
      'from-air': { dx: -34, dz: 30, up: 30, ax: -3, az: 0, aim: 2 },
    },
  },
  farm: {
    stage: 52,
    end: FARM_END,
    biomes: ['meadow', 'forest', 'lake', 'swamp'],
    views: {
      gate: { dx: 7, dz: 58, up: 2.2, ax: 0, az: 0, aim: 3 },
      diplos: { dx: -5, dz: 9, up: 3.2, ax: -26, az: -14, aim: 3 },
      rex: { dx: 4.8, dz: -3.4, up: 5.9, ax: 22, az: -15, aim: 1.5, floor: true },
      nest: { dx: 9.4, dz: 21.8, up: 1.2, ax: 12, az: 19, aim: 0.45 },
      barn: { dx: -9, dz: 6, up: 1.9, ax: 0, az: -16, aim: 4 },
      garden: { dx: -15, dz: 25, up: 2.2, ax: -24, az: 14, aim: 0.6 },
      aviary: { dx: -6, dz: -25, up: 2, ax: 0, az: -41, aim: 7 },
      'from-air': { dx: 48, dz: 66, up: 50, ax: 0, az: -6, aim: 0 },
    },
  },
  places: {
    stage: 34,
    end: PLACES_END,
    biomes: ['forest', 'desert', 'rocks', 'meadow'],
    views: {
      all: { dx: 2, dz: 31, up: 9, ax: 0, az: -1, aim: 0 },
      lab: { dx: -9, dz: -3, up: 1.7, ax: -14, az: -11, aim: 1.4 },
      'old-camp': { dx: 10, dz: -4, up: 1.7, ax: 15, az: -11, aim: 0.8 },
      dig: { dx: 4.5, dz: 4.5, up: 3.4, ax: 0, az: -2, aim: 0.3 },
      stones: { dx: -10, dz: 15, up: 1.8, ax: -17, az: 9, aim: 1.4 },
      bones: { dx: 12, dz: 14, up: 2, ax: 17, az: 8, aim: 0.4 },
      nest: { dx: 4, dz: 21, up: 1.8, ax: 7, az: 17, aim: 0.3 },
      bridge: { dx: 3, dz: 19, up: 2, ax: -4, az: 24, aim: 0.6 },
      ruins: { dx: 9, dz: -15, up: 1.9, ax: 0, az: -27, aim: 2 },
    },
  },
  hero: {
    stage: 30,
    end: HERO_END,
    biomes: ['meadow', 'forest', 'taiga', 'swamp', 'lake', 'desert', 'snow', 'rocks', 'volcano'],
    views: {
      parade: { dx: 0, dz: 2.5, up: 1.6, ax: 0, az: -6.5, aim: 1.1 },
      hats: { dx: 0, dz: -3.6, up: 1.9, ax: 0, az: -6.2, aim: 1.75 },
      packs: { dx: 0, dz: -12, up: 1.7, ax: 0, az: -6, aim: 1.1 },
      chop: { dx: -8.6, dz: 7.6, up: 1.5, ax: -11, az: 5.6, aim: 1 },
      dig: { dx: 8.6, dz: 7.6, up: 1.5, ax: 11, az: 5.6, aim: 0.8 },
      buddy: { dx: -8, dz: 23.5, up: 2.2, ax: -8, az: 16, aim: 0.6 },
      ride: { dx: 0, dz: 26, up: 3.2, ax: 9, az: 18, aim: 1.2 },
      critters: { dx: 1, dz: 1, up: 0.9, ax: -4, az: 2.5, aim: 0.2 },
      'from-air': { dx: 0, dz: 32, up: 20, ax: 0, az: 6, aim: 0 },
    },
  },
  zoo: {
    stage: 150,
    end: ZOO_END,
    biomes: ['lake', 'meadow', 'forest'],
    views: {
      'from-air': { dx: 0, dz: 142.5, up: 63, ax: 0, az: 12, aim: 0 },
      hunters: { dx: 37.5, dz: 18, up: 4.5, ax: 82.5, az: 39, aim: 4.5 },
      longnecks: { dx: -15, dz: 40.5, up: 7.5, ax: -39, az: 102, aim: 10.5 },
      'plant-eaters': { dx: -40.5, dz: -12, up: 4.5, ax: -87, az: -27, aim: 3 },
      neighbours: { dx: 3, dz: -45, up: 2.4, ax: 0, az: -69, aim: 0.8 },
      fliers: { dx: 31.5, dz: -31.5, up: 3, ax: 60, az: -60, aim: 16.5 },
      pond: { dx: 0, dz: 40, up: 24, ax: 0, az: 0, aim: 0.8 },
    },
  },
  portals: {
    stage: 30,
    end: PORTAL_END,
    biomes: ['meadow', 'forest', 'desert', 'rocks', 'snow', 'swamp', 'lake', 'taiga', 'volcano'],
    views: {
      both: { dx: 0, dz: 27, up: 4, ax: 0, az: 0, aim: 2.4 },
      arch: { dx: -9, dz: 8.5, up: 1.8, ax: -12, az: 0, aim: 2.6 },
      through: { dx: -12.6, dz: 11, up: 1.8, ax: -12, az: 0, aim: 2.2 },
      'arch-b': { dx: 9, dz: 8.5, up: 1.8, ax: 12, az: 0, aim: 2.6 },
      back: { dx: 0, dz: -16, up: 3, ax: 0, az: 0, aim: 2.4 },
      'from-air': { dx: 0, dz: 30, up: 22, ax: 0, az: 0, aim: 0 },
    },
  },
};
