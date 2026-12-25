import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { habitat } from '@/game/world3d/chunk';
import type { Vec2 } from '@/game/world3d/geometry';
import { createTerrainNoise, WATER_LEVEL, type Biome } from '@/game/world3d/noise';

/** How far around home the map is sampled, and how dense. */
const MAP_RADIUS = 1100;
const STEP = 20;

/** A sampled spot: where it is and how far from home. */
interface Spot extends Vec2 {
  d: number;
}

/** Spots of one kind of place, the nearest to home first. */
type BiomeMap = Map<Biome | 'deep', Spot[]>;

const cache = new Map<number, BiomeMap>();

/**
 * A rough map of the world's biomes around home (the same rules the dinosaurs are placed by:
 * the shore counts as "lake", deep water as "deep"). Built once per world.
 */
function biomeMap(seed: number): BiomeMap {
  const known = cache.get(seed);
  if (known) return known;
  const noise = createTerrainNoise(seed);
  const map: BiomeMap = new Map();
  const add = (key: Biome | 'deep', spot: Spot) => {
    const list = map.get(key) ?? [];
    list.push(spot);
    map.set(key, list);
  };
  for (let x = -MAP_RADIUS; x <= MAP_RADIUS; x += STEP) {
    for (let z = -MAP_RADIUS; z <= MAP_RADIUS; z += STEP) {
      const d = Math.hypot(x, z);
      if (d > MAP_RADIUS) continue;
      const h = noise.base(x, z);
      const spot = { x, z, d };
      if (h < WATER_LEVEL - 0.8) add('deep', spot);
      else if (h < WATER_LEVEL + 2) add('lake', spot);
      else add(noise.biome(x, z, h), spot);
    }
  }
  for (const list of map.values()) list.sort((a, b) => a.d - b.d);
  if (cache.size > 4) cache.clear();
  cache.set(seed, map);
  return map;
}

const spotCache = new Map<string, Spot[][]>();

/** Spots where a species can live in this world (its biomes, past its distance from home). */
function spotsFor(seed: number, species: Species): Spot[][] {
  const key = `${seed}:${species}`;
  const known = spotCache.get(key);
  if (known) return known;
  const map = biomeMap(seed);
  const { biomes, from } = habitat(species);
  const keys: (Biome | 'deep')[] = SPECIES[species].water ? ['deep'] : biomes;
  const spots = keys.map((b) => (map.get(b) ?? []).filter((s) => s.d >= from));
  if (spotCache.size > 200) spotCache.clear();
  spotCache.set(key, spots);
  return spots;
}

/**
 * How far from home a species really starts to appear in this world: its own distance, or
 * farther if its biomes only begin farther away. Rounded to 10 m.
 */
export function speciesFrom(seed: number, species: Species): number {
  const { from } = habitat(species);
  let nearest = Infinity;
  for (const list of spotsFor(seed, species)) nearest = Math.min(nearest, list[0]?.d ?? Infinity);
  if (!Number.isFinite(nearest)) return from;
  const real = Math.max(from, nearest - STEP / 2);
  return real < 25 ? 0 : Math.round(real / 10) * 10;
}

/** The nearest place to `from` where a species can live, or null if none is known. */
export function nearestSpotFor(seed: number, species: Species, at: Vec2): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (const list of spotsFor(seed, species)) {
    for (const s of list) {
      const d = Math.hypot(s.x - at.x, s.z - at.z);
      if (d < bestD) {
        bestD = d;
        best = { x: s.x, z: s.z };
      }
    }
  }
  return best;
}
