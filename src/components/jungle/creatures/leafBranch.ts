import {
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { patchLight } from '../jungleLight';

/**
 * A leafy branch hanging from above, for the long-necked one to pluck at in the showcase:
 * round clumps of leaves in a few greens on a bough that leaves the picture at the top.
 * One draw, toon-lit like everything else. Its origin is the clump the head reaches for.
 */
export function leafBranch(size: number): Mesh {
  const parts: BufferGeometry[] = [];
  const paint = (g: BufferGeometry, c: Color) => {
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // A little lighter on top, as if the sun touched it.
      const k = 0.9 + 0.2 * Math.max(0, g.getAttribute('normal').getY(i));
      col[i * 3] = c.r * k;
      col[i * 3 + 1] = c.g * k;
      col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
  };
  const greens = ['#4f8a33', '#3d7a2c', '#6a9c3a', '#2f6626'].map((h) => new Color(h));
  // Many small clumps in a loose bunch (big ones read as balls); more of them higher up.
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 26; i++) {
    const up = rnd() * 2.6;
    const spread = 0.6 + up * 0.35;
    const a = rnd() * Math.PI * 2;
    const r = (0.38 + rnd() * 0.32) * size;
    const g = new IcosahedronGeometry(r, 1);
    g.deleteAttribute('uv');
    g.scale(1, 0.7, 1);
    g.rotateY(rnd() * 3);
    g.translate(Math.cos(a) * spread * size, up * size, Math.sin(a) * spread * size);
    parts.push(paint(g, greens[i % greens.length] ?? new Color('#4f8a33')));
  }
  const bough = new CylinderGeometry(0.12 * size, 0.2 * size, 9 * size, 8);
  bough.deleteAttribute('uv');
  bough.rotateZ(0.25);
  bough.translate(-1.0 * size, 5.5 * size, 0);
  parts.push(paint(bough.toNonIndexed(), new Color('#6b4a2c')));
  const g = mergeGeometries(parts);
  const m = new MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'jungle-show-branch';
  m.onBeforeCompile = (shader) => {
    patchLight(shader, { canopy: false });
  };
  return new Mesh(g, m);
}
