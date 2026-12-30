/** The world's showcases and how each one is shown. */

/** How long the chopping show runs, seconds. */
export const CHOP_END = 19;

export const LOOK_THINGS = ['chop'] as const;
export type LookThing = (typeof LOOK_THINGS)[number];
export const isThing = (s: string | null): s is LookThing =>
  (LOOK_THINGS as readonly string[]).includes(s ?? '');

export interface Thing {
  /** Radius of the glade it stands on. */
  stage: number;
  /** How long its show runs, seconds. */
  end: number;
  /** Camera spots round it: the eye (offset from the stage, up from the ground) and the aim. */
  views: Record<
    string,
    { dx: number; dz: number; up: number; ax: number; az: number; aim: number }
  >;
}

export const THINGS: Record<LookThing, Thing> = {
  chop: {
    stage: 16,
    end: CHOP_END,
    views: {
      front: { dx: -2, dz: 12.5, up: 1.7, ax: 2, az: 0, aim: 4.2 },
      close: { dx: -1.5, dz: 5.5, up: 1.5, ax: 0, az: 0, aim: 1.2 },
      side: { dx: 3, dz: 11, up: 2.6, ax: 4.5, az: 0, aim: 1 },
    },
  },
};
