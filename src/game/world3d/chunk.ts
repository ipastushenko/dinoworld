import { createRng, pick, type Rng } from '@/game/rng';
import { ALL_SPECIES, SPECIES, WILD_RARE_COLORS } from '@/game/species';
import type { DinoColor, Species } from '@/game/types';
import { dist, distToSegment, type Circle, type Rect, type Vec2 } from '@/game/world3d/geometry';
import {
  flaskId,
  LAB_D,
  LAB_W,
  labBuildingId,
  labSites,
  type FlaskPuzzle,
} from '@/game/world3d/labs';
import { FARM_HALF_MAX, type Landmarks, type Segment } from '@/game/world3d/landmarks';
import {
  MYSTERY_RADIUS,
  mysteryPage,
  mysteryPageId,
  mysterySites,
  mysterySolids,
  type MysterySite,
} from '@/game/world3d/mystery';
import {
  BIOME_INFO,
  BLEND_RADIUS,
  WATER_LEVEL,
  type Biome,
  type TerrainNoise,
} from '@/game/world3d/noise';
import {
  portalFlat,
  portalSolids,
  PORTAL_RADIUS,
  type PortalMap,
  type PortalSite,
} from '@/game/world3d/portals';
import { makeTrails, type Trail } from '@/game/world3d/trails';
import type { Wonder } from '@/game/world3d/wonders';

export const CHUNK_SIZE = 64;
export const WALL_HEIGHT = 2.6;
const WALL = 0.3;
const DOOR = 1.8;

/** An old house, an abandoned centre (with a golden crate) or a lost lab (with a flask). */
export type BuildingKind = 'house' | 'center' | 'lab';

/**
 * How an old expedition building looks. It depends on the biome (and, rarely, it is a hangar
 * anywhere); the size, doors, crates and debris stay the same for every look.
 */
export type BuildingStyle =
  'forester' | 'ranger' | 'stilt' | 'adobe' | 'log' | 'cave' | 'fieldLab' | 'hangar';

export const STYLE_OF_BIOME: Record<Biome, BuildingStyle> = {
  forest: 'forester',
  pine: 'forester',
  meadow: 'ranger',
  rocky: 'cave',
  lake: 'ranger',
  desert: 'adobe',
  swamp: 'stilt',
  jungle: 'stilt',
  snow: 'log',
  volcano: 'fieldLab',
};
/** One building in this many is an old hangar, wherever it stands. */
export const HANGAR_CHANCE = 0.08;

/** The look of a building: from its biome, without any random numbers of the chunk. */
export function buildingStyle(biome: Biome, id: string): BuildingStyle {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000003;
  return (h % 1000) / 1000 < HANGAR_CHANCE ? 'hangar' : STYLE_OF_BIOME[biome];
}

/**
 * How far an old building has fallen apart:
 * - wild: the walls stand, the roof is half gone, ivy and moss everywhere;
 * - half: one front corner has fallen in (a way in), only rafters are left of the roof;
 * - ruin: low broken walls with wide gaps, no roof, a tree growing inside.
 * Lost labs keep their own look ('wild').
 */
export type Decay = 'wild' | 'half' | 'ruin';

const idHash = (id: string, salt: number) => {
  let h = salt;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000003;
  return (h % 1000) / 1000;
};

/** The decay of a building: from its id, so it is the same every time. */
export function decayOf(kind: BuildingKind, id: string): Decay {
  if (kind === 'lab') return 'wild';
  const r = idHash(id, 101);
  // Centres keep room for their crates: never a heap of stones.
  if (kind === 'center') return r < 0.45 ? 'wild' : 'half';
  return r < 0.3 ? 'wild' : r < 0.75 ? 'half' : 'ruin';
}

/** Which front corner fell in (-1: the low-x one, 1: the high-x one). */
export const fallenSide = (id: string): -1 | 1 => (idHash(id, 211) < 0.5 ? -1 : 1);

/** A ruin has no roof at all. */
export const hasRoof = (b: Pick<Building, 'decay'>) => b.decay !== 'ruin';

