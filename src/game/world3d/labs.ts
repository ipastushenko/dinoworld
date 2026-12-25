/**
 * Lost labs: old research labs left in the wild, in about three of every four biome patches (a
 * forest, a swamp... each patch of a hectare or more) within reach of home. Inside
 * lie debris, a crate of darts and a glowing flask with a rare dinosaur asleep in it; the
 * flask opens with a hard puzzle.
 */
import { createRng } from '@/game/rng';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { dist, distToSegment, type Circle, type Vec2 } from '@/game/world3d/geometry';
import type { Landmarks } from '@/game/world3d/landmarks';
import { WATER_LEVEL, type Biome, type TerrainNoise } from '@/game/world3d/noise';

/** How far around home labs are looked for, and the size of one map cell. */
const LAB_RADIUS = 1100;
const CELL = 20;
/** A patch needs at least this many cells (about a hectare) to hide a lab. */
export const MIN_PATCH_CELLS = 25;
/** Labs stand at least this far from home. */
export const LAB_MIN_DISTANCE = 150;
/** Chance that a biome patch has a lab: about three of every four. */
export const LAB_CHANCE = 0.75;
export const LAB_W = 10;
export const LAB_D = 8;

export interface LabSite extends Vec2 {
  /** Same id everywhere: the building is `lab:<id>`, its flask `lab:<id>/f`. */
  id: string;
  biome: Biome;
  /** Which puzzle locks the flask. */
  puzzle: FlaskPuzzle;
}

export type FlaskPuzzle = 'dna' | 'wires' | 'slide' | 'pairs';
const FLASK_PUZZLES: readonly FlaskPuzzle[] = ['dna', 'wires', 'slide', 'pairs'];

const cache = new Map<number, LabSite[]>();

/** Where the labs of a world stand (the same every time for a seed). */
export function labSites(
  seed: number,
  noise: TerrainNoise,
  landmarks: Landmarks,
  zones: readonly Circle[],
): LabSite[] {
  const known = cache.get(seed);
  if (known) return known;
  const candidates = patchSpots(noise, landmarks, zones);
  // About three of every four patches get their lab, each patch its own dice.
  const sites: LabSite[] = [];
  for (const spot of candidates) {
    const salt =
      Math.imul(Math.round(spot.x) + 4099, 0x9e3779b1) ^
      Math.imul(Math.round(spot.z) + 7919, 0x85ebca6b);
    const rng = createRng((seed ^ salt) >>> 0);
    if (rng.next() >= LAB_CHANCE) continue;
    sites.push({
      id: `${Math.round(spot.x)},${Math.round(spot.z)}`,
      x: spot.x,
      z: spot.z,
      biome: spot.biome,
      puzzle: FLASK_PUZZLES[Math.floor(rng.next() * FLASK_PUZZLES.length)] ?? 'dna',
    });
  }
  if (cache.size > 4) cache.clear();
  cache.set(seed, sites);
  return sites;
}

/**
 * One spot in each biome patch of a hectare or more: the good building ground nearest the
 * middle of the patch. (Exported for tests: about three of four of these get a lab.)
 */
export function patchSpots(
  noise: TerrainNoise,
  landmarks: Landmarks,
  zones: readonly Circle[],
): (Vec2 & { biome: Biome })[] {
  const n = Math.floor((LAB_RADIUS * 2) / CELL) + 1;
  const at = (i: number) => -LAB_RADIUS + i * CELL;
  const biomes: (Biome | null)[] = new Array<Biome | null>(n * n).fill(null);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = at(i);
      const z = at(j);
      if (Math.hypot(x, z) > LAB_RADIUS) continue;
      const h = noise.base(x, z);
      if (h < WATER_LEVEL + 2) continue;
      const b = noise.biome(x, z, h);
      biomes[i * n + j] = b === 'lake' ? null : b;
    }
  }

  const seen = new Uint8Array(n * n);
  const candidates: (Vec2 & { biome: Biome })[] = [];
  for (let start = 0; start < n * n; start++) {
    const biome = biomes[start];
    if (seen[start] || !biome) continue;
    // One patch: every touching cell of the same biome.
    const cells: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const c = stack.pop() ?? 0;
      cells.push(c);
      const i = Math.floor(c / n);
      const j = c % n;
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const k = ni * n + nj;
        if (!seen[k] && biomes[k] === biome) {
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    if (cells.length < MIN_PATCH_CELLS) continue;
    // The cell nearest the middle of the patch that is good ground for a building.
    let mx = 0;
    let mz = 0;
    for (const c of cells) {
      mx += at(Math.floor(c / n));
      mz += at(c % n);
    }
    mx /= cells.length;
    mz /= cells.length;
    const ordered = cells
      .map((c) => ({ x: at(Math.floor(c / n)), z: at(c % n) }))
      .sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz));
    const spot = ordered.find((p) => goodGround(p, noise, landmarks, zones, biome));
    if (spot) candidates.push({ ...spot, biome });
  }
  return candidates;
}
function goodGround(
  p: Vec2,
  noise: TerrainNoise,
  landmarks: Landmarks,
  zones: readonly Circle[],
  biome: Biome,
): boolean {
  if (Math.hypot(p.x - landmarks.home.x, p.z - landmarks.home.z) < LAB_MIN_DISTANCE) return false;
  const r = Math.hypot(LAB_W, LAB_D) / 2;
  if (zones.some((z) => dist(z, p) < z.r + r + 6)) return false;
  if (landmarks.segments.some(([a, b]) => distToSegment(p, a, b) < r + 6)) return false;
  // The whole floor on dry land of the same biome.
  for (const [dx, dz] of [
    [0, 0],
    [LAB_W, LAB_D],
    [-LAB_W, LAB_D],
    [LAB_W, -LAB_D],
    [-LAB_W, -LAB_D],
  ] as const) {
    const h = noise.base(p.x + dx, p.z + dz);
    if (h < WATER_LEVEL + 1.5) return false;
    if (noise.biome(p.x + dx, p.z + dz, h) !== biome) return false;
  }
  return true;
}

export const labBuildingId = (site: LabSite) => `lab:${site.id}`;
export const flaskId = (site: LabSite) => `lab:${site.id}/f`;

/** Rare kinds that could sleep in a flask of this biome (any rare kind if none lives there). */
export function flaskKinds(biome: Biome): Species[] {
  const rare = (Object.keys(SPECIES) as Species[]).filter(
    (s) => SPECIES[s].rare && !SPECIES[s].legend && !SPECIES[s].water,
  );
  const here = rare.filter((s) => SPECIES[s].live.some(([b]) => b === biome));
  return here.length > 0 ? here : rare;
}
