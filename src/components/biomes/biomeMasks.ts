import { directionAt, newGround } from '@/components/jungle/jungleLayout';
import { DEPTH_RANGE, type MaskData, type MaskRegion } from '@/components/jungle/maskBuild';

import type { Land } from './landKit';

/**
 * A biome's maps for the ground and water shaders, in the jungle's layout (maskBuild.ts):
 * ground — R path, G wet bank, B rock, A plants' floor; water — R depth, GB the current.
 */
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

export function buildBiomeMasks(land: Land, region: MaskRegion): MaskData {
  const { x0, z0, size, res } = region;
  const ground = new Uint8Array(res * res * 4);
  const water = new Uint8Array(res * res * 4);
  const g = newGround();
  const dir = { x: 0, z: 0 };
  const cell = size / res;
  for (let j = 0; j < res; j++) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = 0; i < res; i++) {
      const x = x0 + (i + 0.5) * cell;
      land.sample(x, z, g);
      const o = (j * res + i) * 4;
      ground[o] = byte(1 - g.path / (land.pathHalf * 2));
      ground[o + 1] = byte(1 - g.water / 5);
      ground[o + 2] = byte(g.volcano);
      ground[o + 3] = byte(land.forestAt(x, z, g));
      water[o] = byte(-g.h / DEPTH_RANGE);
      let fx = 0;
      let fz = 0;
      if (g.water < 1) {
        for (const s of land.streams) {
          directionAt(s.line, x, z, s.half + 3, dir);
          if (dir.x || dir.z) {
            fx = dir.x;
            fz = dir.z;
          }
        }
      }
      water[o + 1] = byte(0.5 + fx * 0.5);
      water[o + 2] = byte(0.5 + fz * 0.5);
      water[o + 3] = 255;
    }
  }
  return { region, ground, water };
}