export interface Building {
  id: string;
  kind: BuildingKind;
  style: BuildingStyle;
  decay: Decay;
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

/** The glowing flask in a lost lab: a rare dinosaur sleeps in it until its puzzle is solved. */
export interface FlaskSpot extends Vec2 {
  id: string;
  biome: Biome;
  puzzle: FlaskPuzzle;
}

export interface DebrisSpot extends Vec2 {
  id: string;
  planks: number;
  metal: number;
}

export interface Bush extends Circle {
  id: string;
}

export interface Tree extends Circle {
  /** Stable id (`chunk/t3`, rocks `chunk/r3`): a cut tree is kept by it. */
  id: string;
  /** Ground height at the trunk. */
  y: number;
  scale: number;
  tone: number;
  kind: TreeKind;
  biome: Biome;
}

/** How a tree (or a rock, for `kind: 'rock'`) looks. */
export type TreeKind = 'leafy' | 'pine' | 'palm' | 'cactus' | 'dead' | 'rock';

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

/** A page of the lost expedition's diary, left in an old house or a lost lab. */
export interface PageSpot extends Vec2 {
  id: string;
}

/** About two of every five old houses hold a diary page; every lost lab holds one. */
export const PAGE_CHANCE = 0.4;

/** Where the diary page of a building lies, if it has one. */
export function pageOf(b: Building): PageSpot | null {
  if (b.kind === 'lab') return { id: `${b.id}/p`, x: b.x + b.w / 4, z: b.z };
  if (b.kind !== 'house' || idHash(b.id, 307) >= PAGE_CHANCE) return null;
  // On the floor in the middle of the room, left of the debris pile.
  return { id: `${b.id}/p`, x: b.x - 1.1, z: b.z };
}

export interface ChunkData {
  key: string;
  cx: number;
  cz: number;
  buildings: Building[];
  boxes: BoxSpot[];
  debris: DebrisSpot[];
  flasks: FlaskSpot[];
  pages: PageSpot[];
  /** Mystery places whose middle is in this chunk (see mystery.ts). */
  mystery: MysterySite[];
  /** Portal arches whose middle is in this chunk (see portals.ts). */
  portals: PortalSite[];
  trees: Tree[];
  rocks: Tree[];
  bushes: Bush[];
  food: FoodSpot[];
  flowers: Flower[];
  /** Things that make a biome look like itself (only for the eyes). */
  decor: Decor[];
  dinoSpots: DinoSpot[];
  /** Tracks that lead to some herds of this chunk (see trails.ts). */
  trails: Trail[];
  solidCircles: Circle[];
  solidRects: Rect[];
}

/**
 * Biome marks: reeds and puddles in swamps, snowdrifts, dunes and old skeletons in deserts,
 * lava rocks and smoking vents on volcanoes.
 */
export type DecorKind =
  | 'reed'
  | 'puddle'
  | 'drift'
  | 'dune'
  | 'skeleton'
  | 'lavaRock'
  | 'vent'
  | 'jeep'
  | 'wreck'
  /** Jungle: lianas hanging from the trees, ferns, big leaves, bright flowers. */
  | 'liana'
  | 'fern'
  | 'bigLeaf'
  | 'jungleFlower'
  /** Rocks: groups of boulders, scree, moss, little mountain flowers. */
  | 'boulders'
  | 'scree'
  | 'moss'
  | 'alpineFlower'
  /** Desert: dry bushes, tumbleweeds rolling in the wind, ripples in the sand. */
  | 'dryBush'
  | 'tumbleweed'
  | 'ripple';

export interface Decor extends Vec2 {
  kind: DecorKind;
  /** Size, 1 = usual. */
  s: number;
  rot: number;
}

/** How many tries per chunk, and how often each try sticks, for each mark in its biome. */
const DECOR_RULES: { kind: DecorKind; biome: Biome; tries: number; chance: number }[] = [
  { kind: 'reed', biome: 'swamp', tries: 40, chance: 0.7 },
  { kind: 'puddle', biome: 'swamp', tries: 10, chance: 0.6 },
  { kind: 'drift', biome: 'snow', tries: 18, chance: 0.7 },
  { kind: 'dune', biome: 'desert', tries: 8, chance: 0.6 },
  { kind: 'lavaRock', biome: 'volcano', tries: 16, chance: 0.6 },
  { kind: 'vent', biome: 'volcano', tries: 2, chance: 0.5 },
];
/** Plants and stones of the jungle, the rocks and the desert (looks only, nothing solid). */
const PLANT_RULES: { kind: DecorKind; biome: Biome; tries: number; chance: number }[] = [
  { kind: 'fern', biome: 'jungle', tries: 34, chance: 0.75 },
  { kind: 'bigLeaf', biome: 'jungle', tries: 18, chance: 0.65 },
  { kind: 'jungleFlower', biome: 'jungle', tries: 16, chance: 0.6 },
  { kind: 'fern', biome: 'swamp', tries: 8, chance: 0.5 },
  { kind: 'boulders', biome: 'rocky', tries: 8, chance: 0.6 },
  { kind: 'scree', biome: 'rocky', tries: 12, chance: 0.6 },
  { kind: 'moss', biome: 'rocky', tries: 14, chance: 0.6 },
  { kind: 'alpineFlower', biome: 'rocky', tries: 16, chance: 0.6 },
  { kind: 'moss', biome: 'pine', tries: 6, chance: 0.5 },
  { kind: 'dryBush', biome: 'desert', tries: 12, chance: 0.6 },
  { kind: 'tumbleweed', biome: 'desert', tries: 3, chance: 0.5 },
  { kind: 'ripple', biome: 'desert', tries: 12, chance: 0.6 },
];
/** Two of every three jungle trees carry a liana. */
const LIANA_CHANCE = 0.65;
/** One desert chunk in this many has an old dinosaur skeleton, with a crate inside. */
const SKELETON_CHANCE = 0.18;
/** Rare leftovers of old expeditions in any land biome: an overturned jeep, a broken helicopter. */
const WRECK_CHANCE = 0.035;
/** Wrecks are solid: the hero walks around them. */
export const WRECK_RADIUS = 1.6;
export const SKELETON_DARTS = 5;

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
  /** The big forms of the places near a point (wonders.ts). */
  wonders: (x: number, z: number, r: number) => Wonder[];
  /** Places kept clear: the landmarks' (landmarkZones) and the mines' hills. */
  zones: Circle[];
  /** The portal arches (portals.ts): houses and trees keep out of their ground. */
  portals: PortalMap;
}

