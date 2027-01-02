import type { BufferGeometry } from 'three';

import type { KindDraw, Part } from '@/components/biomes/plantField';
import { tinted } from '@/components/biomes/shapes/common';
import { desertKinds } from '@/components/biomes/shapes/desert';
import { forestKinds } from '@/components/biomes/shapes/forest';
import { lakeKinds } from '@/components/biomes/shapes/lake';
import { lindenCrown, lindenTrunk, meadowKinds } from '@/components/biomes/shapes/meadow';
import { mountainPineFeed, rocksKinds } from '@/components/biomes/shapes/rocks';
import { snowKinds } from '@/components/biomes/shapes/snow';
import { swampKinds, willowFeed } from '@/components/biomes/shapes/swamp';
import { taigaKinds } from '@/components/biomes/shapes/taiga';
import { volcanoKinds } from '@/components/biomes/shapes/volcano';
import { crownLook, type PlantLook } from '@/components/jungle/plantMaterial';
import {
  bananaGeometry,
  crownGeometry,
  earGeometry,
  fernGeometry,
  grassGeometry,
  palmGeometry,
  trunkGeometry,
} from '@/components/jungle/plantShapes';

import { plannedKinds } from './plantPlan';
import { moundKinds, stoneKinds } from './stones';

/**
 * Every plant kind of the game's ten places, by name (`forest/oak`): the showcases' own kinds
 * of each place, and the few the places lacked for the game's trees (a jungle tree, a linden,
 * a mountain pine, a swamp willow), the stones and the mounds.
 */

const LEAVES: Omit<PlantLook, 'key'> = {
  wind: 0.12,
  windHeight: 2.5,
  flutter: 0.03,
  shrink: true,
  push: 1.8,
  doubleSide: true,
};

/** A tree of a trunk and a crown, as the forest's oak. */
function tree(
  name: string,
  trunk: (detail: number) => BufferGeometry,
  crown: (detail: number) => BufferGeometry,
  trunkScale: readonly [number, number, number],
  crownScale: readonly [number, number, number],
  lift: number,
): KindDraw {
  const key = name.replace('/', '-');
  return {
    name,
    role: 'tall',
    parts: [
      {
        look: { key: `${key}-trunk`, wind: 0, windHeight: 1 },
        scale: trunkScale,
        steps: [
          { geometry: trunk(0), far: 130, look: { fadeOut: 15 } },
          { geometry: trunk(1), near: 115, far: 900, look: { fadeIn: 15 } },
        ],
      },
      {
        look: { ...crownLook(`${key}-crown`), crown: false, canopy: false },
        scale: crownScale,
        lift,
        steps: [
          { geometry: crown(0), far: 120, look: { fadeOut: 15 } },
          { geometry: crown(1), near: 105, far: 300, look: { fadeIn: 15, fadeOut: 20 } },
          { geometry: crown(2), near: 280, far: 900, look: { fadeIn: 20 } },
        ],
      },
    ],
  };
}

function one(
  name: string,
  role: KindDraw['role'],
  look: Omit<PlantLook, 'key'>,
  geometry: BufferGeometry,
  far: number,
  scale?: Part['scale'],
): KindDraw {
  return {
    name,
    role,
    parts: [
      {
        look: { ...look, key: name.replace('/', '-') },
        steps: [{ geometry, far }],
        ...(scale ? { scale } : {}),
      },
    ],
  };
}

const CROWN_DETAIL = [
  [9, 2],
  [6, 1],
  [4, 0],
] as const;

function extraKinds(): KindDraw[] {
  const sideOf = (d: number) => [8, 5][d] ?? 5;
  return [
    tree(
      'jungle/tree',
      (d) => tinted(trunkGeometry(sideOf(d), 0), [0.9, 0.82, 0.72]),
      (d) => {
        const [blobs, detail] = CROWN_DETAIL[d] ?? [4, 0];
        return tinted(crownGeometry(blobs, detail, 0), [0.46, 0.78, 0.34]);
      },
      [1.6, 13, 1.6],
      [13, 8, 13],
      12.5,
    ),
    tree(
      'meadow/linden',
      (d) => (d === 0 ? lindenTrunk() : tinted(trunkGeometry(5, 0), [1.0, 0.92, 0.82])),
      (d) =>
        d === 0
          ? lindenCrown()
          : tinted(
              crownGeometry(CROWN_DETAIL[d]?.[0] ?? 4, CROWN_DETAIL[d]?.[1] ?? 0, 0),
              [0.56, 0.82, 0.34],
            ),
      [1.5, 8.5, 1.5],
      [12, 9, 12],
      9,
    ),
    tree(
      'swamp/willow',
      (d) => tinted(trunkGeometry(sideOf(d), 1), [0.8, 0.76, 0.66]),
      (d) =>
        d === 0
          ? willowFeed()
          : tinted(
              crownGeometry(CROWN_DETAIL[d]?.[0] ?? 4, CROWN_DETAIL[d]?.[1] ?? 0, 1),
              [0.66, 0.74, 0.36],
            ),
      [1.0, 6.5, 1.0],
      [7, 4.5, 7],
      6.5,
    ),
    tree(
      'rocky/pine',
      (d) => tinted(trunkGeometry(sideOf(d), 1), [0.92, 0.7, 0.56]),
      () => mountainPineFeed(),
      [0.9, 8, 0.9],
      [9, 7, 9],
      8,
    ),
    one(
      'jungle/palm',
      'tall',
      { wind: 0.1, windHeight: 10, flutter: 0.05, doubleSide: true },
      palmGeometry(1),
      450,
    ),
    one('jungle/banana', 'under', LEAVES, bananaGeometry(1, 0), 140),
    one('jungle/ear', 'under', LEAVES, earGeometry(8, 0), 130),
    one('jungle/fern', 'cover', { ...LEAVES, wind: 0.08, windHeight: 1 }, fernGeometry(1), 70),
    one(
      'jungle/grass',
      'cover',
      { wind: 0.08, windHeight: 0.5, shrink: true, thin: true, push: 1.8, doubleSide: true },
      grassGeometry(5),
      55,
    ),
    ...stoneKinds(),
    ...moundKinds(),
  ];
}

/** The showcases' kinds of a place under their game names (the place's own folder). */
const rename = (kinds: KindDraw[], place: string) =>
  kinds.map((k) => ({ ...k, name: `${place}/${k.name}` }));

/** All the kinds the plan names, made once. */
export function worldPlantKinds(): Map<string, KindDraw> {
  const all = [
    ...rename(forestKinds(), 'forest'),
    ...rename(taigaKinds(), 'pine'),
    ...rename(meadowKinds(), 'meadow'),
    ...rename(rocksKinds(), 'rocky'),
    ...rename(lakeKinds(), 'lake'),
    ...rename(desertKinds(), 'desert'),
    ...rename(swampKinds(), 'swamp'),
    ...rename(snowKinds(), 'snow'),
    ...rename(volcanoKinds(), 'volcano'),
    ...extraKinds(),
  ];
  const byName = new Map(all.map((k) => [k.name, k]));
  const out = new Map<string, KindDraw>();
  for (const name of plannedKinds()) {
    const k = byName.get(name);
    if (!k) throw new Error(`no plant kind ${name}`);
    out.set(name, k);
  }
  return out;
}
