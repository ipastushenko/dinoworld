import { useMemo } from 'react';
import { Vector3 } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { townMaterial } from '@/components/towns/townMaterial';
import { block, faceted, mix } from '@/components/worldLook/build';
import type { Bridge } from '@/game/world3d/bridges';
import { WATER_LEVEL } from '@/game/world3d/noise';

/** The road over a river is held at this height: the deck lies on it. */
const DECK_Y = WATER_LEVEL + 0.8;
const WIDTH = 4.2;
const WOOD: RGB = [0.56, 0.4, 0.26];
const WOOD_DARK: RGB = [0.36, 0.25, 0.16];
const ROPE: RGB = [0.8, 0.72, 0.52];

const material = townMaterial('bridges');

/**
 * One bridge along its road: planks of a little different wood, each laid a touch crooked, on two
 * log beams; round posts with a log hand rail and a rope under it; piles down into the water.
 */
function bridgeShape(b: Builder, br: Bridge, k: number) {
  const cos = Math.cos(br.angle);
  const sin = Math.sin(br.angle);
  const at = (x: number, y: number, z: number) =>
    new Vector3(br.x + x * cos + z * sin, DECK_Y + y, br.z - x * sin + z * cos);
  const half = br.length / 2;
  const planks = Math.max(2, Math.round(br.length / 0.5));
  for (let i = 0; i < planks; i++) {
    const z = -half + (i + 0.5) * (br.length / planks);
    const p = at(0, 0.04, z);
    const h = hash2(i, k, 7);
    block(
      b,
      p.x,
      p.y,
      p.z,
      WIDTH - 0.1 - h * 0.25,
      0.12,
      (br.length / planks) * 0.9,
      mix(WOOD, WOOD_DARK, hash2(i, k, 8) * 0.55),
      br.angle + (h - 0.5) * 0.05,
    );
  }
  for (const side of [-1, 1]) {
    b.tube(
      [at(side * 1.5, -0.2, -half), at(side * 1.5, -0.2, half)],
      0.17,
      0.17,
      8,
      WOOD_DARK,
      0.8,
    );
    const posts = Math.max(2, Math.round(br.length / 2.4) + 1);
    for (let i = 0; i < posts; i++) {
      const z = -half + (i * br.length) / (posts - 1);
      b.tube([at(side * 2.0, -0.05, z), at(side * 2.0, 1.15, z)], 0.09, 0.08, 7, WOOD_DARK, 0.85);
      if (i % 2 === 0)
        b.tube([at(side * 1.7, -2.6, z), at(side * 1.7, -0.1, z)], 0.18, 0.16, 8, WOOD_DARK, 0.7);
    }
    b.tube([at(side * 2.0, 1.1, -half), at(side * 2.0, 1.1, half)], 0.07, 0.07, 7, WOOD, 0.9);
    const rope: Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      rope.push(
        at(side * 2.0, 0.6 - Math.sin(t * Math.PI * (posts - 1)) ** 2 * 0.1, -half + t * br.length),
      );
    }
    b.tube(rope, 0.025, 0.025, 4, ROPE, 1);
  }
}

/** Every bridge of the world in one geometry: one draw call for all of them. */
export function Bridges({ bridges }: { bridges: readonly Bridge[] }) {
  const geometry = useMemo(() => {
    const b = new Builder();
    bridges.forEach((br, k) => {
      bridgeShape(b, br, k);
    });
    return faceted(b);
  }, [bridges]);
  if (bridges.length === 0) return null;
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}