/** Places that must stay clear of buildings and trees: cities and camps. */
export function landmarkZones(landmarks: Landmarks): Circle[] {
  return [
    { x: landmarks.home.x, z: landmarks.home.z, r: landmarks.home.half * 1.6 + 10 },
    { x: landmarks.farm.x, z: landmarks.farm.z, r: FARM_HALF_MAX * 1.45 + 3 },
    { x: landmarks.dark.x, z: landmarks.dark.z, r: landmarks.dark.half * 1.6 + 6 },
    ...landmarks.camps.map((c) => ({ x: c.x, z: c.z, r: 14 })),
    { x: landmarks.museum.x, z: landmarks.museum.z, r: MUSEUM_REACH + 6 },
  ];
}

/** The museum's flat ground reaches this far from its middle. */
export const MUSEUM_REACH = 26;

function buildingWalls(b: Omit<Building, 'walls' | 'floor' | 'rect'>): Rect[] {
  const minX = b.x - b.w / 2;
  const maxX = b.x + b.w / 2;
  const minZ = b.z - b.d / 2;
  const maxZ = b.z + b.d / 2;
  const doorZ = b.doorSide === 1 ? maxZ - WALL : minZ;
  const backZ = b.doorSide === 1 ? minZ : maxZ - WALL;
  const doorX = b.kind === 'center' ? b.x - b.w / 4 : b.x;
  // A lost lab has a hole broken in its back wall.
  const breach = b.kind === 'lab' ? { from: b.x + b.w / 8, to: b.x + b.w / 8 + 2.2 } : null;
  const back: Rect[] = breach
    ? [
        { minX, maxX: breach.from, minZ: backZ, maxZ: backZ + WALL },
        { minX: breach.to, maxX, minZ: backZ, maxZ: backZ + WALL },
      ]
    : [{ minX, maxX, minZ: backZ, maxZ: backZ + WALL }];
  // The back part of a side wall: from the back wall to `keep` of the depth.
  const sideBack = (x0: number, keep: number): Rect =>
    b.doorSide === 1
      ? { minX: x0, maxX: x0 + WALL, minZ, maxZ: minZ + b.d * keep }
      : { minX: x0, maxX: x0 + WALL, minZ: maxZ - b.d * keep, maxZ };
  const front = (x0: number, x1: number): Rect => ({
    minX: x0,
    maxX: x1,
    minZ: doorZ,
    maxZ: doorZ + WALL,
  });
  const leftDoor = doorX - DOOR / 2;
  const rightDoor = doorX + DOOR / 2;
  let sides: Rect[] = [
    { minX, maxX: minX + WALL, minZ, maxZ },
    { minX: maxX - WALL, maxX, minZ, maxZ },
  ];
  let fronts: Rect[] = [front(minX, leftDoor), front(rightDoor, maxX)];
  if (b.decay === 'half') {
    // One front corner fell in: that side wall keeps its back half, the front wall next to it
    // keeps a piece by the door.
    const side = fallenSide(b.id);
    sides =
      side === -1
        ? [sideBack(minX, 0.5), { minX: maxX - WALL, maxX, minZ, maxZ }]
        : [{ minX, maxX: minX + WALL, minZ, maxZ }, sideBack(maxX - WALL, 0.5)];
    fronts =
      side === -1
        ? [front(leftDoor - (leftDoor - minX) * 0.4, leftDoor), front(rightDoor, maxX)]
        : [front(minX, leftDoor), front(rightDoor, rightDoor + (maxX - rightDoor) * 0.4)];
  } else if (b.decay === 'ruin') {
    // Only the back of the side walls and stubs at the front corners are left.
    sides = [sideBack(minX, 0.45), sideBack(maxX - WALL, 0.45)];
    fronts = [front(minX, minX + 0.9), front(maxX - 0.9, maxX)];
  }
  const walls: Rect[] = [...sides, ...back, ...fronts];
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
  const zones = ctx.zones;
  const segments = ctx.segmentsNear(cx, cz);
  const buildings: Omit<Building, 'floor'>[] = [];
  const fromHome = Math.hypot(centre.x, centre.z);
  const arches = ctx.portals.near(centre.x, centre.z, CHUNK_SIZE);

  for (const site of labSites(ctx.seed, ctx.noise, ctx.landmarks, zones)) {
    if (chunkOf(site.x) !== cx || chunkOf(site.z) !== cz) continue;
    const base = {
      id: labBuildingId(site),
      kind: 'lab' as const,
      style: 'fieldLab' as const,
      decay: 'wild' as const,
      x: site.x,
      z: site.z,
      w: LAB_W,
      d: LAB_D,
      doorSide: (site.x + site.z) % 40 === 0 ? (-1 as const) : (1 as const),
    };
    buildings.push({
      ...base,
      walls: buildingWalls(base),
      rect: {
        minX: site.x - LAB_W / 2,
        maxX: site.x + LAB_W / 2,
        minZ: site.z - LAB_D / 2,
        maxZ: site.z + LAB_D / 2,
      },
    });
  }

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
      if (arches.some((a) => dist(a, p) < PORTAL_RADIUS + radius + 4)) continue;
      if (nearRoad(segments, p, radius + 2.5)) continue;
      // Keep the flattened ground around each building apart.
      if (buildings.some((b) => dist(b, p) < radius + Math.hypot(b.w, b.d) / 2 + 18)) continue;
      if (ctx.noise.base(p.x, p.z) < WATER_LEVEL + 1.5) continue;
      const doorSide: -1 | 1 = rng.next() < 0.5 ? -1 : 1;
      const id = `${chunkKey(cx, cz)}/h${buildings.length}`;
      const base = {
        id,
        kind,
        style: buildingStyle(ctx.noise.biome(p.x, p.z, ctx.noise.base(p.x, p.z)), id),
        decay: decayOf(kind, id),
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
    flat: buildings
      .map((b) => ({
        x: b.x,
        z: b.z,
        r: Math.hypot(b.w, b.d) / 2 + 1,
        // Old houses sit on a terrace at most 16 m high; a lost lab stays where the ground is,
        // so it never ends up in a pit on a mountain.
        level:
          b.kind === 'lab'
            ? Math.max(WATER_LEVEL + 1, ctx.noise.base(b.x, b.z))
            : Math.max(WATER_LEVEL + 1, Math.min(ctx.noise.base(b.x, b.z), 16)),
      }))
      .concat(
        // The arches' levelled steps (after the buildings': a building's floor is found by its
        // index).
        arches
          .filter((a) => chunkOf(a.x) === cx && chunkOf(a.z) === cz)
          .map((a) => portalFlat(a, ctx.noise)),
      ),
  };
}

