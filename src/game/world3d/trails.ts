/**
 * Tracks in the wild: some herds (most rare ones) leave a line of footprints 30–50 m long
 * that leads to them. A 🐾 sign stands where the tracks begin; E there tells whose they are
 * and puts a 🎯 on the compass at the herd.
 */
import { createRng } from '@/game/rng';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { dist, type Circle, type Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';

export interface TrailStep extends Vec2 {
  /** Which way the foot points (radians). */
  angle: number;
}

/** A line of tracks: it begins here (the 🐾 sign) and leads to the herd at `to`. */
export interface Trail extends Vec2 {
  id: string;
  species: Species;
  to: Vec2;
  steps: TrailStep[];
}

export const TRAIL_CHANCE = { rare: 0.8, other: 0.12 };
export const TRAIL_STEP = 2.2;
const LENGTH = [30, 50] as const;
/** The tracks stop this far before the herd (it may have wandered a little). */
const STOP_SHORT = 6;

/** The herds' leaders: the first spot of each group (see placeDinos). */
interface Leader extends Vec2 {
  id: string;
  species: Species;
}

export function makeTrails(
  seed: number,
  leaders: readonly Leader[],
  height: (x: number, z: number) => number,
  zones: readonly Circle[],
): Trail[] {
  const trails: Trail[] = [];
  for (const herd of leaders) {
    const info = SPECIES[herd.species];
    if (info.flies || info.water) continue;
    let h = seed ^ 0x7a11;
    for (let i = 0; i < herd.id.length; i++) h = Math.imul(h ^ herd.id.charCodeAt(i), 16777619);
    const rng = createRng(h >>> 0);
    if (rng.next() >= (info.rare ? TRAIL_CHANCE.rare : TRAIL_CHANCE.other)) continue;
    const turn = rng.next() * Math.PI * 2;
    const length = LENGTH[0] + rng.next() * (LENGTH[1] - LENGTH[0]);
    // Try a few directions until the whole line is on dry land and outside the camps.
    for (let k = 0; k < 6; k++) {
      const a = turn + (k * Math.PI) / 3;
      const start = { x: herd.x + Math.sin(a) * length, z: herd.z + Math.cos(a) * length };
      const toHerd = a + Math.PI;
      const steps: TrailStep[] = [];
      let ok = true;
      for (let d = 0; d < length - STOP_SHORT; d += TRAIL_STEP / 2) {
        const side = steps.length % 2 === 0 ? 0.35 : -0.35;
        const p = {
          x: start.x + Math.sin(toHerd) * d + Math.cos(toHerd) * side,
          z: start.z + Math.cos(toHerd) * d - Math.sin(toHerd) * side,
        };
        if (height(p.x, p.z) < WATER_LEVEL + 0.3 || zones.some((z) => dist(z, p) < z.r + 2)) {
          ok = false;
          break;
        }
        steps.push({ ...p, angle: toHerd });
      }
      if (!ok || steps.length < 4) continue;
      trails.push({
        id: `${herd.id}/t`,
        species: herd.species,
        ...start,
        to: { x: herd.x, z: herd.z },
        steps,
      });
      break;
    }
  }
  return trails;
}
