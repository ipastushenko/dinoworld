import { fbm, smoothstep } from '@/components/jungle/noise';
import type { DecorKind, TreeKind } from '@/game/world3d/chunk';
import type { Biome } from '@/game/world3d/noise';

/**
 * Which new plants grow in each of the game's ten places, and where (pure data: the land worker
 * lays them out, the main thread draws them, plantKinds.ts). Three sources:
 * - the game's own trees, rocks and bushes of each chunk (the hero bumps into the trees and the
 *   rocks, so the drawing stands exactly where the rules do), each drawn by the place's kind;
 * - the chunk's biome marks (reeds, ferns, boulders, drifts...), also by the place's kinds;
 * - the ground cover (grass, flowers, moss, reeds in the shallows, lilies on the water), strewn
 *   on a grid of its own around the hero, as in the showcases of the places.
 */

/** A point of the land for the cover's chances. */
export interface PlantGround {
  /** Height over the water (below 0: under it). */
  h: number;
  /** Distance to the trodden earth of a road, a town or a camp, metres (capped at 20). */
  path: number;
  /** How thick the plants are here, 0.25..1 (slow patches). */
  f: number;
}

export interface CoverSpec {
  /** The kind's name (with its place: `forest/fern`). */
  name: string;
  /** Grid step, metres: about the distance between two plants where they are thickest. */
  spacing: number;
  size: readonly [number, number];
  /** Lowest ground over the water (default 0.25 m); below 0 it grows in the water. */
  above?: number;
  /** Floats on the water where it is deeper (lilies, duckweed). */
  float?: boolean;
  /** Steepest ground (1 - normal.y); default 0.35. */
  steep?: number;
  chance: (x: number, z: number, g: PlantGround) => number;
}

export interface Pick {
  name: string;
  size: readonly [number, number];
  /** The share of the rules' places drawn (bushes are only for the eyes: thinned). */
  keep?: number;
}

export interface BiomePlan {
  /** The chunk's trees, by the game's kind of tree (the first one is for any other). */
  trees: Partial<Record<TreeKind, readonly Pick[]>> & { leafy: readonly Pick[] };
  rock: Pick;
  bush: Pick;
  cover: readonly CoverSpec[];
  decor: Partial<Record<DecorKind, Pick>>;
}

/** Thick and thin patches of plants, a few hundred metres across. */
export const thickness = (x: number, z: number) =>
  0.25 + 0.75 * smoothstep(-0.25, 0.35, fbm(x / 90, z / 90, 3, 41));

const patches = (x: number, z: number, s: number, seed: number) =>
  smoothstep(-0.05, 0.25, fbm(x / s, z / s, 3, seed));

const off = (from: number, to: number) => (g: PlantGround) => smoothstep(from, to, g.path);

const OAK: Pick = { name: 'forest/oak', size: [0.7, 1.15] };
const OAK_GOLD: Pick = { name: 'forest/oak-gold', size: [0.7, 1.1] };
const SPRUCE: Pick = { name: 'pine/spruce', size: [0.75, 1.2] };
const BURNT: Pick = { name: 'volcano/burnt', size: [0.8, 1.3] };
const PALM: Pick = { name: 'jungle/palm', size: [0.8, 1.2] };
const WILLOW: Pick = { name: 'lake/willow', size: [0.75, 1.15] };
const FERN: Pick = { name: 'forest/fern', size: [0.7, 1.3] };
const FLOWERS: Pick = { name: 'forest/flowers', size: [0.8, 1.3] };
const REEDS: Pick = { name: 'swamp/reeds', size: [0.7, 1.3] };
const MOSS: Pick = { name: 'pine/moss', size: [0.8, 1.3] };
const DRYBUSH: Pick = { name: 'desert/drybush', size: [0.7, 1.2] };

const stone = (look: string, big = 1): Pick => ({
  name: `stone/${look}`,
  size: [0.9 * big, 1.5 * big],
});

