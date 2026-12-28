import { BufferGeometry, Float32BufferAttribute } from 'three';

import { ARCH, heightAt } from './jungleLayout';
import { fbm } from './noise';

/**
 * The rock arch: a thick lumpy band swept along a tall half-ellipse, legs wider at the
 * bottom and sunk into the hill. Built once, one draw.
 */
export function archGeometry(): BufferGeometry {
  const ALONG = 72;
  const AROUND = 18;
  const pos: number[] = [];
  const idx: number[] = [];
  const half = ARCH.span / 2;
  const ground = heightAt(ARCH.x, ARCH.z);
  const ca = Math.cos(ARCH.yaw);
  const sa = Math.sin(ARCH.yaw);
  for (let i = 0; i <= ALONG; i++) {
    const t = i / ALONG;
    const a = Math.PI * (1 - t);
    // Centre line in the arch's own plane: x across, y up.
    const cx = Math.cos(a) * half;
    const cy = Math.sin(a) * (ARCH.height + 10) - 10;
    // Direction of the line, for the cross-section's frame.
    const tx = -Math.sin(a) * half;
    const ty = Math.cos(a) * ARCH.height;
    const tl = Math.hypot(tx, ty);
    const nx = -ty / tl;
    const ny = tx / tl;
    const legs = Math.pow(Math.abs(Math.cos(a)), 4);
    const r = 5 + 5 * legs;
    for (let k = 0; k <= AROUND; k++) {
      const b = (k / AROUND) * Math.PI * 2;
      const bump = 1 + 0.2 * fbm(t * 9, Math.sin((k / AROUND) * Math.PI * 2) * 2, 3, 11);
      const u = Math.cos(b) * r * bump;
      const depth = Math.sin(b) * r * 1.5 * bump;
      const lx = cx + nx * u;
      const ly = cy + ny * u;
      // Turned by the arch's yaw, standing on its hill.
      pos.push(ARCH.x + lx * ca + depth * sa, ground + ly, ARCH.z - lx * sa + depth * ca);
    }
  }
  for (let i = 0; i < ALONG; i++) {
    for (let k = 0; k < AROUND; k++) {
      const a = i * (AROUND + 1) + k;
      const b = a + AROUND + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
