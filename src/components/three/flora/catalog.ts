/**
 * Every family of plants and stones, how many variants it has, and the shapes themselves
 * (built once, when first needed). Variants are numbered from 0; the same family and number
 * always give the same shape.
 */
import type { BufferGeometry } from 'three';

import { rngFor, type Rng } from './geo';
import {
  amber,
  ammonite,
  ashTuft,
  clover,
  cone,
  fern,
  horsetail,
  leaves,
  lily,
  log,
  moss,
  mushrooms,
  prototaxites,
  shrub,
  dryBush,
  stump,
} from './plants';
import {
  bones,
  boulder,
  fossilRock,
  iceCrystals,
  lavaCrust,
  layered,
  pebbles,
  pillar,
  slab,
  standingStone,
} from './stones';
import {
  araucaria,
  broadleaf,
  conifer,
  cycad,
  ginkgo,
  lepidodendron,
  magnolia,
  sequoia,
  treeFern,
} from './trees';

/** How a family is drawn: trees, bushes and rocks stand in the world's chunks; the rest is
 * scattered around the hero (`medium` far, `small` close by). */
export type FloraClass = 'tree' | 'bush' | 'rock' | 'medium' | 'small';

export interface Family {
  id: string;
  cls: FloraClass;
  variants: number;
  make: (rng: Rng, detail: 0 | 1) => BufferGeometry;
}

const f = (
  id: string,
  cls: FloraClass,
  variants: number,
  make: (rng: Rng, detail: 0 | 1) => BufferGeometry,
): Family => ({ id, cls, variants, make });

export const FAMILIES: readonly Family[] = [
  // Trees (they take the place of the old leafy trees and pines).
  f('broadleaf', 'tree', 8, (r, d) => broadleaf(r, d)),
  f('broadleafJungle', 'tree', 6, (r, d) => broadleaf(r, d, ['#2f9a3a', '#21883a', '#3fae3f'])),
  f('broadleafSwamp', 'tree', 4, (r, d) => broadleaf(r, d, ['#5f7a35', '#4d6a2e', '#6d7f3a'])),
  f('conifer', 'tree', 8, (r, d) => conifer(r, d)),
  f('coniferSnow', 'tree', 6, (r, d) => conifer(r, d, true)),
  f('araucaria', 'tree', 8, araucaria),
  f('sequoia', 'tree', 6, sequoia),
  f('ginkgo', 'tree', 8, ginkgo),
  f('magnolia', 'tree', 8, magnolia),
  f('treeFern', 'tree', 8, treeFern),
  f('lepidodendron', 'tree', 8, lepidodendron),
  f('cycadTall', 'tree', 6, (r, d) => cycad(r, d, true)),
  // Bushes.
  f('shrub', 'bush', 6, (r) => shrub(r)),
  f('dryBush', 'bush', 6, (r) => dryBush(r)),
  f('fernBush', 'bush', 6, (r) => fern(r, 1.3)),
  f('cycadLow', 'bush', 6, (r, d) => cycad(r, d, false)),
  f('horsetailClump', 'bush', 6, (r) => horsetail(r, 1.2)),
  // Rocks.
  f('boulder', 'rock', 8, boulder),
  f('slab', 'rock', 4, (r) => slab(r)),
  f('pillar', 'rock', 4, (r) => pillar(r)),
  f('layered', 'rock', 4, (r) => layered(r)),
  // Bigger things seen from far: logs, old stones, bones, giant fungi.
  f('prototaxites', 'medium', 4, (r) => prototaxites(r)),
  f('standingStone', 'medium', 4, (r) => standingStone(r)),
  f('log', 'medium', 4, (r) => log(r)),
  f('stump', 'medium', 3, (r) => stump(r)),
  f('bones', 'medium', 4, (r) => bones(r)),
  f('fossilRock', 'medium', 4, (r) => fossilRock(r)),
  f('iceCrystals', 'medium', 3, (r) => iceCrystals(r)),
  f('lavaCrust', 'medium', 3, (r) => lavaCrust(r)),
  f('lily', 'medium', 3, (r) => lily(r)),
  f('horsetail', 'medium', 3, (r) => horsetail(r, 1.6)),
  // Small things close by.
  f('pebbles', 'small', 4, (r) => pebbles(r)),
  f('mushrooms', 'small', 6, (r) => mushrooms(r)),
  f('fernSmall', 'small', 4, (r) => fern(r, 0.45)),
  f('moss', 'small', 3, (r) => moss(r)),
  f('leaves', 'small', 4, (r) => leaves(r)),
  f('clover', 'small', 3, (r) => clover(r)),
  f('ashTuft', 'small', 2, (r) => ashTuft(r)),
  f('ammonite', 'small', 2, (r) => ammonite(r)),
  f('amber', 'small', 2, (r) => amber(r)),
  f('cone', 'small', 2, (r) => cone(r)),
];

export const FAMILY: Readonly<Record<string, Family>> = Object.fromEntries(
  FAMILIES.map((fam) => [fam.id, fam]),
);

/** All shapes there are (every variant of every family). */
export const VARIANT_COUNT = FAMILIES.reduce((n, fam) => n + fam.variants, 0);

const shapes = new Map<string, BufferGeometry>();

/** The shape of a variant (built on first use, then kept). */
export function floraShape(family: string, variant: number, detail: 0 | 1 = 0): BufferGeometry {
  const fam = FAMILY[family];
  if (!fam) throw new Error(`no flora family ${family}`);
  const v = ((variant % fam.variants) + fam.variants) % fam.variants;
  const key = `${family}/${v}/${detail}`;
  let g = shapes.get(key);
  if (!g) {
    g = fam.make(rngFor(family, v), detail);
    g.name = key;
    shapes.set(key, g);
  }
  return g;
}

/** A shape's key, the same for the same family and variant. */
export const shapeKey = (family: string, variant: number) => {
  const fam = FAMILY[family];
  return `${family}/${fam ? ((variant % fam.variants) + fam.variants) % fam.variants : variant}`;
};