/** (The new trees are big, with wide crowns: they stand farther apart than the old ones.) */
const TREE_DENSITY: Record<Biome, number> = {
  forest: 0.32,
  pine: 0.5,
  meadow: 0.025,
  rocky: 0.15,
  lake: 0,
  desert: 0.08,
  swamp: 0.22,
  jungle: 0.4,
  snow: 0.22,
  volcano: 0.06,
};
/** Room kept free around a tree's trunk for the next one (its crown), metres. */
const TREE_ROOM = 3.4;
const ROCK_DENSITY: Record<Biome, number> = {
  forest: 0.1,
  pine: 0.15,
  meadow: 0.08,
  rocky: 0.9,
  lake: 0,
  desert: 0.35,
  swamp: 0.05,
  jungle: 0.1,
  snow: 0.5,
  volcano: 0.8,
};
const BUSH_DENSITY: Record<Biome, number> = {
  forest: 0.8,
  pine: 0.4,
  meadow: 0.6,
  rocky: 0.2,
  lake: 0,
  desert: 0.12,
  swamp: 0.7,
  jungle: 0.9,
  snow: 0.15,
  volcano: 0.08,
};
const FLOWER_DENSITY: Record<Biome, number> = {
  forest: 0.12,
  pine: 0.03,
  meadow: 0.9,
  rocky: 0.05,
  lake: 0,
  desert: 0.04,
  swamp: 0.25,
  jungle: 0.5,
  snow: 0.02,
  volcano: 0,
};
const FOOD_DENSITY: Record<Biome, number> = {
  forest: 0.6,
  pine: 0.4,
  meadow: 0.8,
  rocky: 0.3,
  lake: 0,
  desert: 0.3,
  swamp: 0.5,
  jungle: 0.8,
  snow: 0.3,
  volcano: 0.2,
};

