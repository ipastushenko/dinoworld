import { smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../biomes/landKit';
import { isBiome, type BiomeId, type BiomeWorld } from '../biomes/world';
import { WORLDS } from '../biomes/worlds';

/**
 * A showcase stands on a glade in a biome's own scene: the land there is levelled and kept free
 * of plants, so the thing shown has the biome's forest, light and sound round it. Pure, so the
 * page and the land worker (named "look:<biome>:<radius>") make the same place.
 */

/**
 * Where the glade is: ahead of the start along the path, off to the side of it. A glade wider
 * than the park's first one (110 m) moves further in, so it stays inside the plot.
 */
export function stageSpot(w: BiomeWorld, r = 0): { x: number; z: number } {
  return { x: w.start.x + 16, z: w.start.z - 44 - Math.max(0, r - 110) };
}

/** The biome's world with a level glade of radius `r` at the stage spot. */
export function stageWorld(w: BiomeWorld, r: number): BiomeWorld {
  const spot = stageSpot(w, r);
  const spec = w.land.spec;
  // Never under water: the lake's shore is raised a little there.
  const h = Math.max(w.land.heightAt(spot.x, spot.z), 0.8);
  const land = makeLand({
    ...spec,
    glades: [...(spec.glades ?? []), { x: spot.x, z: spot.z, r, h, flat: true }],
  });
  const away = (x: number, z: number) =>
    smoothstep(r * 0.95, r * 1.5, Math.hypot(x - spot.x, z - spot.z));
  return {
    ...w,
    land,
    plants: w.plants.map((p) => ({
      ...p,
      chance: (x, z, g, f) => p.chance(x, z, g, f) * away(x, z),
    })),
  };
}

export const workerName = (id: BiomeId, r: number) => `look:${id}:${r}`;

/** The place a showcase land worker is named after, or undefined. */
export function showcaseWorld(name: string): BiomeWorld | undefined {
  const [, id, r] = name.split(':');
  const w = isBiome(id ?? null) ? WORLDS[id as BiomeId] : undefined;
  return w ? stageWorld(w, Number(r) || 14) : undefined;
}
