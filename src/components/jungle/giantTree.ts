import type { BufferGeometry } from 'three';
import { Matrix4, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { GIANT_TREE, heightAt } from './jungleLayout';
import { fbm, hash2 } from './noise';
import { Builder, crownGeometry, heart, leaf, lin, type RGB } from './plantShapes';

/**
 * The giant tree by the clearing: a trunk 4 m thick and ~48 m tall standing on board-like
 * roots, big branches holding a crown ~40 m across, and lianas — hanging from the branches,
 * looping down to the ground, winding up the trunk. Built once, in world space.
 */
export const GIANT = { height: 48, crown: 40 } as const;

const BARK: RGB = [0.5, 0.42, 0.34];
const LIANA: RGB = [0.36, 0.38, 0.2];

export interface GiantTreeParts {
  bark: BufferGeometry;
  leaves: BufferGeometry;
  /** Where branch tips are (for crown blobs and lianas). */
  tips: Vector3[];
}

/** Bark streaks: darker grooves running up the trunk. */
function streak(g: BufferGeometry) {
  const p = g.getAttribute('position');
  const c = g.getAttribute('color');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z - GIANT_TREE.z, x - GIANT_TREE.x);
    const groove = 0.78 + 0.32 * fbm(a * 6, y * 0.08, 2, 5);
    c.setXYZ(i, c.getX(i) * groove, c.getY(i) * groove, c.getZ(i) * groove);
  }
}

/** A board root: a tall thin fin from the trunk down to the ground, curving out. */
function buttress(b: Builder, base: Vector3, angle: number, reach: number, tall: number) {
  const N = 10;
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const sx = -dz;
  const sz = dx;
  for (const side of [-1, 1]) {
    const start = b.pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const r = GIANT_TREE.trunk * 0.8 + t * reach;
      const top = tall * (1 - t) * (1 - t) + 0.2;
      const th = (0.55 * (1 - t) + 0.12) * side;
      const x = base.x + dx * r + sx * th;
      const z = base.z + dz * r + sz * th;
      const ground = heightAt(x, z) - 0.6;
      b.vertex(x, ground, z, BARK, 0.55);
      b.vertex(x, base.y + top, z, BARK, 0.95);
    }
    for (let i = 0; i < N; i++) {
      const a = start + i * 2;
      if (side > 0) b.quad(a, a + 1, a + 2, a + 3);
      else b.quad(a + 1, a, a + 3, a + 2);
    }
  }
}

/**
 * A liana from `a` to `b`: it sags out sideways (not along itself, or a long drop would read
 * as a straight rod), winds in a loose helix that widens lower down, and is thicker at the top;
 * small leaves along it.
 */
function liana(bark: Builder, leaves: Builder, a: Vector3, b: Vector3, sag: number, seed: number) {
  const pts: Vector3[] = [];
  const N = 30;
  // Sideways: across the line, level.
  const along = b.clone().sub(a);
  const side = new Vector3(-along.z, 0, along.x);
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize();
  const turns = 2.5 + hash2(seed, 41) * 2;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = a.clone().lerp(b, t);
    const bow = Math.sin(Math.PI * t);
    p.y -= bow * sag * 0.5;
    p.addScaledVector(side, bow * (sag * 0.5 + 1.2) * (hash2(seed, 42) > 0.5 ? 1 : -1));
    const amp = 0.12 + 0.45 * t;
    const ph = t * turns * Math.PI * 2 + seed;
    p.x += Math.cos(ph) * amp;
    p.z += Math.sin(ph) * amp;
    pts.push(p);
  }
  bark.tube(pts, 0.14, 0.06, 6, LIANA, 0.8);
  addLeaves(leaves, pts, seed);
}

function addLeaves(leaves: Builder, pts: Vector3[], seed: number) {
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i] ?? new Vector3();
    for (let k = 0; k < 2; k++) {
      if (hash2(seed, i * 3 + k) < 0.3) continue;
      const yaw = hash2(seed, i * 7 + k) * Math.PI * 2;
      leaf(leaves, p, yaw, -0.2, 0.45, 0.2, 0.6, heart, [0.18, 0.4, 0.14], [0.36, 0.58, 0.2], 3);
    }
  }
}

/** The trunk's middle line and the eight big branches' lines (no geometry). */
function skeleton(): { base: Vector3; trunk: Vector3[]; branches: Vector3[][] } {
  const base = new Vector3(GIANT_TREE.x, heightAt(GIANT_TREE.x, GIANT_TREE.z), GIANT_TREE.z);
  const H = GIANT.height;
  // The trunk, slightly leaning and twisting, tapering to the crown.
  const trunk: Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    trunk.push(
      new Vector3(
        base.x + Math.sin(t * 2.2) * 1.2,
        base.y - 1 + t * (H * 0.82),
        base.z + Math.sin(t * 1.4) * 0.8,
      ),
    );
  }
  // Branches: out and up from the upper trunk.
  const top = trunk[trunk.length - 1] ?? base;
  const branches: Vector3[][] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + hash2(i, 11) * 0.5;
    const from = trunk[9 + (i % 5)] ?? top;
    const reach = 11 + hash2(i, 12) * 6;
    const rise = 5 + hash2(i, 13) * 6;
    const pts: Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      pts.push(
        new Vector3(
          from.x + Math.cos(a) * reach * t,
          from.y + rise * Math.sqrt(t),
          from.z + Math.sin(a) * reach * t,
        ),
      );
    }
    branches.push(pts);
  }
  return { base, trunk, branches };
}