/**
 * The biome a tree or rock takes after: looked up a little to the side, so plants of two
 * biomes mix in a band at their border. (Only for the eyes: dinosaurs use the real biome.)
 */
function lookBiome(ctx: WorldContext, x: number, z: number, h: number): Biome {
  const a = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  const b = Math.sin(x * 39.3468 + z * 11.135) * 24634.6345;
  const jx = (a - Math.floor(a) - 0.5) * 2 * BLEND_RADIUS;
  const jz = (b - Math.floor(b) - 0.5) * 2 * BLEND_RADIUS;
  const here = ctx.noise.biome(x, z, h);
  if (here === 'lake') return here;
  const near = ctx.noise.biome(x + jx, z + jz, h);
  return near === 'lake' ? here : near;
}

/** Which tree grows in a biome. */
function treeKind(biome: Biome, roll: number): TreeKind {
  switch (biome) {
    case 'pine':
      return 'pine';
    case 'snow':
      return roll < 0.85 ? 'pine' : 'dead';
    case 'desert':
      return roll < 0.7 ? 'cactus' : 'palm';
    case 'jungle':
      return roll < 0.45 ? 'palm' : 'leafy';
    case 'swamp':
      return roll < 0.35 ? 'dead' : 'leafy';
    case 'volcano':
      return 'dead';
    case 'meadow':
      return 'leafy';
    default:
      return roll < 0.35 ? 'pine' : 'leafy';
  }
}
/** Darts in the crate of a lost lab. */
export const LAB_DARTS = 8;

/** Ruins this far from home have one more piece of metal in every pile. */
export const FAR_METAL_DISTANCE = 300;

