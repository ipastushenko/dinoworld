/**
 * Small tools for building plant and stone shapes: coloured parts merged into one geometry,
 * so a whole tree (trunk, crown, flowers) is one shape drawn with one material.
 */
import {
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { createRng, type Rng } from '@/game/rng';

export type { Rng };

/** A seeded random source for one variant of a family. */
export const rngFor = (family: string, variant: number) => {
  let h = 2166136261;
  for (const ch of family) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return createRng((h ^ Math.imul(variant + 1, 2654435761)) >>> 0);
};

/** A number in [a, b). */
export const range = (rng: Rng, a: number, b: number) => a + (b - a) * rng.next();

/** One part of a shape: its geometry and a colour (or a colour per vertex). */
export interface Part {
  g: BufferGeometry;
  color: Color | ((x: number, y: number, z: number) => Color);
}

const tmp = new Color();

/**
 * Merges coloured parts into one geometry with vertex colours. `shade` darkens low vertices
 * (soft light from above, like the old shapes): 0 = none.
 */
export function build(parts: Part[], shade = 0.25, top = 1): BufferGeometry {
  const ready = parts.map(({ g, color }) => {
    const flat = g.index ? g.toNonIndexed() : g;
    const pos = flat.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const c = typeof color === 'function' ? color(x, y, z) : color;
      const k = shade > 0 ? 1 - shade * (1 - Math.min(1, Math.max(0, y / top))) : 1;
      tmp.copy(c).multiplyScalar(k);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    flat.setAttribute('color', new BufferAttribute(colors, 3));
    flat.deleteAttribute('uv');
    return flat;
  });
  const merged = mergeGeometries(ready);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

/** A colour varied a little around `hex`. */
export function vary(rng: Rng, hex: string, amount = 0.08): Color {
  const c = new Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(
    (hsl.h + (rng.next() - 0.5) * amount * 0.5 + 1) % 1,
    Math.min(1, Math.max(0, hsl.s + (rng.next() - 0.5) * amount)),
    Math.min(1, Math.max(0, hsl.l + (rng.next() - 0.5) * amount)),
  );
}

/** Moves every vertex along its direction from the middle by a random amount (rocks, crowns). */
export function lumpy(g: BufferGeometry, rng: Rng, amount: number): BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const pos = flat.getAttribute('position');
  // The same point gets the same push (vertices are shared by several faces).
  const pushes = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let p = pushes.get(key);
    if (p === undefined) {
      p = 1 + (rng.next() - 0.5) * 2 * amount;
      pushes.set(key, p);
    }
    pos.setXYZ(i, x * p, y * p, z * p);
  }
  flat.computeVertexNormals();
  return flat;
}

/** A bent stem: a chain of short cylinders from (0,0,0) leaning towards `lean`. */
export function stem(
  height: number,
  r0: number,
  r1: number,
  segments: number,
  sides: number,
  bend: (t: number) => [number, number],
): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const [x0, z0] = bend(t0);
    const [x1, z1] = bend(t1);
    const len = Math.hypot(x1 - x0, height / segments, z1 - z0);
    const c = new CylinderGeometry(r0 + (r1 - r0) * t1, r0 + (r1 - r0) * t0, len, sides, 1, true);
    // Point the cylinder from (x0, y0, z0) to (x1, y1, z1).
    const tilt = Math.atan2(Math.hypot(x1 - x0, z1 - z0), height / segments);
    const dir = Math.atan2(x1 - x0, z1 - z0);
    c.translate(0, len / 2, 0)
      .rotateX(tilt)
      .rotateY(dir)
      .translate(x0, t0 * height, z0);
    parts.push(c);
  }
  return parts;
}

/** A blob of leaves: a squashed, lumpy ball. */
export const blob = (rng: Rng, r: number, detail: 0 | 1, squash = 0.85) =>
  lumpy(new IcosahedronGeometry(r, detail), rng, 0.18).scale(1, squash, 1);

/** A cone of needles (conifers). */
export const tier = (r: number, h: number, sides: number) => new ConeGeometry(r, h, sides);

/** A flat leaf: a squashed sphere, lying along +z. */
export const leaf = (len: number, width: number, sides = 5) =>
  new SphereGeometry(len / 2, sides, 3).scale(width / len, 0.08, 1).translate(0, 0, len / 2);
