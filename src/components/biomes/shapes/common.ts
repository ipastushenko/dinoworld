import { Vector3, type BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, lin, type RGB } from '@/components/jungle/plantShapes';

/** Multiplies a shape's vertex colours (shade) by a colour (sRGB numbers). */
export function tinted(g: BufferGeometry, c: RGB): BufferGeometry {
  const col = g.getAttribute('color');
  const r = lin(c[0]);
  const gr = lin(c[1]);
  const b = lin(c[2]);
  for (let i = 0; i < col.count; i++) {
    col.setXYZ(i, col.getX(i) * r, col.getY(i) * gr, col.getZ(i) * b);
  }
  col.needsUpdate = true;
  return g;
}

/**
 * A tuft of grass blades with a few flowers on stems among them (round heads of small petals),
 * about 0.5 m tall. `petals` are the flowers' colours.
 */
export function flowerTuft(
  seed: number,
  petals: readonly RGB[],
  blades = 9,
  tall = 0.5,
): BufferGeometry {
  const b = new Builder();
  const c0: RGB = [0.27, 0.44, 0.14];
  const c1: RGB = [0.58, 0.7, 0.28];
  for (let i = 0; i < blades; i++) {
    const yaw = (i / blades) * Math.PI * 2 + hash2(seed, i) * 0.8;
    const lean = 0.25 + hash2(seed, i + 9) * 0.5;
    const h = tall * (0.55 + hash2(seed, i + 20) * 0.5);
    const ox = Math.cos(yaw) * 0.06;
    const oz = Math.sin(yaw) * 0.06;
    const sx = -Math.sin(yaw) * 0.025;
    const sz = Math.cos(yaw) * 0.025;
    const a = b.vertex(ox - sx, 0, oz - sz, c0, 0.8);
    const a2 = b.vertex(ox + sx, 0, oz + sz, c0, 0.8);
    const mx = ox + Math.cos(yaw) * lean * h * 0.5;
    const mz = oz + Math.sin(yaw) * lean * h * 0.5;
    const m = b.vertex(mx - sx * 0.7, h * 0.6, mz - sz * 0.7, c1, 0.95);
    const m2 = b.vertex(mx + sx * 0.7, h * 0.6, mz + sz * 0.7, c1, 0.95);
    const t = b.vertex(
      ox + Math.cos(yaw) * lean * h * 1.3,
      h,
      oz + Math.sin(yaw) * lean * h * 1.3,
      c1,
      1.1,
    );
    b.quad(a, a2, m, m2);
    b.tri(m, m2, t);
  }
  petals.forEach((pc, f) => {
    const yaw = hash2(seed, 40 + f) * Math.PI * 2;
    const r = 0.05 + hash2(seed, 50 + f) * 0.12;
    const h = tall * (0.75 + hash2(seed, 60 + f) * 0.45);
    const top = new Vector3(Math.cos(yaw) * r, h, Math.sin(yaw) * r);
    b.tube(
      [new Vector3(0, 0, 0), new Vector3(top.x * 0.5, h * 0.55, top.z * 0.5), top],
      0.008,
      0.006,
      3,
      [0.3, 0.46, 0.16],
      0.8,
    );
    // The head: a ring of petals round a yellow middle, facing up and a little out.
    const mid = b.vertex(top.x, top.y + 0.012, top.z, [0.95, 0.8, 0.25], 1.1);
    const ring: number[] = [];
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = k % 2 ? 0.045 : 0.06;
      ring.push(b.vertex(top.x + Math.cos(a) * rr, top.y, top.z + Math.sin(a) * rr, pc, 1.05));
    }
    for (let k = 0; k < n; k++) b.tri(mid, ring[(k + 1) % n] ?? mid, ring[k] ?? mid);
  });
  return b.geometry();
}
