import { snapToGrid, type BakedMesh, type BakedCreature } from './creatureFile';
import { Field } from './sdf';
import { bakeHash, jointIndex, REGION, type CreatureDesc, type V3 } from './species';
import { surfaceNets } from './surfaceNets';

/**
 * Bakes a creature's body from its description: the smooth mesh (near and far), and per vertex
 * the normal, the bone weights, the curvature (folds), the thickness (thin skin glows) and the
 * region. Plus the teeth and claws (ivory), each fixed to one bone. Runs in
 * scripts/bake-creatures.ts, never in the game.
 */

/** Keeps the 4 biggest weights, quantised to bytes that sum to exactly 255. */
export function quantiseWeights(
  w: Map<number, number>,
  idx: Uint8Array,
  wt: Uint8Array,
  o: number,
) {
  const top = [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((s, [, v]) => s + v, 0) || 1;
  let left = 255;
  top.forEach(([b, v], i) => {
    const q = i === top.length - 1 ? left : Math.round((v / sum) * 255);
    idx[o + i] = b;
    wt[o + i] = Math.max(0, Math.min(left, q));
    left -= wt[o + i] ?? 0;
  });
  // Rounding left something over: give it to the biggest.
  if (left > 0) wt[o] = (wt[o] ?? 0) + left;
}

function bakeBody(d: CreatureDesc, field: Field, h: number): BakedMesh {
  const b = field.bounds;
  const g: [number, number, number] = [0, 0, 0];
  const net = surfaceNets(
    (x, y, z) => field.dist(x, y, z),
    [b[0] ?? 0, b[1] ?? 0, b[2] ?? 0],
    [b[3] ?? 0, b[4] ?? 0, b[5] ?? 0],
    h,
    (p) => {
      // Pull the vertex onto the surface (a few Newton steps, never more than half a cell).
      for (let it = 0; it < 3; it++) {
        const f = field.dist(p[0], p[1], p[2]);
        field.grad(p[0], p[1], p[2], h * 0.25, g);
        const l2 = (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) / (h * 0.5) ** 2;
        if (l2 < 1e-8) break;
        let sx = (-f * g[0]) / (h * 0.5) / l2;
        let sy = (-f * g[1]) / (h * 0.5) / l2;
        let sz = (-f * g[2]) / (h * 0.5) / l2;
        const len = Math.hypot(sx, sy, sz);
        if (len > h * 0.5) {
          sx *= (h * 0.5) / len;
          sy *= (h * 0.5) / len;
          sz *= (h * 0.5) / len;
        }
        p[0] += sx;
        p[1] += sy;
        p[2] += sz;
      }
    },
  );
  const n = net.positions.length / 3;
  const normals = new Int8Array(n * 4);
  const skinIndex = new Uint8Array(n * 4);
  const skinWeight = new Uint8Array(n * 4);
  const extra = new Uint8Array(n * 4);
  const w = new Map<number, number>();
  const e = h * 0.5;
  for (let i = 0; i < n; i++) {
    const x = net.positions[i * 3] ?? 0;
    const y = net.positions[i * 3 + 1] ?? 0;
    const z = net.positions[i * 3 + 2] ?? 0;
    field.grad(x, y, z, e, g);
    const l = Math.hypot(g[0], g[1], g[2]) || 1;
    const nx = g[0] / l;
    const ny = g[1] / l;
    const nz = g[2] / l;
    normals[i * 4] = Math.round(nx * 127);
    normals[i * 4 + 1] = Math.round(ny * 127);
    normals[i * 4 + 2] = Math.round(nz * 127);
    // Curvature: the field's Laplacian (convex > 0, folds and creases < 0).
    const c = h;
    const f0 = field.dist(x, y, z);
    const lap =
      (field.dist(x + c, y, z) +
        field.dist(x - c, y, z) +
        field.dist(x, y + c, z) +
        field.dist(x, y - c, z) +
        field.dist(x, y, z + c) +
        field.dist(x, y, z - c) -
        6 * f0) /
      (c * c);
    const curv = 0.5 + 0.5 * Math.tanh((lap * d.curvRef) / 4);
    // Thickness: how deep the body goes behind this point (the deepest inside, twice).
    let deepest = 0;
    for (let t = h; t < d.thickRef * 1.5; t += h) {
      const s = field.dist(x - nx * t, y - ny * t, z - nz * t);
      if (s < deepest) deepest = s;
      else if (s > deepest + h) break;
    }
    const thick = Math.min(1, (-2 * deepest) / d.thickRef);
    const region = field.bones(x, y, z, w);
    quantiseWeights(w, skinIndex, skinWeight, i * 4);
    // Weights, not region numbers, so the shader can blend them smoothly across triangles.
    normals[i * 4 + 3] = region === REGION.membrane ? 127 : 0;
    extra[i * 4] = Math.round(curv * 255);
    extra[i * 4 + 1] = Math.round(thick * 255);
    extra[i * 4 + 2] = Math.round(field.mouth(x, y, z, h) * 255);
    extra[i * 4 + 3] = region === REGION.crest ? 255 : 0;
  }
  return { positions: net.positions, normals, skinIndex, skinWeight, extra, index: net.index };
}

/** A cone (base ring and tip), for a tooth or a claw, fixed to one bone. */
function cone(
  out: { pos: number[]; nrm: number[]; bone: number[]; idx: number[] },
  from: V3,
  to: V3,
  r: number,
  bone: number,
) {
  const ax = to[0] - from[0];
  const ay = to[1] - from[1];
  const az = to[2] - from[2];
  const len = Math.hypot(ax, ay, az) || 1;
  const dx = ax / len;
  const dy = ay / len;
  const dz = az / len;
  // Two directions across the axis.
  let ux = -dz;
  let uy = 0;
  let uz = dx;
  if (Math.hypot(ux, uy, uz) < 0.1) {
    ux = 0;
    uy = dz;
    uz = -dy;
  }
  const ul = Math.hypot(ux, uy, uz);
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const vx = dy * uz - dz * uy;
  const vy = dz * ux - dx * uz;
  const vz = dx * uy - dy * ux;
  const sides = 6;
  const base = out.pos.length / 3;
  const slope = r / len;
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2;
    const cx = Math.cos(a) * ux + Math.sin(a) * vx;
    const cy = Math.cos(a) * uy + Math.sin(a) * vy;
    const cz = Math.cos(a) * uz + Math.sin(a) * vz;
    out.pos.push(from[0] + cx * r, from[1] + cy * r, from[2] + cz * r);
    const nl = Math.hypot(cx + dx * slope, cy + dy * slope, cz + dz * slope);
    out.nrm.push((cx + dx * slope) / nl, (cy + dy * slope) / nl, (cz + dz * slope) / nl);
    out.bone.push(bone);
  }
  out.pos.push(to[0], to[1], to[2]);
  out.nrm.push(dx, dy, dz);
  out.bone.push(bone);
  for (let s = 0; s < sides; s++) out.idx.push(base + s, base + ((s + 1) % sides), base + sides);
  // A cap at the base (hidden in the gum or the toe, but keeps the mesh closed).
  for (let s = 1; s + 1 < sides; s++) out.idx.push(base, base + s + 1, base + s);
}

