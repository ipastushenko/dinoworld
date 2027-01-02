import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Sphere,
  Uint16BufferAttribute,
  Vector3,
} from 'three';

import { bodyOf, type BodyId } from './allBodies';
import { unpackCreature, type BakedCreature, type BakedMesh } from './creatureFile';
import { Field } from './sdf';
import type { CreatureDesc } from './species';

/**
 * A species ready to show: its baked body turned into geometries (near, far, ivory), the eyes
 * built from the description, and a way to make a fresh skeleton for each animal.
 */
export interface CreatureAsset {
  desc: CreatureDesc;
  near: BufferGeometry;
  far: BufferGeometry;
  ivory: BufferGeometry;
  eyes: BufferGeometry;
  /** The same eyes with far fewer triangles, for when they are a few pixels big. */
  eyesFar: () => BufferGeometry;
  /** A much lighter far body (made the first time it is asked for), for crowds. */
  coarse: () => BufferGeometry;
}

/** Every baked file, by body name (src/assets/creatures/<id>.bin). */
const URLS: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../../../assets/creatures/*.bin', {
      query: '?url',
      import: 'default',
      eager: true,
    }),
  ).map(([path, url]) => [path.replace(/^.*\/(.+)\.bin$/, '$1'), url]),
);

export function meshGeometry(m: BakedMesh): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(m.positions, 3));
  const normals = new InterleavedBuffer(m.normals, 4);
  g.setAttribute('normal', new InterleavedBufferAttribute(normals, 3, 0, true));
  // The 4th byte: how much this is wing skin (thin, glowing).
  g.setAttribute('aWingSkin', new InterleavedBufferAttribute(normals, 1, 3, true));
  g.setAttribute('skinIndex', new BufferAttribute(m.skinIndex, 4));
  g.setAttribute('skinWeight', new BufferAttribute(m.skinWeight, 4, true));
  g.setAttribute('aSkin', new BufferAttribute(m.extra, 4, true));
  const n = m.positions.length / 3;
  g.setIndex(
    n < 65536
      ? new Uint16BufferAttribute(Uint16Array.from(m.index), 1)
      : new BufferAttribute(m.index, 1),
  );
  g.computeBoundingSphere();
  // The animal moves and bends: room around the resting body.
  const s = g.boundingSphere ?? new Sphere();
  s.radius *= 1.3;
  return g;
}

/**
 * A much lighter copy of a body, for far away in a crowd (the dinosaur park): the vertices in
 * each cube of `cell` metres are merged into one (their place and normal averaged, the skin
 * weights of the first), and the triangles that shrink away are dropped.
 */
export function coarseMesh(m: BakedMesh, cell: number): BakedMesh {
  const n = m.positions.length / 3;
  const ids = new Map<number, number>();
  const remap = new Int32Array(n);
  const sum: number[] = [];
  const nsum: number[] = [];
  const first: number[] = [];
  const key = (v: number) => Math.floor(v / cell) + 4096;
  for (let i = 0; i < n; i++) {
    const x = m.positions[i * 3] ?? 0;
    const y = m.positions[i * 3 + 1] ?? 0;
    const z = m.positions[i * 3 + 2] ?? 0;
    const k = (key(x) * 8192 + key(y)) * 8192 + key(z);
    let c = ids.get(k);
    if (c === undefined) {
      c = first.length;
      ids.set(k, c);
      first.push(i);
      sum.push(0, 0, 0, 0);
      nsum.push(0, 0, 0, 0);
    }
    remap[i] = c;
    sum[c * 4] = (sum[c * 4] ?? 0) + x;
    sum[c * 4 + 1] = (sum[c * 4 + 1] ?? 0) + y;
    sum[c * 4 + 2] = (sum[c * 4 + 2] ?? 0) + z;
    sum[c * 4 + 3] = (sum[c * 4 + 3] ?? 0) + 1;
    for (let k2 = 0; k2 < 4; k2++)
      nsum[c * 4 + k2] = (nsum[c * 4 + k2] ?? 0) + (m.normals[i * 4 + k2] ?? 0);
  }
  const count = first.length;
  const positions = new Float32Array(count * 3);
  const normals = new Int8Array(count * 4);
  const skinIndex = new Uint8Array(count * 4);
  const skinWeight = new Uint8Array(count * 4);
  const extra = new Uint8Array(count * 4);
  for (let c = 0; c < count; c++) {
    const w = sum[c * 4 + 3] ?? 1;
    for (let k = 0; k < 3; k++) positions[c * 3 + k] = (sum[c * 4 + k] ?? 0) / w;
    const nx = nsum[c * 4] ?? 0;
    const ny = nsum[c * 4 + 1] ?? 0;
    const nz = nsum[c * 4 + 2] ?? 0;
    const l = Math.hypot(nx, ny, nz) || 1;
    normals[c * 4] = Math.round((nx / l) * 127);
    normals[c * 4 + 1] = Math.round((ny / l) * 127);
    normals[c * 4 + 2] = Math.round((nz / l) * 127);
    normals[c * 4 + 3] = Math.round((nsum[c * 4 + 3] ?? 0) / w);
    const f = first[c] ?? 0;
    for (let k = 0; k < 4; k++) {
      skinIndex[c * 4 + k] = m.skinIndex[f * 4 + k] ?? 0;
      skinWeight[c * 4 + k] = m.skinWeight[f * 4 + k] ?? 0;
      extra[c * 4 + k] = m.extra[f * 4 + k] ?? 0;
    }
  }
  const index: number[] = [];
  for (let t = 0; t < m.index.length; t += 3) {
    const a = remap[m.index[t] ?? 0] ?? 0;
    const b = remap[m.index[t + 1] ?? 0] ?? 0;
    const c = remap[m.index[t + 2] ?? 0] ?? 0;
    if (a !== b && b !== c && a !== c) index.push(a, b, c);
  }
  return { positions, normals, skinIndex, skinWeight, extra, index: new Uint32Array(index) };
}