function boxesAndDebris(
  b: Building,
  rng: Rng,
  far: boolean,
): { boxes: BoxSpot[]; debris: DebrisSpot[] } {
  const inset = 0.9;
  const backZ = b.doorSide === 1 ? b.z - b.d / 2 + inset : b.z + b.d / 2 - inset;
  const left = b.x - b.w / 2 + inset;
  const right = b.x + b.w / 2 - inset;
  if (b.kind === 'lab') {
    // A crate of darts in one back corner, the flask's table in the other, debris by the door.
    const box = { x: left, z: backZ, id: `${b.id}/b0`, darts: LAB_DARTS, gold: false };
    const frontZ = b.doorSide === 1 ? b.z + b.d / 2 - 2 : b.z - b.d / 2 + 2;
    const pile: DebrisSpot = {
      x: b.x - b.w / 4,
      z: frontZ,
      id: `${b.id}/d0`,
      planks: 3 + Math.floor(rng.next() * 3),
      metal: 2 + Math.floor(rng.next() * 3) + (far ? 1 : 0),
    };
    return { boxes: [box], debris: [pile] };
  }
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
    metal:
      // Every ruin gives some metal now: less time in town buying it, more out hunting.
      (b.kind === 'center' ? 2 + Math.floor(rng.next() * 3) : 1 + Math.floor(rng.next() * 2)) +
      (far ? 1 : 0),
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
  const zones = ctx.zones;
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
  // Nothing grows into the big forms of the places.
  for (const w of ctx.wonders(x0 + CHUNK_SIZE / 2, z0 + CHUNK_SIZE / 2, CHUNK_SIZE))
    for (const s of w.solids) taken.push({ x: s.x, z: s.z, r: s.r + 2 });

  const boxes: BoxSpot[] = [];
  const debris: DebrisSpot[] = [];
  const flasks: FlaskSpot[] = [];
  for (const site of labSites(ctx.seed, ctx.noise, ctx.landmarks, zones)) {
    const b = buildings.find((x) => x.id === labBuildingId(site));
    if (!b) continue;
    const backZ = b.doorSide === 1 ? b.z - b.d / 2 + 1.1 : b.z + b.d / 2 - 1.1;
    flasks.push({
      id: flaskId(site),
      x: b.x + b.w / 2 - 1.6,
      z: backZ,
      biome: site.biome,
      puzzle: site.puzzle,
    });
  }
  for (const b of buildings) {
    const { home } = ctx.landmarks;
    const far = Math.hypot(b.x - home.x, b.z - home.z) > FAR_METAL_DISTANCE;
    const inside = boxesAndDebris(b, rng, far);
    boxes.push(...inside.boxes);
    debris.push(...inside.debris);
  }
  const pages = buildings.flatMap((b) => pageOf(b) ?? []);
  const mystery = mysterySites(ctx.seed, ctx.noise, ctx.landmarks, zones).filter(
    (m) => chunkOf(m.x) === cx && chunkOf(m.z) === cz,
  );
  const arches = ctx.portals.near(x0 + CHUNK_SIZE / 2, z0 + CHUNK_SIZE / 2, CHUNK_SIZE);
  const portals = arches.filter((p) => chunkOf(p.x) === cx && chunkOf(p.z) === cz);
  for (const p of arches) taken.push({ x: p.x, z: p.z, r: PORTAL_RADIUS });
  for (const m of mystery) {
    taken.push({ x: m.x, z: m.z, r: MYSTERY_RADIUS });
    if (m.page) pages.push({ id: mysteryPageId(m), ...mysteryPage(m) });
  }

  const place = (
    tries: number,
    density: Record<Biome, number>,
    radius: (r: Rng) => number,
    roadMargin: number,
    solid: boolean,
    room = 0.6,
  ): (Circle & { biome: Biome })[] => {
    const out: (Circle & { biome: Biome })[] = [];
    for (let i = 0; i < tries; i++) {
      const p = { x: x0 + rng.next() * CHUNK_SIZE, z: z0 + rng.next() * CHUNK_SIZE };
      const roll = rng.next();
      const r = radius(rng);
      const h = ctx.height(p.x, p.z);
      const biome = lookBiome(ctx, p.x, p.z, h);
      if (roll >= density[biome]) continue;
      if (h < WATER_LEVEL + 0.5) continue;
      if (zones.some((z) => dist(z, p) < z.r)) continue;
      if (taken.some((t) => dist(t, p) < t.r + r)) continue;
      if (nearRoad(segments, p, roadMargin)) continue;
      const item = { ...p, r, biome };
      out.push(item);
      if (solid) taken.push({ x: p.x, z: p.z, r: r + room });
    }
    return out;
  };

  const trees: Tree[] = place(
    110,
    TREE_DENSITY,
    (r) => 0.45 * (0.8 + r.next() * 0.8),
    2.6,
    true,
    TREE_ROOM,
  ).map((t, i) => {
    const scale = t.r / 0.45;
    const kind = treeKind(t.biome, rng.next());
    return {
      id: `${key}/t${i}`,
      x: t.x,
      z: t.z,
      r: t.r,
      y: ctx.height(t.x, t.z),
      scale,
      tone: rng.next(),
      kind,
      biome: t.biome,
    };
  });
  const rocks: Tree[] = place(45, ROCK_DENSITY, (r) => 0.7 * (0.6 + r.next() * 1.1), 2, true).map(
    (t, i) => ({
      id: `${key}/r${i}`,
      x: t.x,
      z: t.z,
      r: t.r,
      y: ctx.height(t.x, t.z),
      scale: t.r / 0.7,
      tone: rng.next(),
      kind: 'rock' as const,
      biome: t.biome,
    }),
  );
  const bushes: Bush[] = place(40, BUSH_DENSITY, () => 0.7, 1.4, false).map((b, i) => {
    // Bushes once hid eggs: the roll stays, so everything placed after them stays where it was.
    rng.next();
    return { x: b.x, z: b.z, r: b.r, id: `${key}/u${i}` };
  });
  const food: FoodSpot[] = place(5, FOOD_DENSITY, () => 0.4, 0, false).map((f, i) => ({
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
  // The first of each group leads it (the others stand around it).
  const leaders = dinoSpots.filter(
    (d, i) =>
      i === 0 || dinoSpots[i - 1]?.species !== d.species || dist(d, dinoSpots[i - 1] ?? d) > 8,
  );
  const trails = makeTrails(ctx.seed, leaders, ctx.height, zones);
  const decor = [
    ...placeDecor(ctx, cx, cz, taken, zones, segments),
    ...placePlants(ctx, cx, cz, trees, taken, zones, segments),
    ...placeRiverside(ctx, cx, cz, taken, zones, segments),
  ];
  return {
    key,
    cx,
    cz,
    buildings,
    // Ruins are only to look at: no darts or planks in them, only the centres' golden safes
    // (upgrades behind a puzzle). Their old spots are still rolled, so the rest stays put.
    boxes: boxes.filter((b) => b.gold),
    debris: [],
    flasks,
    pages,
    mystery,
    portals,
    trees,
    rocks,
    bushes,
    food,
    flowers,
    decor,
    dinoSpots,
    trails,
    solidCircles: [
      ...trees,
      ...rocks,
      ...decor
        .filter((d) => d.kind === 'jeep' || d.kind === 'wreck')
        .map((d) => ({ x: d.x, z: d.z, r: WRECK_RADIUS })),
      ...mystery.flatMap(mysterySolids),
      ...portals.flatMap(portalSolids),
    ],
    solidRects: buildings.flatMap((b) => b.walls),
  };
}

/** Biome marks, from their own random numbers (so trees, boxes and dinosaurs stay put). */
function placeDecor(
  ctx: WorldContext,
  cx: number,
  cz: number,
  taken: readonly Circle[],
  zones: readonly Circle[],
  segments: Segment[],
): Decor[] {
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0xdec0));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const out: Decor[] = [];
  const free = (p: Vec2, r: number) =>
    !zones.some((z) => dist(z, p) < z.r) &&
    !taken.some((t) => dist(t, p) < t.r + r) &&
    !nearRoad(segments, p, r + 1.5);
  for (const rule of DECOR_RULES) {
    for (let i = 0; i < rule.tries; i++) {
      const p = { x: x0 + rng.next() * CHUNK_SIZE, z: z0 + rng.next() * CHUNK_SIZE };
      const roll = rng.next();
      const s = 0.7 + rng.next() * 0.7;
      const rot = rng.next() * Math.PI * 2;
      if (roll >= rule.chance) continue;
      const h = ctx.height(p.x, p.z);
      if (h < WATER_LEVEL + 0.4) continue;
      if (ctx.noise.biome(p.x, p.z, h) !== rule.biome) continue;
      if (!free(p, s)) continue;
      out.push({ ...p, kind: rule.kind, s, rot });
    }
  }
  for (const kind of ['jeep', 'wreck'] as const) {
    const roll = rng.next();
    const p = { x: x0 + 10 + rng.next() * 44, z: z0 + 10 + rng.next() * 44 };
    const rot = rng.next() * Math.PI * 2;
    if (roll >= WRECK_CHANCE || Math.hypot(p.x, p.z) < 120) continue;
    const h = ctx.height(p.x, p.z);
    if (h < WATER_LEVEL + 0.6 || ctx.noise.biome(p.x, p.z, h) === 'lake') continue;
    if (free(p, 3)) out.push({ ...p, kind, s: 1, rot });
  }
  if (rng.next() < SKELETON_CHANCE) {
    const p = { x: x0 + 12 + rng.next() * 40, z: z0 + 12 + rng.next() * 40 };
    const h = ctx.height(p.x, p.z);
    if (ctx.noise.biome(p.x, p.z, h) === 'desert' && free(p, 3)) {
      out.push({ ...p, kind: 'skeleton', s: 1, rot: rng.next() * Math.PI * 2 });
    }
  }
  return out;
}

/**
 * Plants and stones that only change the look: they have their own random numbers (so the
 * crates, skeletons and dinosaurs stay where they were) and nothing of them is solid.
 */
function placePlants(
  ctx: WorldContext,
  cx: number,
  cz: number,
  trees: readonly Tree[],
  taken: readonly Circle[],
  zones: readonly Circle[],
  segments: Segment[],
): Decor[] {
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0x91a7));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const out: Decor[] = [];
  for (const t of trees) {
    const roll = rng.next();
    const rot = rng.next() * Math.PI * 2;
    if (t.biome === 'jungle' && t.kind === 'leafy' && roll < LIANA_CHANCE)
      out.push({ x: t.x, z: t.z, kind: 'liana', s: t.scale, rot });
  }
  const free = (p: Vec2, r: number) =>
    !zones.some((z) => dist(z, p) < z.r) &&
    !taken.some((t) => dist(t, p) < t.r + r * 0.5) &&
    !nearRoad(segments, p, r + 1);
  for (const rule of PLANT_RULES) {
    for (let i = 0; i < rule.tries; i++) {
      const p = { x: x0 + rng.next() * CHUNK_SIZE, z: z0 + rng.next() * CHUNK_SIZE };
      const roll = rng.next();
      const s = 0.7 + rng.next() * 0.7;
      const rot = rng.next() * Math.PI * 2;
      if (roll >= rule.chance) continue;
      const h = ctx.height(p.x, p.z);
      if (h < WATER_LEVEL + 0.4) continue;
      if (ctx.noise.biome(p.x, p.z, h) !== rule.biome) continue;
      if (!free(p, s)) continue;
      out.push({ ...p, kind: rule.kind, s, rot });
    }
  }
  return out;
}

