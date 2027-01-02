import { GRID } from '@/components/jungle/terrainBuild';

/**
 * The game's land, endless, in square pieces of a quadtree like the jungle's (terrainBuild.ts):
 * big coarse ones far off, fine ones near the eye, every piece the same GRID×GRID cells (one
 * shared index buffer) with a skirt against cracks. Unlike the jungle's plot the roots go on
 * forever: only those near the eye are looked at.
 */
export { GRID };
/** The biggest piece (8 m cells). */
export const ROOT_SIZE = 512;
/** The smallest piece (1 m cells). */
export const LEAF_SIZE = 64;
/** Roots are looked at this far around the eye (the camera sees 600 m). */
const REACH = 900;

export interface LandId {
  /** 0 = root (512 m) … 3 = leaf (64 m). */
  level: number;
  ix: number;
  iz: number;
}

export const landSize = (level: number): number => ROOT_SIZE / 2 ** level;
export const landKey = (n: LandId): string => `${n.level}:${n.ix}:${n.iz}`;
export const landMinX = (n: LandId): number => n.ix * landSize(n.level);
export const landMinZ = (n: LandId): number => n.iz * landSize(n.level);

/**
 * The pieces to draw for an eye at (x, y, z): a piece splits while the eye is nearer than
 * `detail` times its size (higher in the air, the land under you counts as farther).
 */
export function selectLand(
  x: number,
  y: number,
  z: number,
  detail: number,
  out: LandId[],
): LandId[] {
  out.length = 0;
  const visit = (level: number, ix: number, iz: number) => {
    const n = { level, ix, iz };
    const size = landSize(level);
    const x0 = landMinX(n);
    const z0 = landMinZ(n);
    const dx = Math.max(x0 - x, 0, x - (x0 + size));
    const dz = Math.max(z0 - z, 0, z - (z0 + size));
    const dist = Math.hypot(dx, dz, Math.max(0, y - 20) * 0.7);
    if (level === 0 && dist > REACH) return;
    if (size > LEAF_SIZE && dist < size * detail) {
      for (let k = 0; k < 4; k++) visit(level + 1, ix * 2 + (k & 1), iz * 2 + (k >> 1));
    } else {
      out.push(n);
    }
  };
  const r = Math.ceil(REACH / ROOT_SIZE) + 1;
  const cx = Math.floor(x / ROOT_SIZE);
  const cz = Math.floor(z / ROOT_SIZE);
  for (let iz = cz - r; iz <= cz + r; iz++)
    for (let ix = cx - r; ix <= cx + r; ix++) visit(0, ix, iz);
  return out;
}

/** How fine the land is by quality (the jungle's numbers). */
export const LAND_DETAIL = { ultra: 1, high: 0.9, low: 0.75 } as const;
