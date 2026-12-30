import { polyline } from '@/components/jungle/jungleLayout';
import { snort } from '@/game/audio/synth';

import type { BiomeRecipe } from '../biomes/recipe';
import type { BiomeWorld } from '../biomes/world';

import { chirpSound } from './sounds';
import { stageSpot } from './stage';

/**
 * The farm's plan, in metres from the middle of its glade (+z towards the gate): the pens and
 * where things stand. The dinosaurs walk winding trails inside their pens (back and forth, as
 * in the biome scenes), so the T-rex stays in its pen and the long-necks graze in theirs; the
 * pterosaurs circle over the farm and sit on the aviary's perches.
 */

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export const FARM_HALF = 48;
export const DIPLO_PEN: Rect = { x0: -44, z0: -30, x1: -8, z1: 4 };
export const REX_PEN: Rect = { x0: 8, z0: -30, x1: 38, z1: 0 };
export const AVIARY = { x: 0, z: -41, r: 8.5 };
export const BARN = { x: 0, z: -17 };
export const GREENHOUSE = { x: 18, z: 16 };
export const NEST = { x: 12, z: 19 };
export const GARDEN = { x: -24, z: 15 };
export const MILL = { x: -36, z: 30 };

/** A winding trail through rounded corners (the animals turn smoothly). */
function winding(points: readonly [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  points.forEach((p, i) => {
    const prev = points[i - 1];
    const next = points[i + 1];
    if (!prev || !next) {
      out.push(p);
      return;
    }
    const cut = 3.5;
    const toward = (q: readonly [number, number], d: number): [number, number] => {
      const dx = q[0] - p[0];
      const dz = q[1] - p[1];
      const l = Math.hypot(dx, dz) || 1;
      return [p[0] + (dx / l) * d, p[1] + (dz / l) * d];
    };
    const a = toward(prev, cut);
    const b = toward(next, cut);
    out.push(
      a,
      [((a[0] + b[0]) / 2) * 0.5 + p[0] * 0.5, ((a[1] + b[1]) / 2) * 0.5 + p[1] * 0.5],
      b,
    );
  });
  return out;
}

const HERD = winding([
  [-39, -25],
  [-13, -25],
  [-13, -15],
  [-39, -15],
  [-39, -5],
  [-14, -5],
]);
const REX = winding([
  [13, -25],
  [33, -25],
  [33, -15],
  [13, -15],
  [13, -6],
  [31, -6],
]);

/** The pterosaurs' perches on the aviary (local; height above the ground). */
export const PERCHES = [0.6, 2.2, 3.8, 5.4].map((a) => ({
  x: AVIARY.x + Math.cos(a) * (AVIARY.r - 1.2),
  z: AVIARY.z + Math.sin(a) * (AVIARY.r - 1.2),
  y: 8.6,
  heading: a + Math.PI / 2,
}));

/** The biome's world with the farm's trails and flock put in (the glade's land stays). */
export function farmWorld(w: BiomeWorld): BiomeWorld {
  const s = stageSpot(w);
  const at = (p: readonly [number, number]): [number, number] => [s.x + p[0], s.z + p[1]];
  return {
    ...w,
    herdTrail: polyline(HERD.map(at), 1),
    rexTrail: polyline(REX.map(at), 1),
    flock: {
      cx: s.x + AVIARY.x,
      cz: s.z + AVIARY.z - 10,
      height: 26,
      colorings: w.flock.colorings,
      seats: PERCHES.map((p) => ({ x: s.x + p.x, z: s.z + p.z, y: p.y, heading: p.heading })),
    },
    flocks: [],
  };
}

/** The farm's sound over the biome's: a snort from the pens, little ones chirping. */
export function farmRecipe(base: BiomeRecipe): BiomeRecipe {
  return {
    ...base,
    sound: {
      ...base.sound,
      calls: [
        ...(base.sound.calls ?? []),
        { play: snort, day: 0.04, night: 0.01 },
        { play: chirpSound, day: 0.05, night: 0 },
      ],
    },
  };
}
