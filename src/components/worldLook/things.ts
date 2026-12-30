/** The world's showcases and how each one is shown. */

import type { BiomeId } from '../biomes/world';

/** How long the chopping show runs, seconds. */
export const CHOP_END = 19;
/** How long the digging show in the mine runs, seconds. */
export const MINE_END = 12;

export const LOOK_THINGS = ['chop', 'mine'] as const;
export type LookThing = (typeof LOOK_THINGS)[number];
export const isThing = (s: string | null): s is LookThing =>
  (LOOK_THINGS as readonly string[]).includes(s ?? '');

export interface Thing {
  /** Radius of the glade it stands on. */
  stage: number;
  /** How long its show runs, seconds. */
  end: number;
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
};