const BRANCH_R = [0.85, 0.3] as const;

/**
 * Places to sit on the big branches (for pterodactyls): on top of `count` branches, a bit
 * out from the trunk, under the crown; heading along the branch, outwards.
 */
export function giantSeats(
  count: number,
  along = 0.3,
): { x: number; y: number; z: number; heading: number }[] {
  const { branches } = skeleton();
  const out: { x: number; y: number; z: number; heading: number }[] = [];
  // The lowest branches: their inner part runs under the crown, so a sitter is seen from below.
  const low = [...branches].sort((p, q) => (p[0]?.y ?? 0) - (q[0]?.y ?? 0));
  for (let k = 0; k < count; k++) {
    const pts = low[k % low.length] ?? [];
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (!first || !last) continue;
    const f = along * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const a = pts[i] ?? first;
    const b = pts[i + 1] ?? last;
    const p = a.clone().lerp(b, f - i);
    const r = BRANCH_R[0] + (BRANCH_R[1] - BRANCH_R[0]) * along;
    out.push({
      x: p.x,
      y: p.y + r,
      z: p.z,
      heading: Math.atan2(last.x - first.x, last.z - first.z),
    });
  }
  return out;
}

export function giantTree(): GiantTreeParts {
  const bark = new Builder();
  const leafB = new Builder();
  const { base, trunk, branches } = skeleton();
  bark.tube(trunk, GIANT_TREE.trunk, GIANT_TREE.trunk * 0.5, 16, BARK, 0.55);

  // Board roots.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + hash2(i, 1) * 0.4;
    buttress(bark, base, a, 3.5 + hash2(i, 2) * 2.5, 5 + hash2(i, 3) * 3);
  }

  const tips: Vector3[] = [];
  const top = trunk[trunk.length - 1] ?? base;
  for (const pts of branches) {
    bark.tube(pts, BRANCH_R[0], BRANCH_R[1], 8, BARK, 0.7);
    tips.push(pts[pts.length - 1] ?? top);
  }
  tips.push(top.clone().add(new Vector3(0, 4, 0)));

  // Crown: big soft blobs on every branch tip and over the top.
  const parts: BufferGeometry[] = [];
  const m = new Matrix4();
  tips.forEach((tip, i) => {
    const s = i === tips.length - 1 ? 13 : 9 + hash2(i, 21) * 3;
    const g = crownGeometry(6, 1);
    m.makeScale(s, s * 0.6, s).setPosition(tip.x, tip.y + 2, tip.z);
    g.applyMatrix4(m);
    // The crown's own green, baked into the vertices.
    const c = g.getAttribute('color');
    const tint: RGB = i % 3 === 0 ? [0.45, 0.66, 0.22] : [0.3, 0.55, 0.2];
    for (let k = 0; k < c.count; k++) {
      c.setXYZ(k, c.getX(k) * lin(tint[0]), c.getY(k) * lin(tint[1]), c.getZ(k) * lin(tint[2]));
    }
    parts.push(g);
  });

  // Lianas: hanging from the branches, some looping to the ground, two winding up the trunk.
  tips.slice(0, 8).forEach((tip, i) => {
    const mid = trunk[10] ?? top;
    const hang = tip.clone().lerp(mid, 0.25 + hash2(i, 31) * 0.3);
    hang.y -= 1;
    if (i % 2 === 0) {
      // Down to the ground a few metres out.
      const a = Math.atan2(hang.z - base.z, hang.x - base.x) + 0.3;
      const d = 9 + hash2(i, 32) * 6;
      const gx = base.x + Math.cos(a) * d;
      const gz = base.z + Math.sin(a) * d;
      liana(bark, leafB, hang, new Vector3(gx, heightAt(gx, gz) - 0.2, gz), 3, i);
    } else {
      // Free-hanging, down to a little above the ground.
      liana(
        bark,
        leafB,
        hang,
        new Vector3(hang.x + 1, base.y + 2 + hash2(i, 33) * 6, hang.z),
        0.5,
        i,
      );
    }
  });
  for (let w = 0; w < 2; w++) {
    const pts: Vector3[] = [];
    for (let k = 0; k <= 60; k++) {
      const t = k / 60;
      const p = trunk[Math.min(14, Math.floor(t * 9))] ?? base;
      const a = t * 9 + w * Math.PI;
      const r = GIANT_TREE.trunk * (1 - t * 0.35) + 0.12;
      pts.push(new Vector3(p.x + Math.cos(a) * r, base.y - 0.5 + t * 28, p.z + Math.sin(a) * r));
    }
    bark.tube(pts, 0.14, 0.1, 5, LIANA, 0.8);
    addLeaves(
      leafB,
      pts.filter((_, k) => k % 3 === 0),
      40 + w,
    );
  }

  const barkG = bark.geometry();
  streak(barkG);
  const leafG = leafB.geometry();
  leafG.deleteAttribute('uv');
  const leaves = mergeGeometries([...parts.map((p) => p.toNonIndexed()), leafG.toNonIndexed()]);
  for (const p of parts) p.dispose();
  leafG.dispose();
  return { bark: barkG, leaves, tips };
}
