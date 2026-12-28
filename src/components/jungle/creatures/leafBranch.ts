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
const GREENS = ['#4f8a33', '#3d7a2c', '#6a9c3a', '#2f6626'].map((h) => new Color(h));
const BARK = new Color('#6b4a2c');

/** Many small clumps in a loose bunch (big ones read as balls); more of them higher up. */
function clumps(parts: BufferGeometry[], size: number, count: number, seed0: number): void {
  let seed = seed0;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    const up = rnd() * 2.6;
    const spread = 0.6 + up * 0.35;
    const a = rnd() * Math.PI * 2;
    const r = (0.38 + rnd() * 0.32) * size;
    const g = new IcosahedronGeometry(r, 1);
    g.deleteAttribute('uv');
    g.scale(1, 0.7, 1);
    g.rotateY(rnd() * 3);
    g.translate(Math.cos(a) * spread * size, up * size, Math.sin(a) * spread * size);
    parts.push(paint(g, GREENS[i % GREENS.length] ?? BARK));
  }
}

function material(): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'jungle-show-branch';
  m.onBeforeCompile = (shader) => {
    patchLight(shader, { canopy: false });
  };
  return m;
}

export function leafBranch(size: number): Mesh {
  const parts: BufferGeometry[] = [];
  clumps(parts, size, 26, 7);
  const bough = new CylinderGeometry(0.12 * size, 0.2 * size, 9 * size, 8);
  bough.deleteAttribute('uv');
  bough.rotateZ(0.25);
  bough.translate(-1.0 * size, 5.5 * size, 0);
  parts.push(paint(bough.toNonIndexed(), BARK));
  return new Mesh(mergeGeometries(parts), material());
}

/**
 * The long-neck's feeding tree in the jungle: a trunk, a round crown of leaf clumps, and one
 * low leafy bough reaching out (along +z) to `reach` metres, at `low` metres up, the leaves it
 * plucks. The origin is the trunk's foot; one draw.
 */
export function feedTree(height: number, low: number, reach: number): Mesh {
  const parts: BufferGeometry[] = [];
  const trunk = new CylinderGeometry(0.45, 0.8, height, 10);
  trunk.deleteAttribute('uv');
  trunk.translate(0, height / 2, 0);
  parts.push(paint(trunk.toNonIndexed(), BARK));
  const crown: BufferGeometry[] = [];
  clumps(crown, 3.2, 30, 11);
  for (const g of crown) g.translate(0, height - 3, 0);
  parts.push(...crown);
  // The low bough, out to the clump the head reaches for.
  const fork = Math.min(height - 3, low + 2.5);
  const len = Math.hypot(reach, fork - low);
  const bough = new CylinderGeometry(0.3, 0.12, len, 8);
  bough.deleteAttribute('uv');
  // Its top end at the trunk, its thin end out at the leaves.
  bough.rotateX(Math.atan2(-reach, fork - low));
  bough.translate(0, (fork + low) / 2, reach / 2);
  parts.push(paint(bough.toNonIndexed(), BARK));
  const leaves: BufferGeometry[] = [];
  clumps(leaves, 1, 26, 7);
  for (const g of leaves) g.translate(0, low, reach);
  parts.push(...leaves);
  return new Mesh(mergeGeometries(parts), material());
}
