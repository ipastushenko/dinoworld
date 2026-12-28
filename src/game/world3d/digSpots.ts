/**
 * Where digs can open: at the old giant bones lying about, and on clear flat ground all over
 * the valley, in every land (away from the labs and the mystery places). The game picks a few
 * of them at a time (see arch.ts).
 */
import { dist, type Circle, type Vec2 } from '@/game/world3d/geometry';
import type { LabSite } from '@/game/world3d/labs';
import type { Landmarks } from '@/game/world3d/landmarks';
import { clearGround, MYSTERY_RADIUS, type MysterySite } from '@/game/world3d/mystery';
import { WATER_LEVEL, type Biome, type TerrainNoise } from '@/game/world3d/noise';

export interface DigSpot extends Vec2 {
  id: string;
  biome: Biome;
  /** Metres from home. */
  d: number;
  /** At an old giant skeleton. */
  bones: boolean;
}

/** How far from home the spots go, the grid step and the least gap between two spots. */
const REACH = 2000;
const STEP = 70;
const SPACING = 110;
const cache = new Map<number, DigSpot[]>();

export function digSpotsOf(
  seed: number,
  noise: TerrainNoise,
  landmarks: Landmarks,
  zones: readonly Circle[],
  mysteries: readonly MysterySite[],
  labs: readonly LabSite[],
): DigSpot[] {
  const known = cache.get(seed);
  if (known) return known;
  const home = landmarks.home;
  const spot = (p: Vec2, biome: Biome, bones: boolean): DigSpot => ({
    id: `${Math.round(p.x)},${Math.round(p.z)}`,
    x: p.x,
    z: p.z,
    biome,
    d: dist(p, home),
    bones,
  });
  const spots: DigSpot[] = mysteries
    .filter((m) => m.kind === 'bones')
    .map((m) => spot(m, m.biome, true));
  const free = (p: Vec2) =>
    mysteries.every((m) => dist(m, p) > MYSTERY_RADIUS * 2 + 4) &&
    labs.every((l) => dist(l, p) > 22) &&
    spots.every((s) => dist(s, p) > SPACING);
  // A grid over the whole valley (a little shaken, so the spots do not stand in rows): every
  // land gets spots, the far ones too.
  for (let gx = -REACH; gx <= REACH; gx += STEP)
    for (let gz = -REACH; gz <= REACH; gz += STEP) {
      const j = Math.sin(gx * 12.9898 + gz * 78.233 + seed) * 43758.5453;
      const shake = (j - Math.floor(j) - 0.5) * STEP * 0.6;
      const p = { x: home.x + gx + shake, z: home.z + gz - shake };
      const d = dist(p, home);
      if (d > REACH) continue;
      const h = noise.base(p.x, p.z);
      if (h < WATER_LEVEL + 1.2) continue;
      const biome = noise.biome(p.x, p.z, h);
      if (biome === 'lake' || !free(p)) continue;
      if (clearGround(p, noise, landmarks, zones, biome)) spots.push(spot(p, biome, false));
    }
  if (cache.size > 4) cache.clear();
  cache.set(seed, spots);
  return spots;
}