export const PLANS: Record<Biome, BiomePlan> = {
  forest: {
    trees: { leafy: [OAK, OAK, OAK_GOLD], pine: [SPRUCE] },
    rock: stone('moss'),
    bush: FERN,
    cover: [
      { name: 'forest/fern', spacing: 3.2, size: [0.7, 1.3], chance: (_x, _z, g) => g.f * 0.45 },
      {
        name: 'forest/flowers',
        spacing: 1.7,
        size: [0.8, 1.3],
        chance: (_x, _z, g) => (0.5 - g.f * 0.4) * off(1.4, 3)(g),
      },
    ],
    decor: {},
  },
  pine: {
    trees: { leafy: [SPRUCE] },
    rock: stone('moss'),
    bush: { name: 'pine/bilberry', size: [0.8, 1.3] },
    cover: [
      { name: 'pine/bilberry', spacing: 2.4, size: [0.7, 1.2], chance: (_x, _z, g) => g.f * 0.5 },
      {
        name: 'pine/moss',
        spacing: 2.6,
        size: [0.8, 1.3],
        chance: (_x, _z, g) => (0.25 + (1 - g.f) * 0.3) * off(1.4, 3)(g),
      },
    ],
    decor: { moss: MOSS },
  },
  meadow: {
    trees: { leafy: [{ name: 'meadow/linden', size: [0.8, 1.2] }] },
    rock: stone('grey'),
    bush: { name: 'meadow/bush', size: [0.45, 0.8], keep: 0.35 },
    cover: [
      {
        name: 'meadow/grass',
        spacing: 1.5,
        size: [0.8, 1.3],
        chance: (_x, _z, g) => 0.85 * off(1.4, 3)(g),
      },
      {
        name: 'meadow/poppies',
        spacing: 1.7,
        size: [0.8, 1.2],
        chance: (x, z, g) => patches(x, z, 40, 63) * 0.75 * off(1.4, 3)(g),
      },
    ],
    decor: {},
  },
  rocky: {
    trees: { leafy: [{ name: 'rocky/pine', size: [0.8, 1.2] }], pine: [SPRUCE] },
    rock: stone('grey', 1.2),
    bush: { name: 'rocky/lichen', size: [1, 1.6] },
    cover: [
      {
        name: 'rocky/grass',
        spacing: 1.6,
        size: [0.7, 1.2],
        steep: 0.5,
        chance: (_x, _z, g) => 0.55 * off(1.4, 3)(g),
      },
      { name: 'rocky/lichen', spacing: 3, size: [0.7, 1.3], steep: 0.7, chance: () => 0.3 },
    ],
    decor: {
      boulders: stone('grey', 0.5),
      scree: stone('grey', 0.25),
      moss: MOSS,
      alpineFlower: FLOWERS,
    },
  },
  lake: {
    trees: { leafy: [WILLOW] },
    rock: stone('grey'),
    bush: { name: 'lake/reeds', size: [0.7, 1.2] },
    cover: [
      {
        name: 'lake/reeds',
        spacing: 2.2,
        size: [0.7, 1.2],
        above: -0.9,
        chance: (x, z, g) =>
          g.h < 0.6 && g.h > -0.9
            ? 0.75 * smoothstep(-0.3, 0.1, fbm(x / 25, z / 25, 2, 82)) * off(2, 4)(g)
            : 0,
      },
      {
        name: 'lake/lilies',
        spacing: 3.2,
        size: [0.8, 1.3],
        above: -8,
        float: true,
        chance: (x, z, g) =>
          g.h < -0.6 && g.h > -3.5 ? 0.6 * smoothstep(-0.15, 0.15, fbm(x / 30, z / 30, 2, 83)) : 0,
      },
      {
        name: 'meadow/grass',
        spacing: 1.8,
        size: [0.7, 1.1],
        chance: (_x, _z, g) => 0.5 * off(1.4, 3)(g),
      },
    ],
    decor: { reed: { name: 'lake/reeds', size: [0.8, 1.3] }, boulders: stone('grey', 0.5) },
  },
  desert: {
    trees: { leafy: [{ name: 'desert/cactus', size: [0.8, 1.2] }], palm: [PALM] },
    rock: stone('sand', 1.1),
    bush: DRYBUSH,
    cover: [
      {
        name: 'desert/drybush',
        spacing: 6,
        size: [0.7, 1.2],
        chance: (_x, _z, g) => 0.28 * off(2.5, 4)(g),
      },
    ],
    decor: {
      dryBush: DRYBUSH,
      dune: { name: 'desert/dune', size: [0.8, 1.2] },
    },
  },
  swamp: {
    trees: { leafy: [{ name: 'swamp/willow', size: [0.8, 1.2] }], dead: [BURNT] },
    rock: stone('moss'),
    bush: { name: 'swamp/hummock', size: [0.9, 1.5] },
    cover: [
      {
        name: 'swamp/reeds',
        spacing: 2.3,
        size: [0.7, 1.3],
        above: -0.7,
        chance: (_x, _z, g) => (g.h < 0.55 ? 0.75 : 0.04) * off(2, 4)(g),
      },
      {
        name: 'swamp/duckweed',
        spacing: 2.6,
        size: [0.7, 1.4],
        above: -4,
        float: true,
        chance: (x, z, g) =>
          g.h < -0.2 ? 0.5 * smoothstep(-0.2, 0.2, fbm(x / 20, z / 20, 2, 72)) : 0,
      },
      {
        name: 'swamp/hummock',
        spacing: 3.2,
        size: [0.7, 1.2],
        above: 0.05,
        chance: (_x, _z, g) => (g.h < 0.9 ? 0.3 : 0.06) * off(2, 4)(g),
      },
    ],
    decor: { reed: REEDS, fern: FERN },
  },
  jungle: {
    trees: { leafy: [{ name: 'jungle/tree', size: [0.85, 1.25] }], palm: [PALM] },
    rock: stone('moss'),
    bush: { name: 'jungle/banana', size: [0.8, 1.3] },
    cover: [
      { name: 'jungle/fern', spacing: 1.9, size: [0.8, 1.4], chance: (_x, _z, g) => 0.5 * g.f },
      {
        name: 'jungle/grass',
        spacing: 1.6,
        size: [0.8, 1.2],
        chance: (_x, _z, g) => (0.55 - 0.3 * g.f) * off(1.4, 3)(g),
      },
    ],
    decor: {
      fern: { name: 'jungle/fern', size: [1, 1.6] },
      bigLeaf: { name: 'jungle/ear', size: [0.8, 1.3] },
      jungleFlower: { name: 'jungle/banana', size: [0.7, 1.1] },
    },
  },
  snow: {
    trees: { leafy: [{ name: 'snow/spruce', size: [0.75, 1.2] }], dead: [BURNT] },
    rock: stone('snow', 1.1),
    bush: { name: 'snow/drygrass', size: [1, 1.5] },
    cover: [
      {
        name: 'snow/drygrass',
        spacing: 2.4,
        size: [0.7, 1.2],
        chance: (_x, _z, g) => (0.3 + (1 - g.f) * 0.2) * off(1.4, 3)(g),
      },
    ],
    decor: { drift: { name: 'snow/drift', size: [0.8, 1.3] } },
  },
  volcano: {
    trees: { leafy: [BURNT] },
    rock: stone('ash', 1.1),
    bush: { name: 'volcano/fern', size: [0.8, 1.2] },
    cover: [
      {
        name: 'volcano/ashgrass',
        spacing: 2.2,
        size: [0.7, 1.3],
        steep: 0.6,
        chance: (x, z, g) => 0.3 * patches(x, z, 30, 91) * off(1.4, 3)(g),
      },
      {
        name: 'volcano/fern',
        spacing: 2.8,
        size: [0.7, 1.3],
        steep: 0.8,
        chance: (x, z, g) => 0.18 * patches(x, z, 45, 92) * off(1.6, 3.5)(g),
      },
    ],
    decor: { lavaRock: stone('ash', 0.6) },
  },
};

/** Every kind the plan names (the main thread makes them all at the start). */
export function plannedKinds(): string[] {
  const names = new Set<string>();
  for (const plan of Object.values(PLANS)) {
    for (const list of Object.values(plan.trees)) for (const p of list) names.add(p.name);
    names.add(plan.rock.name);
    names.add(plan.bush.name);
    for (const c of plan.cover) names.add(c.name);
    for (const p of Object.values(plan.decor)) names.add(p.name);
  }
  return [...names].sort();
}

/** The biome marks drawn as plants here (the rest: DecorView). */
export const PLANT_DECOR: ReadonlySet<DecorKind> = new Set(
  Object.values(PLANS).flatMap((p) => Object.keys(p.decor) as DecorKind[]),
);
