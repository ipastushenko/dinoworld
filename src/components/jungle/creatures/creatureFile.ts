/**
 * The baked creature file (src/assets/creatures/<id>.bin): a small header, then three meshes
 * (the near body, the far body, the ivory: teeth and claws). Per vertex: position (3 × 16 bits
 * on the mesh's box; the bake snaps to that grid, so the file reads back exactly), normal
 * (3 signed bytes, then the wing-skin weight), 4 bone indices and 4 weights (bytes summing
 * to 255), extra bytes (curvature, thickness, mouth, crest). Indices are 16-bit when they fit. Blocks are 4-byte aligned.
 */

export interface BakedMesh {
  positions: Float32Array;
  normals: Int8Array;
  skinIndex: Uint8Array;
  skinWeight: Uint8Array;
  extra: Uint8Array;
  index: Uint32Array;
  /** The 16-bit position grid (min, step per axis), once snapped or read. */
  grid?: { min: number[]; step: number[] };
}

export interface BakedCreature {
  hash: number;
  joints: number;
  near: BakedMesh;
  far: BakedMesh;
  ivory: BakedMesh;
}

const MAGIC = 0x314f4e44; // "DNO1"
const VERSION = 1;

const pad4 = (n: number) => (n + 3) & ~3;
const wide = (m: BakedMesh) => m.positions.length / 3 > 65535;
const meshBytes = (m: BakedMesh) =>
  32 +
  pad4(m.positions.length * 2) +
  m.normals.byteLength * 4 +
  pad4(m.index.length * (wide(m) ? 4 : 2));

/** The box and step of a mesh's 16-bit positions. */
function grid(pos: Float32Array): { min: number[]; step: number[] } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    const k = i % 3;
    const v = pos[i] ?? 0;
    if (v < (min[k] ?? 0)) min[k] = v;
    if (v > (max[k] ?? 0)) max[k] = v;
  }
  const m = min.map((v) => Math.fround(Number.isFinite(v) ? v : 0));
  const step = max.map((v, k) => Math.fround(Math.max(1e-9, (v - (m[k] ?? 0)) / 65535) * 1.0001));
  return { min: m, step };
}

/** Moves the positions onto the file's 16-bit grid (the bake does this, so files read exactly). */
export function snapToGrid(m: BakedMesh): void {
  const g = grid(m.positions);
  const { min, step } = g;
  m.grid = g;
  for (let i = 0; i < m.positions.length; i++) {
    const k = i % 3;
    const q = Math.round(((m.positions[i] ?? 0) - (min[k] ?? 0)) / (step[k] ?? 1));
    m.positions[i] = Math.fround((min[k] ?? 0) + q * (step[k] ?? 1));
  }
}

export function packCreature(c: BakedCreature): ArrayBuffer {
  const meshes = [c.near, c.far, c.ivory];
  const size = 20 + meshes.reduce((s, m) => s + meshBytes(m), 0);
  const buf = new ArrayBuffer(size);
  const dv = new DataView(buf);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, VERSION, true);
  dv.setUint32(8, c.hash, true);
  dv.setUint32(12, c.joints, true);
  dv.setUint32(16, meshes.length, true);
  let o = 20;
  const put = (a: ArrayBufferView) => {
    new Uint8Array(buf, o, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    o += a.byteLength;
  };
  for (const m of meshes) {
    const n = m.positions.length / 3;
    dv.setUint32(o, n, true);
    dv.setUint32(o + 4, m.index.length, true);
    const { min, step } = m.grid ?? grid(m.positions);
    for (let k = 0; k < 3; k++) {
      dv.setFloat32(o + 8 + k * 4, min[k] ?? 0, true);
      dv.setFloat32(o + 20 + k * 4, step[k] ?? 1, true);
    }
    o += 32;
    const q = new Uint16Array(n * 3);
    for (let i = 0; i < q.length; i++) {
      const k = i % 3;
      q[i] = Math.round(((m.positions[i] ?? 0) - (min[k] ?? 0)) / (step[k] ?? 1));
    }
    put(q);
    o = pad4(o);
    put(m.normals);
    put(m.skinIndex);
    put(m.skinWeight);
    put(m.extra);
    put(wide(m) ? m.index : Uint16Array.from(m.index));
    o = pad4(o);
  }
  return buf;
}

export function unpackCreature(buf: ArrayBuffer): BakedCreature {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('not a creature file');
  if (dv.getUint32(4, true) !== VERSION) throw new Error('old creature file: bake again');
  let o = 20;
  const meshes: BakedMesh[] = [];
  const count = dv.getUint32(16, true);
  for (let i = 0; i < count; i++) {
    const n = dv.getUint32(o, true);
    const ni = dv.getUint32(o + 4, true);
    const min = [0, 1, 2].map((k) => dv.getFloat32(o + 8 + k * 4, true));
    const step = [0, 1, 2].map((k) => dv.getFloat32(o + 20 + k * 4, true));
    o += 32;
    const q = new Uint16Array(buf, o, n * 3);
    const positions = new Float32Array(n * 3);
    for (let j = 0; j < q.length; j++) {
      const k = j % 3;
      positions[j] = Math.fround((min[k] ?? 0) + (q[j] ?? 0) * (step[k] ?? 1));
    }
    o = pad4(o + n * 6);
    const normals = new Int8Array(buf, o, n * 4);
    o += n * 4;
    const skinIndex = new Uint8Array(buf, o, n * 4);
    o += n * 4;
    const skinWeight = new Uint8Array(buf, o, n * 4);
    o += n * 4;
    const extra = new Uint8Array(buf, o, n * 4);
    o += n * 4;
    const index =
      n > 65535 ? new Uint32Array(buf, o, ni) : Uint32Array.from(new Uint16Array(buf, o, ni));
    o = pad4(o + ni * (n > 65535 ? 4 : 2));
    meshes.push({ positions, normals, skinIndex, skinWeight, extra, index, grid: { min, step } });
  }
  const [near, far, ivory] = meshes;
  if (!near || !far || !ivory) throw new Error('creature file: meshes missing');
  return { hash: dv.getUint32(8, true), joints: dv.getUint32(12, true), near, far, ivory };
}
