/**
 * Local "breeds": like in a real forest, trees near each other are alike. The world is cut
 * into wavy regions of about 400–800 m; each region picks, for every kind of tree, bush and
 * rock, its main family and second family and a couple of their variants. One chunk then
 * has only a few different shapes (few draw calls), and the next region looks different.
 */
import { CHUNK_SIZE, type TreeKind } from '@/game/world3d/chunk';
import type { Biome } from '@/game/world3d/noise';

import { hash } from '../util';

import { FAMILY } from './catalog';

const REGION = 600;

/** The region of a place: wavy borders, so regions are not squares. */
export function regionOf(x: number, z: number): [number, number] {
  const wx = x + Math.sin(z * 0.0047) * 150 + Math.sin(z * 0.013) * 40;
  const wz = z + Math.sin(x * 0.0043) * 150 + Math.sin(x * 0.011) * 40;
  return [Math.floor(wx / REGION), Math.floor(wz / REGION)];
}

/** Families a kind of tree can be, by biome (the first ones are more common). */
function treeFamilies(kind: TreeKind, biome: Biome): string[] | null {
  if (kind === 'pine') {
    if (biome === 'snow') return ['coniferSnow', 'coniferSnow', 'sequoia'];
    return ['conifer', 'araucaria', 'sequoia', 'conifer'];
  }
  if (kind !== 'leafy') return null;
  switch (biome) {
    case 'jungle':
      return ['broadleafJungle', 'treeFern', 'cycadTall'];
    case 'swamp':
      return ['broadleafSwamp', 'lepidodendron', 'treeFern'];
    case 'forest':
    case 'meadow':
      return ['broadleaf', 'ginkgo', 'magnolia', 'broadleaf'];
    default:
      return ['broadleaf', 'ginkgo'];
  }
}

function bushFamilies(biome: Biome): string[] {
  switch (biome) {
    case 'jungle':
      return ['fernBush', 'cycadLow', 'shrub'];
    case 'swamp':
      return ['horsetailClump', 'fernBush', 'shrub'];
    case 'desert':
      return ['dryBush', 'cycadLow', 'dryBush'];
    case 'rocky':
    case 'snow':
    case 'volcano':
      return ['dryBush'];
    case 'lake':
      return ['horsetailClump', 'fernBush'];
    default:
      return ['fernBush', 'shrub', 'cycadLow', 'fernBush'];
  }
}

function rockFamilies(biome: Biome): string[] {
  switch (biome) {
    case 'desert':
      return ['layered', 'slab', 'boulder'];
    case 'rocky':
    case 'snow':
      return ['pillar', 'boulder', 'slab'];
    case 'volcano':
      return ['boulder', 'pillar'];
    default:
      return ['boulder', 'slab', 'boulder', 'layered'];
  }
}

export interface Choice {
  family: string;
  variant: number;
}

/**
 * What one thing looks like: the region's main family (or now and then its second one) and
 * one of the couple of variants the region uses. `slot` tells kinds apart (pines, leafy...);
 * `v` is a number in [0, 1) of the thing itself.
 */
function choose(families: string[], x: number, z: number, slot: number, v: number): Choice {
  const [rx, rz] = regionOf(x, z);
  const r1 = hash(rx * 7.3 + slot, rz * 3.1 - slot);
  const r2 = hash(rz * 5.7 - slot, rx * 2.3 + slot * 1.7);
  const main = families[Math.floor(r1 * families.length)] ?? 'broadleaf';
  const others = families.filter((fam) => fam !== main);
  const second = others[Math.floor(r2 * others.length)] ?? main;
  const useSecond = v < 0.22;
  const family = useSecond ? second : main;
  const variants = FAMILY[family]?.variants ?? 1;
  // Two variants of the main family, one of the second. One variant per chunk (it changes
  // from chunk to chunk): every shape in a chunk is one more draw call.
  const start = Math.floor(hash(rx + slot * 13.1, rz * 1.9 + (useSecond ? 7 : 0)) * variants);
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  const pickVariant = useSecond ? 0 : Math.floor(hash(cx * 91.7 + slot, cz * 13.3 - slot) * 2);
  return { family, variant: (start + pickVariant) % variants };
}

export function treeChoice(
  kind: TreeKind,
  biome: Biome,
  x: number,
  z: number,
  v: number,
): Choice | null {
  const families = treeFamilies(kind, biome);
  return families ? choose(families, x, z, kind === 'pine' ? 1 : 2, v) : null;
}

export const bushChoice = (biome: Biome, x: number, z: number, v: number) =>
  choose(bushFamilies(biome), x, z, 3, v);

export const rockChoice = (biome: Biome, x: number, z: number, v: number) =>
  choose(rockFamilies(biome), x, z, 4, v);