/** Reeds at the water's edge and stones on the banks of rivers (looks only). */
function placeRiverside(
  ctx: WorldContext,
  cx: number,
  cz: number,
  taken: readonly Circle[],
  zones: readonly Circle[],
  segments: Segment[],
): Decor[] {
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0x5e7a));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const out: Decor[] = [];
  // A chunk with no river anywhere near: nothing to do (the corners and the middle tell).
  const probes = [
    [0, 0],
    [CHUNK_SIZE, 0],
    [0, CHUNK_SIZE],
    [CHUNK_SIZE, CHUNK_SIZE],
    [CHUNK_SIZE / 2, CHUNK_SIZE / 2],
  ] as const;
  if (!probes.some(([dx, dz]) => ctx.noise.river(x0 + dx, z0 + dz))) return out;
  const free = (p: Vec2, r: number) =>
    !zones.some((z) => dist(z, p) < z.r) &&
    !taken.some((t) => dist(t, p) < t.r + r * 0.5) &&
    !nearRoad(segments, p, r + 2);
  for (let i = 0; i < RIVERSIDE_TRIES; i++) {
    const p = { x: x0 + rng.next() * CHUNK_SIZE, z: z0 + rng.next() * CHUNK_SIZE };
    const s = 0.6 + rng.next() * 0.7;
    const rot = rng.next() * Math.PI * 2;
    const stone = rng.next() < 0.22;
    const r = ctx.noise.river(p.x, p.z);
    if (!r || r.k < 0.6) continue;
    const h = ctx.height(p.x, p.z);
    const fits = stone
      ? h > WATER_LEVEL + 0.2 && h < WATER_LEVEL + 2.2
      : h > WATER_LEVEL - 0.5 && h < WATER_LEVEL + 0.9;
    if (!fits || !free(p, s)) continue;
    out.push(stone ? { ...p, kind: 'boulders', s: s * 0.55, rot } : { ...p, kind: 'reed', s, rot });
  }
  return out;
}
const RIVERSIDE_TRIES = 70;

