import type { Biome } from './noise';

/** What the sky above the hero shows from the land around: a volcano's glow, the aurora. */
export interface SkyAround {
  /** 0…1: how close and how big the nearest volcano land is. */
  volcano: number;
  /** Flat direction (x, z) towards the volcano land; zero when there is none. */
  volcanoDir: [number, number];
  /** 0…1: how much snow land is here and around (the aurora shows over the snow). */
  snow: number;
  /** True when the hero stands in the jungle (rays of light through the leaves). */
  jungle: boolean;
  /** True when the hero stands in the desert (the air shimmers in the heat). */
  desert: boolean;
}

const DIRS = 16;
const RADII = [45, 110, 200, 300];

/**
 * Looks at the land in rings around a point (65 samples) and says how much volcano and snow
 * is near and where the volcano is. Cheap enough to call every second or two.
 */
export function skyAround(biome: (x: number, z: number) => Biome, x: number, z: number): SkyAround {
  const here = biome(x, z);
  let vx = 0;
  let vz = 0;
  let volcano = here === 'volcano' ? 1.5 : 0;
  let snow = here === 'snow' ? 2 : 0;
  let snowAll = 2;
  for (let i = 0; i < DIRS; i++) {
    const a = (i / DIRS) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    for (const r of RADII) {
      const b = biome(x + dx * r, z + dz * r);
      const near = 1 / (1 + r / 90);
      if (b === 'volcano') {
        volcano += near * 0.6;
        vx += dx * near;
        vz += dz * near;
      }
      snowAll += near * 0.25;
      if (b === 'snow') snow += near * 0.25;
    }
  }
  const len = Math.hypot(vx, vz);
  return {
    volcano: Math.min(1, volcano / 2.5),
    volcanoDir: len > 1e-6 ? [vx / len, vz / len] : [0, 0],
    snow: Math.min(1, (snow / snowAll) * 1.6),
    jungle: here === 'jungle',
    desert: here === 'desert',
  };
}
