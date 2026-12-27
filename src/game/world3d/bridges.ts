import type { Vec2 } from '@/game/world3d/geometry';
import type { Landmarks } from '@/game/world3d/landmarks';
import { WATER_LEVEL, type TerrainNoise } from '@/game/world3d/noise';

/** A wooden bridge where a road crosses a river. */
export interface Bridge extends Vec2 {
  /** Direction of the road (radians, as the hero's angle: 0 = +z). */
  angle: number;
  /** Length of the deck in metres. */
  length: number;
}

/** How often the road is looked at for water. */
const STEP = 1.5;
/** The deck goes this far past the low part of the road (where it is held up flat). */
const OVERHANG = 0.6;
/** Longer crossings are lakes, not rivers: the road just keeps on its bank. */
const LONGEST = 48;

/**
 * Walks along every road and puts a bridge over each stretch where a river runs under it
 * (the road itself is raised above the water, the bridge is what it looks like).
 */
export function findBridges(noise: TerrainNoise, landmarks: Landmarks): Bridge[] {
  const out: Bridge[] = [];
  for (const road of landmarks.roads) {
    let wetFrom: Vec2 | null = null;
    let last: Vec2 | null = null;
    let dir = 0;
    // Real water somewhere under the stretch (not only a dip where a river fades out).
    let water = false;
    const close = (end: Vec2) => {
      if (!wetFrom || !water) {
        wetFrom = null;
        return;
      }
      const length = Math.hypot(end.x - wetFrom.x, end.z - wetFrom.z) + OVERHANG * 2;
      if (length <= LONGEST + OVERHANG * 2) {
        out.push({
          x: (wetFrom.x + end.x) / 2,
          z: (wetFrom.z + end.z) / 2,
          angle: dir,
          length,
        });
      }
      wetFrom = null;
    };
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1];
      const b = road[i];
      if (!a || !b) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(len / STEP));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        const river = noise.river(p.x, p.z);
        const h = noise.base(p.x, p.z);
        const wet = river !== null && river.k > 0.3 && h < WATER_LEVEL + 0.8;
        if (wet && !wetFrom) {
          wetFrom = p;
          water = false;
          dir = Math.atan2(b.x - a.x, b.z - a.z);
        }
        if (wet && h < WATER_LEVEL) water = true;
        if (!wet && wetFrom && last) close(last);
        last = p;
      }
    }
    if (last) close(last);
  }
  return out;
}