/** No predators this close to home, so the first walk is calm. */
export const SAFE_RADIUS = 130;
const HERD_CHANCE = 0.55;
export const RARE_COLOR_CHANCE = 0.06;
export const BABY_CHANCE = 0.2;

/** Who lives where: [species, weight], from the species table. */
const BIOME_DINOS = (() => {
  const table = {} as Record<Biome, [Species, number][]>;
  for (const b of Object.keys(BIOME_INFO) as Biome[]) table[b] = [];
  for (const s of ALL_SPECIES) for (const [b, w] of SPECIES[s].live) table[b].push([s, w]);
  return table;
})();

/** How far from home a species starts to appear (predators never near home). */
const fromOf = (species: Species) =>
  Math.max(SPECIES[species].from, SPECIES[species].predator ? SAFE_RADIUS : 0);

function pickSpecies(rng: Rng, biome: Biome, fromHome: number, water: boolean): Species | null {
  const options = BIOME_DINOS[biome].filter(
    ([s]) => SPECIES[s].water === water && fromHome >= fromOf(s),
  );
  const total = options.reduce((n, [, w]) => n + w, 0);
  let roll = rng.next() * total;
  for (const [s, w] of options) {
    roll -= w;
    if (roll < 0) return s;
  }
  return null;
}

/** Where a species lives: its biomes, and how far from home it starts to appear. */
export function habitat(species: Species): { biomes: Biome[]; from: number } {
  return { biomes: SPECIES[species].live.map(([b]) => b), from: fromOf(species) };
}

function rollColor(rng: Rng): DinoColor {
  if (rng.next() >= RARE_COLOR_CHANCE) return 'normal';
  return pick(rng, WILD_RARE_COLORS) ?? 'gold';
}

function placeDinos(ctx: WorldContext, cx: number, cz: number, taken: Circle[]): DinoSpot[] {
  const rng = createRng(chunkSeed(ctx.seed, cx, cz, 0xd1d0));
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const zones = ctx.zones;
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
      // Sea reptiles swim in deep water; lake animals stand on the shore.
      const deep = h < WATER_LEVEL - 0.8;
      if (!deep && h < WATER_LEVEL + 0.3) continue;
      if (zones.some((z) => dist(z, p) < z.r + 4)) continue;
      if (taken.some((t) => dist(t, p) < t.r + 1.5)) continue;
      const near = h < WATER_LEVEL + 2 ? 'lake' : biome;
      const species = pickSpecies(rng, near, Math.hypot(p.x, p.z), deep);
      if (!species) break;
      const herd = SPECIES[species].herd;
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
