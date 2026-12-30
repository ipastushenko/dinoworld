import { CANOPY, CANOPY_SCALE } from '@/components/jungle/canopy';
import { fbm } from '@/components/jungle/noise';

import { STRIDE, type Scatter } from './scatter';
import type { BiomeWorld } from './world';

/**
 * The crowns seen from above, as the jungle's canopy map (R: leaf cover with holes for sun
 * flecks, G: the leaf layer's height), from the biome's crowned plants and its big shades.
 */
export function buildBiomeCanopy(
  world: BiomeWorld,
  sets: Record<string, Float32Array>,
): Uint8Array {
  const { x0, z0, size, res } = CANOPY;
  const cell = size / res;
  const cover = new Float32Array(res * res);
  const top = new Float32Array(res * res);
  const disc = (x: number, z: number, r: number, layer: number) => {
    const reach = r * 1.8 + 4;
    const i0 = Math.max(0, Math.floor((x - reach - x0) / cell));
    const i1 = Math.min(res - 1, Math.floor((x + reach - x0) / cell));
    const j0 = Math.max(0, Math.floor((z - reach - z0) / cell));
    const j1 = Math.min(res - 1, Math.floor((z + reach - z0) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) * cell;
        const pz = z0 + (j + 0.5) * cell;
        const dist = Math.sqrt((px - x) ** 2 + (pz - z) ** 2);
        if (dist >= reach) continue;
        const k = j * res + i;
        if (layer > (top[k] ?? 0)) top[k] = layer;
        const d = dist / r;
        if (d >= 1) continue;
        const c = Math.min(1, (1 - d) * 4);
        if (c > (cover[k] ?? 0)) cover[k] = c;
      }
    }
  };
  const crowned = world.plants.filter(
    (p): p is Scatter & { solid: NonNullable<Scatter['solid']> } => !!p.solid,
  );
  for (const p of crowned) {
    const set = sets[p.name];
    if (!set) continue;
    for (let i = 0; i < set.length; i += STRIDE) {
      const s = set[i + 4] ?? 1;
      disc(set[i] ?? 0, set[i + 2] ?? 0, p.solid.spread * s, (set[i + 1] ?? 0) + p.solid.top * s);
    }
  }
  for (const s of world.shades ?? []) disc(s.x, s.z, s.r, world.land.heightAt(s.x, s.z) + s.top);

  const data = new Uint8Array(res * res * 4);
  for (let k = 0; k < res * res; k++) {
    let c = cover[k] ?? 0;
    if (c > 0) {
      const px = x0 + ((k % res) + 0.5) * cell;
      const pz = z0 + (Math.floor(k / res) + 0.5) * cell;
      const n = fbm(px / 2.6, pz / 2.6, 3, 77);
      c *= 1 - smooth(0.6, 0.72, n);
    }
    data[k * 4] = Math.round(c * 255);
    data[k * 4 + 1] = Math.round(Math.min(1, (top[k] ?? 0) / CANOPY_SCALE) * 255);
    data[k * 4 + 3] = 255;
  }
  return data;
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
