import { createRng, pick, type Rng } from '@/game/rng';
import type { DinoColor, Species } from '@/game/types';
import { dist, distToSegment, type Circle, type Rect, type Vec2 } from '@/game/world3d/geometry';
import type { Landmarks, Segment } from '@/game/world3d/landmarks';
import { WATER_LEVEL, type Biome, type TerrainNoise } from '@/game/world3d/noise';

export const CHUNK_SIZE = 64;
export const WALL_HEIGHT = 2.6;
const WALL = 0.3;
const DOOR = 1.8;

export type BuildingKind = 'house' | 'center';

export interface Building {
  id: string;
  kind: BuildingKind;
  x: number;
  z: number;
  w: number;
  d: number;
  /** The door faces this way along z. */
  doorSide: -1 | 1;
  /** Ground level of the (flattened) floor. */
  floor: number;
  walls: Rect[];
  /** Whole outline, used for roofs and "is the hero inside". */
  rect: Rect;
}

export interface BoxSpot extends Vec2 {
  id: string;
  darts: number;
  /** A golden crate (one in every centre) holds an upgrade and is opened only once. */
  gold: boolean;
}

export interface DebrisSpot extends Vec2 {
  id: string;
  planks: number;
  metal: number;
}

export interface Bush extends Circle {
  id: string;
  egg: boolean;
}

export interface Tree extends Circle {
  /** Ground height at the trunk. */
  y: number;
  scale: number;
  tone: number;
  pine: boolean;
}

export interface FoodSpot extends Vec2 {
  id: string;
  kind: 'berry' | 'meat';
}

/** Where a wild dinosaur lives. It wanders around here and comes back after being caught. */
export interface DinoSpot extends Vec2 {
  id: string;
  species: Species;
  color: DinoColor;
  baby: boolean;
}

export interface Flower extends Vec2 {
  tone: number;
}

/** Things that decide the ground shape; generated without knowing the ground height. */
export interface ChunkFeatures {
  cx: number;
  cz: number;
  buildings: Omit<Building, 'floor'>[];
  /** Flat ground under buildings: centre, radius and height. */
  flat: (Circle & { level: number })[];
}

export interface ChunkData {
  key: string;
  cx: number;
  cz: number;
  buildings: Building[];
  boxes: BoxSpot[];
  debris: DebrisSpot[];
  trees: Tree[];
  rocks: Tree[];
  bushes: Bush[];
  food: FoodSpot[];
  flowers: Flower[];
  dinoSpots: DinoSpot[];
  solidCircles: Circle[];
  solidRects: Rect[];
}

export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;
export const chunkOf = (v: number) => Math.floor(v / CHUNK_SIZE);

