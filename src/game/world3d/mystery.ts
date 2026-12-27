/**
 * Mystery places in the wild, for the curious: giant bones, circles of old standing stones, an
 * abandoned camp of the lost expedition and old nests with broken shells. About half of the
 * biome patches have one, away from the patch's lost lab; most of them hide a diary page.
 */
import { createRng } from '@/game/rng';
import { dist, distToSegment, type Circle, type Vec2 } from '@/game/world3d/geometry';
import { patchSpots } from '@/game/world3d/labs';
import type { Landmarks } from '@/game/world3d/landmarks';
import { WATER_LEVEL, type Biome, type TerrainNoise } from '@/game/world3d/noise';

export type MysteryKind = 'bones' | 'stones' | 'camp' | 'nest';

export interface MysterySite extends Vec2 {
  /** Same id everywhere: its diary page is `mystery:<id>/p`. */
  id: string;
  kind: MysteryKind;
  biome: Biome;
  /** Which way it lies (radians). */
  angle: number;
  /** A diary page lies here. */
  page: boolean;
}

/** Chance that a biome patch has a mystery place, and that one holds a diary page. */
export const MYSTERY_CHANCE = 0.55;
export const PAGE_IN_PLACE = 0.65;
/** The ground a place takes: trees and buildings stay out of it. */
export const MYSTERY_RADIUS = 8;
/** How far from the patch's middle (where a lab may stand) a place is looked for. */
const OFFSET = [34, 44, 54] as const;
const MIN_HOME = 120;

/** What can be found in each biome. */
const KINDS: Record<Biome, readonly MysteryKind[]> = {
  forest: ['camp', 'nest'],
  pine: ['camp', 'stones'],
  meadow: ['stones', 'camp', 'bones'],
  rocky: ['stones', 'bones', 'nest'],
  desert: ['bones'],
  swamp: ['nest'],
  jungle: ['nest', 'camp'],
  snow: ['stones', 'bones'],
  volcano: ['bones', 'nest'],
  lake: [],
};

export const MYSTERY_ICON: Record<MysteryKind, string> = {
  bones: '🦴',
  stones: '🗿',
  camp: '🎒',
  nest: '🪺',
};

const cache = new Map<number, MysterySite[]>();

/** The mystery places of a world (the same every time for a seed). */
export function mysterySites(
  seed: number,
  noise: TerrainNoise,
  landmarks: Landmarks,
  zones: readonly Circle[],
): MysterySite[] {
  const known = cache.get(seed);
  if (known) return known;
  const sites: MysterySite[] = [];
  for (const spot of patchSpots(noise, landmarks, zones)) {
    const salt =
      Math.imul(Math.round(spot.x) + 1237, 0x27d4eb2f) ^
      Math.imul(Math.round(spot.z) + 3571, 0x165667b1);
    const rng = createRng((seed ^ salt) >>> 0);
    if (rng.next() >= MYSTERY_CHANCE) continue;
    const kinds = KINDS[spot.biome];
    const kind = kinds[Math.floor(rng.next() * kinds.length)];
    if (!kind) continue;
    const turn = rng.next() * Math.PI * 2;
    let at: Vec2 | null = null;
    for (let k = 0; k < 12 && !at; k++) {
      const a = turn + (k * Math.PI * 2) / 12;
      const r = OFFSET[k % OFFSET.length] ?? 40;
      const p = { x: spot.x + Math.sin(a) * r, z: spot.z + Math.cos(a) * r };
      if (clearGround(p, noise, landmarks, zones, spot.biome)) at = p;
    }
    if (!at) continue;
    sites.push({
      id: `${Math.round(at.x)},${Math.round(at.z)}`,
      x: at.x,
      z: at.z,
      kind,
      biome: spot.biome,
      angle: rng.next() * Math.PI * 2,
      page: rng.next() < PAGE_IN_PLACE,
    });
  }
  if (cache.size > 4) cache.clear();
  cache.set(seed, sites);
  return sites;
}

export function clearGround(
  p: Vec2,
  noise: TerrainNoise,
  landmarks: Landmarks,
  zones: readonly Circle[],
  biome: Biome,
): boolean {
  if (Math.hypot(p.x - landmarks.home.x, p.z - landmarks.home.z) < MIN_HOME) return false;
  if (zones.some((z) => dist(z, p) < z.r + MYSTERY_RADIUS + 4)) return false;
  if (landmarks.segments.some(([a, b]) => distToSegment(p, a, b) < MYSTERY_RADIUS + 4))
    return false;
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i === 8 ? 0 : MYSTERY_RADIUS;
    const x = p.x + Math.sin(a) * r;
    const z = p.z + Math.cos(a) * r;
    const h = noise.base(x, z);
    if (h < WATER_LEVEL + 1.2) return false;
    if (noise.biome(x, z, h) !== biome) return false;
  }
  // Gentle ground: stones and tents should not hang over a slope.
  const hs = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2;
    return noise.base(p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6);
  });
  return Math.max(...hs) - Math.min(...hs) < 3.5;
}

/** A point of the place, turned by its angle: `side` across, `along` lengthwise. */
export function placePoint(site: MysterySite, side: number, along: number): Vec2 {
  const c = Math.cos(site.angle);
  const s = Math.sin(site.angle);
  return { x: site.x + side * c + along * s, z: site.z - side * s + along * c };
}

/** Standing stones in a ring, the tent of the camp, the skull and ribs of the bones. */
export function mysterySolids(site: MysterySite): Circle[] {
  const at = (side: number, along: number, r: number) => ({ ...placePoint(site, side, along), r });
  switch (site.kind) {
    case 'stones':
      return [
        ...Array.from({ length: STONES }, (_, i) => {
          const a = (i / STONES) * Math.PI * 2;
          return at(Math.sin(a) * STONE_RING, Math.cos(a) * STONE_RING, 0.6);
        }),
        at(0, 1.8, 0.75),
      ];
    case 'bones':
      return [
        at(0, 5.6, 1.3),
        ...[-3, -1.5, 0, 1.5, 3].flatMap((z) => [at(-1.9, z, 0.3), at(1.9, z, 0.3)]),
      ];
    case 'camp':
      return [at(-2.6, 1.2, 1.5), at(2.2, -1.4, 0.55), at(2.4, 1.6, 0.45)];
    case 'nest':
      return [];
  }
}

export const STONES = 9;
export const STONE_RING = 5;

/** Where the diary page lies: inside the ribs, in the ring, by the fire, in the big nest. */
export function mysteryPage(site: MysterySite): Vec2 {
  switch (site.kind) {
    case 'stones':
      return placePoint(site, 0, -0.6);
    case 'bones':
      return placePoint(site, 0, 0.7);
    case 'camp':
      return placePoint(site, 0.2, -1.6);
    case 'nest':
      return placePoint(site, 0.4, 0.2);
  }
}

export const mysteryPageId = (site: MysterySite) => `mystery:${site.id}/p`;

/** The key a done place is kept under: the stones have a day (riddle) and a night (stars) one. */
export const placeKey = (id: string, kind: MysteryKind, night: boolean) =>
  kind === 'stones' ? `${id}/${night ? 'night' : 'day'}` : id;