/** Both eyes and their lids, in the head bone's space; all motion is in the eye shader. */
export function eyeGeometry(d: CreatureDesc, W = 40, H = 28): BufferGeometry {
  const head = d.joints.find((j) => j.name === 'head');
  const pos: number[] = [];
  const eye: number[] = [];
  const local: number[] = [];
  const fwd: number[] = [];
  const idx: number[] = [];
  const field = new Field(d);
  for (const e of d.eyes) {
    if (e.bone !== 'head' || !head) throw new Error(`${d.id}: eyes must sit on the head bone`);
    // Seat the eye on the skin: find the surface along its look, sink it to show half its
    // radius (cheeks and brows never bury it, whatever the shape).
    const dl = Math.hypot(e.dir[0], e.dir[1], e.dir[2]) || 1;
    const dir = [e.dir[0] / dl, e.dir[1] / dl, e.dir[2] / dl] as const;
    const at = (t: number) =>
      [e.at[0] + dir[0] * t, e.at[1] + dir[1] * t, e.at[2] + dir[2] * t] as const;
    const f = (t: number) => {
      const q = at(t);
      return field.dist(q[0], q[1], q[2]);
    };
    const step = e.r * 0.05;
    let t = 0;
    if (f(0) < 0) while (t < e.r * 8 && f(t) < 0) t += step;
    else while (t > -e.r * 8 && f(t) > 0) t -= step;
    const seat = at(t - e.r * 0.5);
    const c = [seat[0] - head.at[0], seat[1] - head.at[1], seat[2] - head.at[2]];
    for (const part of [0, 1]) {
      // The ball is a sphere; the lid, the upper half of a slightly bigger one.
      const base = pos.length / 3;
      const rows = part === 0 ? H : Math.ceil(H / 2) + 1;
      for (let j = 0; j <= rows; j++) {
        const th = (j / H) * Math.PI;
        for (let i = 0; i <= W; i++) {
          const ph = (i / W) * Math.PI * 2;
          // Eye frame: y up, z out of the eye. Poles on ±y.
          const x = Math.sin(th) * Math.cos(ph);
          const y = Math.cos(th);
          const z = Math.sin(th) * Math.sin(ph);
          pos.push(0, 0, 0);
          eye.push(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, e.r);
          local.push(x, y, z, part);
          fwd.push(e.dir[0], e.dir[1], e.dir[2]);
        }
      }
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < W; i++) {
          const a = base + j * (W + 1) + i;
          const b = a + W + 1;
          idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aEye', new Float32BufferAttribute(eye, 4));
  g.setAttribute('aLocal', new Float32BufferAttribute(local, 4));
  g.setAttribute('aFwd', new Float32BufferAttribute(fwd, 3));
  g.setIndex(idx);
  const r = Math.max(...d.eyes.map((e) => e.r));
  const far = Math.max(
    ...d.eyes.map((e) =>
      Math.hypot(
        e.at[0] - (head?.at[0] ?? 0),
        e.at[1] - (head?.at[1] ?? 0),
        e.at[2] - (head?.at[2] ?? 0),
      ),
    ),
  );
  g.boundingSphere = new Sphere(new Vector3(), far + r * 2);
  return g;
}

/** A fresh skeleton in the resting pose: bones at the joints, no rotation. */
export function makeBones(d: CreatureDesc): Bone[] {
  const bones = d.joints.map((j) => {
    const b = new Bone();
    b.name = j.name;
    return b;
  });
  d.joints.forEach((j, i) => {
    const b = bones[i];
    if (!b) return;
    const pi = j.parent ? d.joints.findIndex((k) => k.name === j.parent) : -1;
    const parent = pi >= 0 ? d.joints[pi] : null;
    b.position.set(
      j.at[0] - (parent?.at[0] ?? 0),
      j.at[1] - (parent?.at[1] ?? 0),
      j.at[2] - (parent?.at[2] ?? 0),
    );
    const pb = pi >= 0 ? bones[pi] : null;
    if (pb) pb.add(b);
  });
  return bones;
}

const cache = new Map<BodyId, Promise<CreatureAsset>>();

export function loadCreature(id: BodyId): Promise<CreatureAsset> {
  const hit = cache.get(id);
  if (hit) return hit;
  const url = URLS[id];
  if (!url) return Promise.reject(new Error(`creature ${id}: not baked`));
  const p = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`creature ${id}: ${r.status}`);
      return r.arrayBuffer();
    })
    .then((buf) => {
      const desc = bodyOf(id);
      const baked = unpackCreature(buf);
      if (baked.joints !== desc.joints.length)
        throw new Error(`${id}: skeleton changed, bake again`);
      return assetOf(desc, baked);
    });
  cache.set(id, p);
  return p;
}

/** A baked body made ready to show (a species' file, or a hybrid baked in the game). */
export function assetOf(desc: CreatureDesc, baked: BakedCreature): CreatureAsset {
  return {
    desc,
    near: meshGeometry(baked.near),
    far: meshGeometry(baked.far),
    coarse: (() => {
      let made: BufferGeometry | null = null;
      return () => (made ??= meshGeometry(coarseMesh(baked.far, desc.cell * 5)));
    })(),
    ivory: meshGeometry(baked.ivory),
    eyes: eyeGeometry(desc),
    eyesFar: (() => {
      let made: BufferGeometry | undefined;
      return () => (made ??= eyeGeometry(desc, 10, 8));
    })(),
  };
}