/** Stable seed for one chunk. */
function chunkSeed(seed: number, cx: number, cz: number, salt: number): number {
  let h = (seed ^ Math.imul(cx, 0x27d4eb2d) ^ Math.imul(cz, 0x165667b1) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return (h ^ (h >>> 12)) >>> 0;
}

export interface WorldContext {
  seed: number;
  noise: TerrainNoise;
  landmarks: Landmarks;
  height: (x: number, z: number) => number;
  /** Road segments that pass near a chunk. */
  segmentsNear: (cx: number, cz: number) => Segment[];
}

/** Places that must stay clear of buildings and trees: cities and camps. */
export function landmarkZones(landmarks: Landmarks): Circle[] {
  return [
    { x: landmarks.home.x, z: landmarks.home.z, r: landmarks.home.half * 1.6 + 10 },
    { x: landmarks.farm.x, z: landmarks.farm.z, r: landmarks.farm.half * 1.45 + 3 },
    { x: landmarks.dark.x, z: landmarks.dark.z, r: landmarks.dark.half * 1.6 + 6 },
    ...landmarks.camps.map((c) => ({ x: c.x, z: c.z, r: 14 })),
  ];
}

function buildingWalls(b: Omit<Building, 'walls' | 'floor' | 'rect'>): Rect[] {
  const minX = b.x - b.w / 2;
  const maxX = b.x + b.w / 2;
  const minZ = b.z - b.d / 2;
  const maxZ = b.z + b.d / 2;
  const doorZ = b.doorSide === 1 ? maxZ - WALL : minZ;
  const backZ = b.doorSide === 1 ? minZ : maxZ - WALL;
  const doorX = b.kind === 'center' ? b.x - b.w / 4 : b.x;
  const walls: Rect[] = [
    { minX, maxX: minX + WALL, minZ, maxZ },
    { minX: maxX - WALL, maxX, minZ, maxZ },
    { minX, maxX, minZ: backZ, maxZ: backZ + WALL },
    { minX, maxX: doorX - DOOR / 2, minZ: doorZ, maxZ: doorZ + WALL },
    { minX: doorX + DOOR / 2, maxX, minZ: doorZ, maxZ: doorZ + WALL },
  ];
  if (b.kind === 'center') {
    walls.push(
      { minX: b.x - WALL / 2, maxX: b.x + WALL / 2, minZ, maxZ: b.z - DOOR / 2 },
      { minX: b.x - WALL / 2, maxX: b.x + WALL / 2, minZ: b.z + DOOR / 2, maxZ },
    );
  }
  return walls;
}

const nearRoad = (segments: Segment[], p: Vec2, margin: number) =>
  segments.some(([a, b]) => distToSegment(p, a, b) < margin);

export function generateFeatures(ctx: WorldContext, cx: number, cz: number): ChunkFeatures {
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0xb1d));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const centre = { x: x0 + CHUNK_SIZE / 2, z: z0 + CHUNK_SIZE / 2 };
  const zones = landmarkZones(ctx.landmarks);
  const segments = ctx.segmentsNear(cx, cz);
  const buildings: Omit<Building, 'floor'>[] = [];
  const fromHome = Math.hypot(centre.x, centre.z);

  const r = rng.next();
  const kinds: BuildingKind[] = [];
  if (fromHome > 110 && rng.next() < 0.13) kinds.push('center');
  if (r > 0.4) kinds.push('house');
  if (r > 0.85) kinds.push('house');

  for (const kind of kinds) {
    const [w, d] = kind === 'center' ? [12, 10] : [6, 5];
    const radius = Math.hypot(w, d) / 2;
    for (let attempt = 0; attempt < 30; attempt++) {
      const p = {
        x: x0 + 12 + rng.next() * (CHUNK_SIZE - 24),
        z: z0 + 12 + rng.next() * (CHUNK_SIZE - 24),
      };
      if (zones.some((zone) => dist(zone, p) < zone.r + radius + 4)) continue;
      if (nearRoad(segments, p, radius + 2.5)) continue;
      // Keep the flattened ground around each building apart.
      if (buildings.some((b) => dist(b, p) < radius + Math.hypot(b.w, b.d) / 2 + 18)) continue;
      if (ctx.noise.base(p.x, p.z) < WATER_LEVEL + 1.5) continue;
      const doorSide: -1 | 1 = rng.next() < 0.5 ? -1 : 1;
      const base = {
        id: `${chunkKey(cx, cz)}/h${buildings.length}`,
        kind,
        x: p.x,
        z: p.z,
        w,
        d,
        doorSide,
      };
      buildings.push({
        ...base,
        walls: buildingWalls(base),
        rect: { minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - d / 2, maxZ: p.z + d / 2 },
      });
      break;
    }
  }

  return {
    cx,
    cz,
    buildings,
    flat: buildings.map((b) => ({
      x: b.x,
      z: b.z,
      r: Math.hypot(b.w, b.d) / 2 + 1,
      level: Math.max(WATER_LEVEL + 1, Math.min(ctx.noise.base(b.x, b.z), 16)),
    })),
  };
}

const TREE_DENSITY: Record<Biome, number> = {
  forest: 0.75,
  pine: 0.9,
  meadow: 0.025,
  rocky: 0.15,
  lake: 0,
};
const ROCK_DENSITY: Record<Biome, number> = {
  forest: 0.1,
  pine: 0.15,
  meadow: 0.08,
  rocky: 0.9,
  lake: 0,
};
const BUSH_DENSITY: Record<Biome, number> = {
  forest: 0.8,
  pine: 0.4,
  meadow: 0.6,
  rocky: 0.2,
  lake: 0,
};
const FLOWER_DENSITY: Record<Biome, number> = {
  forest: 0.12,
  pine: 0.03,
  meadow: 0.9,
  rocky: 0.05,
  lake: 0,
};
const EGG_CHANCE = 0.16;

function boxesAndDebris(b: Building, rng: Rng): { boxes: BoxSpot[]; debris: DebrisSpot[] } {
  const inset = 0.9;
  const backZ = b.doorSide === 1 ? b.z - b.d / 2 + inset : b.z + b.d / 2 - inset;
  const left = b.x - b.w / 2 + inset;
  const right = b.x + b.w / 2 - inset;
  const spots: Vec2[] =
    b.kind === 'center'
      ? [
          { x: left, z: backZ },
          { x: b.x - inset, z: backZ },
          { x: b.x + inset, z: backZ },
          { x: right, z: backZ },
        ]
      : [{ x: left, z: backZ }, ...(rng.next() < 0.5 ? [{ x: right, z: backZ }] : [])];
  const boxes = spots.map((p, i) => ({
    ...p,
    id: `${b.id}/b${i}`,
    darts: b.kind === 'center' ? 8 : 5,
    gold: b.kind === 'center' && i === 3,
  }));
  const pile = (x: number, i: number): DebrisSpot => ({
    x,
    z: b.z,
    id: `${b.id}/d${i}`,
    planks: 2 + Math.floor(rng.next() * 3),
    metal: b.kind === 'center' ? 1 + Math.floor(rng.next() * 3) : Math.floor(rng.next() * 2),
  });
  const debris =
    b.kind === 'center' ? [pile(b.x - b.w / 4, 0), pile(b.x + b.w / 4, 1)] : [pile(b.x + 1, 0)];
  return { boxes, debris };
}

