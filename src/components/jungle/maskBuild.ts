import {
  ARCH,
  directionAt,
  forestAt,
  newGround,
  PATH_HALF,
  RIVER,
  RIVER_HALF,
  sample,
  STREAM,
  STREAM_HALF,
  WATER_Y,
} from './jungleLayout';
import { smoothstep } from './noise';

/**
 * Maps of the plot for the ground and water shaders, baked once from the layout (in a worker):
 * - ground: R path, G wet bank, B rock, A jungle floor (leaf litter);
 * - water: R depth below the water (0..4 m), GB the current (direction × strength), A unused.
 * Two of each: the whole land (2 m a texel) and the detailed centre (0.5 m a texel).
 */
export interface MaskRegion {
  x0: number;
  z0: number;
  size: number;
  res: number;
}

export const PLOT_MASK: MaskRegion = { x0: -1024, z0: -1024, size: 2048, res: 1024 };
export const NEAR_MASK: MaskRegion = { x0: -128, z0: -128, size: 256, res: 512 };

/** Deepest water the depth channel holds, metres. */
export const DEPTH_RANGE = 4;

export interface MaskData {
  region: MaskRegion;
  ground: Uint8Array;
  water: Uint8Array;
}

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

export function buildMasks(region: MaskRegion): MaskData {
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
      sample(x, z, g);
      const o = (j * res + i) * 4;
      const ax = x - ARCH.x;
      const az = z - ARCH.z;
      const archRock = (1 - smoothstep(18, 40, Math.sqrt(ax * ax + az * az))) * 0.8;
      ground[o] = byte(1 - g.path / (PATH_HALF * 2));
      ground[o + 1] = byte(1 - g.water / 5);
      ground[o + 2] = byte(Math.max(g.volcano, archRock));
      ground[o + 3] = byte(forestAt(x, z, g));
      const depth = (WATER_Y - g.h) / DEPTH_RANGE;
      water[o] = byte(depth);
      // The current: along the river (west to east) and the stream (down into the pond).
      let fx = 0;
      let fz = 0;
      if (g.water < 1) {
        directionAt(RIVER, x, z, RIVER_HALF + 4, dir);
        fx = dir.x * 0.6;
        fz = dir.z * 0.6;
        directionAt(STREAM, x, z, STREAM_HALF + 3, dir);
        if (dir.x || dir.z) {
          fx = dir.x;
          fz = dir.z;
        }
      }
      water[o + 1] = byte(0.5 + fx * 0.5);
      water[o + 2] = byte(0.5 + fz * 0.5);
      water[o + 3] = 255;
    }
  }
  return { region, ground, water };
}