function bakeIvory(d: CreatureDesc, field: Field): BakedMesh {
  const out = {
    pos: [] as number[],
    nrm: [] as number[],
    bone: [] as number[],
    idx: [] as number[],
  };
  for (const row of d.teeth) {
    const bone = jointIndex(d, row.bone);
    for (let i = 0; i < row.count; i++) {
      const z = row.z0 + ((row.z1 - row.z0) * i) / Math.max(1, row.count - 1);
      // Find the side of the mouth at this place: walk out until outside the body.
      const y = row.y;
      const ys = y + row.dir * row.radius * 2.5;
      let x = 0;
      const step = d.cell * 0.25;
      while (x < 5 && field.dist(x, ys, z) < 0) x += step;
      if (x <= step) continue;
      const inset = row.radius * 1.6;
      for (const side of [1, -1]) {
        const bx = side * Math.max(0, x - inset);
        const base: V3 = [bx, y + row.dir * row.radius, z];
        const tip: V3 = [bx * 0.97, y - row.dir * row.length, z + row.length * 0.15];
        cone(out, base, tip, row.radius, bone);
      }
    }
  }
  for (const c of d.claws) cone(out, c.from, c.to, c.r, jointIndex(d, c.bone));
  const n = out.pos.length / 3;
  const normals = new Int8Array(n * 4);
  const skinIndex = new Uint8Array(n * 4);
  const skinWeight = new Uint8Array(n * 4);
  const extra = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) normals[i * 4 + k] = Math.round((out.nrm[i * 3 + k] ?? 0) * 127);
    skinIndex[i * 4] = out.bone[i] ?? 0;
    skinWeight[i * 4] = 255;
    extra[i * 4] = 128;
  }
  return {
    positions: new Float32Array(out.pos),
    normals,
    skinIndex,
    skinWeight,
    extra,
    index: new Uint32Array(out.idx),
  };
}

/** Edges not shared by exactly two triangles running opposite ways (0: closed and outward). */
export function openEdges(m: BakedMesh): number {
  const directed = new Map<number, number>();
  const n = m.positions.length / 3;
  for (let t = 0; t < m.index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = m.index[t + e] ?? 0;
      const b = m.index[t + ((e + 1) % 3)] ?? 0;
      const k = a * n + b;
      directed.set(k, (directed.get(k) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const [k, c] of directed) {
    const a = Math.floor(k / n);
    const b = k % n;
    if (c !== 1 || directed.get(b * n + a) !== 1) bad++;
  }
  return bad;
}

/**
 * A body baked closed: where two surfaces pass closer than a cell (a short arm by the chest),
 * the net can pinch into a few open edges; then the grid is moved a little and baked again.
 */
function bakeClosed(d: CreatureDesc, field: Field, h: number): BakedMesh {
  let best: BakedMesh | null = null;
  let bestBad = Infinity;
  for (const k of [1, 1.013, 0.987, 1.027, 0.973, 1.041, 0.959]) {
    const m = bakeBody(d, field, h * k);
    const bad = openEdges(m);
    if (bad === 0) return m;
    if (bad < bestBad) {
      best = m;
      bestBad = bad;
    }
  }
  return best ?? bakeBody(d, field, h);
}

export function bakeCreature(d: CreatureDesc): BakedCreature {
  const field = new Field(d);
  const out: BakedCreature = {
    hash: bakeHash(d),
    joints: d.joints.length,
    near: bakeClosed(d, field, d.cell),
    far: bakeClosed(d, new Field(d, d.cell * 2.2 * 0.75, d.cell * 2.2 * 3), d.cell * 2.2),
    ivory: bakeIvory(d, field),
  };
  snapToGrid(out.near);
  snapToGrid(out.far);
  snapToGrid(out.ivory);
  return out;
}