export function generateChunk(ctx: WorldContext, features: ChunkFeatures): ChunkData {
  const { cx, cz } = features;
  const key = chunkKey(cx, cz);
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0xc0ffee));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const zones = landmarkZones(ctx.landmarks);
  const segments = ctx.segmentsNear(cx, cz);
  const buildings: Building[] = features.buildings.map((b, i) => ({
    ...b,
    floor: features.flat[i]?.level ?? ctx.height(b.x, b.z),
  }));
  const taken: Circle[] = buildings.map((b) => ({
    x: b.x,
    z: b.z,
    r: Math.hypot(b.w, b.d) / 2 + 1.2,
  }));

  const boxes: BoxSpot[] = [];
  const debris: DebrisSpot[] = [];
  for (const b of buildings) {
    const inside = boxesAndDebris(b, rng);
    boxes.push(...inside.boxes);
    debris.push(...inside.debris);
  }

  const place = (
    tries: number,
    density: Record<Biome, number>,
    radius: (r: Rng) => number,
    roadMargin: number,
    solid: boolean,
  ): (Circle & { biome: Biome })[] => {
    const out: (Circle & { biome: Biome })[] = [];
    for (let i = 0; i < tries; i++) {
      const p = { x: x0 + rng.next() * CHUNK_SIZE, z: z0 + rng.next() * CHUNK_SIZE };
      const roll = rng.next();
      const r = radius(rng);
      const h = ctx.height(p.x, p.z);
      const biome = ctx.noise.biome(p.x, p.z, h);
      if (roll >= density[biome]) continue;
      if (h < WATER_LEVEL + 0.5) continue;
      if (zones.some((z) => dist(z, p) < z.r)) continue;
      if (taken.some((t) => dist(t, p) < t.r + r)) continue;
      if (nearRoad(segments, p, roadMargin)) continue;
      const item = { ...p, r, biome };
      out.push(item);
      if (solid) taken.push({ x: p.x, z: p.z, r: r + 0.6 });
    }
    return out;
  };

  const trees: Tree[] = place(
    110,
    TREE_DENSITY,
    (r) => 0.45 * (0.8 + r.next() * 0.8),
    2.6,
    true,
  ).map((t) => {
    const scale = t.r / 0.45;
    const pine = t.biome === 'pine' || (t.biome !== 'meadow' && rng.next() < 0.35);
    return { x: t.x, z: t.z, r: t.r, y: ctx.height(t.x, t.z), scale, tone: rng.next(), pine };
  });
  const rocks: Tree[] = place(45, ROCK_DENSITY, (r) => 0.7 * (0.6 + r.next() * 1.1), 2, true).map(
    (t) => ({
      x: t.x,
      z: t.z,
      r: t.r,
      y: ctx.height(t.x, t.z),
      scale: t.r / 0.7,
      tone: rng.next(),
      pine: false,
    }),
  );
  const bushes: Bush[] = place(40, BUSH_DENSITY, () => 0.7, 1.4, false).map((b, i) => ({
    x: b.x,
    z: b.z,
    r: b.r,
    id: `${key}/u${i}`,
    egg: rng.next() < EGG_CHANCE,
  }));
  const food: FoodSpot[] = place(
    5,
    { forest: 0.6, pine: 0.4, meadow: 0.8, rocky: 0.3, lake: 0 },
    () => 0.4,
    0,
    false,
  ).map((f, i) => ({
    x: f.x,
    z: f.z,
    id: `${key}/f${i}`,
    kind: rng.next() < 0.5 ? 'berry' : 'meat',
  }));
  const flowers: Flower[] = place(90, FLOWER_DENSITY, () => 0.2, 1, false).map((f) => ({
    x: f.x,
    z: f.z,
    tone: rng.next(),
  }));

  const dinoSpots = placeDinos(ctx, cx, cz, taken);

  return {
    key,
    cx,
    cz,
    buildings,
    boxes,
    debris,
    trees,
    rocks,
    bushes,
    food,
    flowers,
    dinoSpots,
    solidCircles: [...trees, ...rocks],
    solidRects: buildings.flatMap((b) => b.walls),
  };
}

/** No predators this close to home, so the first walk is calm. */
export const SAFE_RADIUS = 130;
const HERD_CHANCE = 0.55;
export const RARE_COLOR_CHANCE = 0.06;
export const BABY_CHANCE = 0.2;

/** Who lives where: [species, weight]. Rare species only far from home. */
const BIOME_DINOS: Record<Biome, [Species, number][]> = {
  meadow: [
    ['longneck', 4],
    ['triceratops', 3],
    ['ptero', 1],
    ['raptor', 1],
  ],
  forest: [
    ['raptor', 3],
    ['triceratops', 2],
    ['ankylo', 2],
    ['longneck', 1],
    ['trex', 1],
  ],
  pine: [
    ['raptor', 3],
    ['ankylo', 2],
    ['trex', 2],
  ],
  rocky: [
    ['ptero', 3],
    ['trex', 2],
    ['ankylo', 2],
  ],
  lake: [
    ['spino', 3],
    ['ptero', 3],
    ['longneck', 1],
  ],
};

function pickSpecies(rng: Rng, biome: Biome, fromHome: number): Species | null {
  const options = BIOME_DINOS[biome].filter(([s]) => {
    const info = SPECIES_RULES[s];
    return fromHome >= (info.predator ? SAFE_RADIUS : 0) && fromHome >= info.minDistance;
  });
  const total = options.reduce((n, [, w]) => n + w, 0);
  let roll = rng.next() * total;
  for (const [s, w] of options) {
    roll -= w;
    if (roll < 0) return s;
  }
  return null;
}

/** How far from home each species starts to appear. */
const SPECIES_RULES: Record<Species, { predator: boolean; minDistance: number }> = {
  trex: { predator: true, minDistance: 250 },
  longneck: { predator: false, minDistance: 0 },
  raptor: { predator: true, minDistance: 130 },
  triceratops: { predator: false, minDistance: 60 },
  ptero: { predator: false, minDistance: 150 },
  ankylo: { predator: false, minDistance: 150 },
  spino: { predator: true, minDistance: 300 },
};

/** Where a species lives: its biomes, and how far from home it starts to appear. */
export function habitat(species: Species): { biomes: Biome[]; from: number } {
  const biomes = (Object.keys(BIOME_DINOS) as Biome[]).filter((b) =>
    BIOME_DINOS[b].some(([s]) => s === species),
  );
  const rule = SPECIES_RULES[species];
  return { biomes, from: Math.max(rule.minDistance, rule.predator ? SAFE_RADIUS : 0) };
}

function rollColor(rng: Rng): DinoColor {
  if (rng.next() >= RARE_COLOR_CHANCE) return 'normal';
  return pick(rng, ['gold', 'white', 'striped'] as const) ?? 'gold';
}

function placeDinos(ctx: WorldContext, cx: number, cz: number, taken: Circle[]): DinoSpot[] {
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0xd1d0));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const zones = landmarkZones(ctx.landmarks);
  const spots: DinoSpot[] = [];
  const groups = rng.next() < 0.5 ? 1 : rng.next() < 0.5 ? 2 : 0;
  for (let g = 0; g < groups; g++) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const p = {
        x: x0 + 6 + rng.next() * (CHUNK_SIZE - 12),
        z: z0 + 6 + rng.next() * (CHUNK_SIZE - 12),
      };
      const h = ctx.height(p.x, p.z);
      const biome = ctx.noise.biome(p.x, p.z, h);
      // Lake animals stand on the shore.
      if (h < WATER_LEVEL + 0.3) continue;
      if (zones.some((z) => dist(z, p) < z.r + 4)) continue;
      if (taken.some((t) => dist(t, p) < t.r + 1.5)) continue;
      const near = h < WATER_LEVEL + 2 ? 'lake' : biome;
      const species = pickSpecies(rng, near, Math.hypot(p.x, p.z));
      if (!species) break;
      const herd = !SPECIES_RULES[species].predator || species === 'raptor';
      const count = herd && rng.next() < HERD_CHANCE ? 2 + Math.floor(rng.next() * 2) : 1;
      for (let i = 0; i < count; i++) {
        spots.push({
          id: `${chunkKey(cx, cz)}/w${spots.length}`,
          x: p.x + (i === 0 ? 0 : (rng.next() - 0.5) * 6),
          z: p.z + (i === 0 ? 0 : (rng.next() - 0.5) * 6),
          species,
          color: rollColor(rng),
          baby: i > 0 && rng.next() < BABY_CHANCE * 2,
        });
      }
      break;
    }
  }
  return spots;
}
