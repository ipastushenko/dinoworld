import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Euler, Matrix4 } from 'three';

export interface Part {
  /** Box size, or a ready geometry. */
  size?: [number, number, number];
  geometry?: BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  color: string;
}

/** A shape as plain triangles: positions and normals, three numbers per corner. */
interface Corners {
  position: Float32Array;
  normal: Float32Array;
}

function cornersOf(g: BufferGeometry): Corners {
  const flat = g.index ? g.toNonIndexed() : g.clone();
  if (!flat.hasAttribute('normal')) flat.computeVertexNormals();
  return {
    position: Float32Array.from(flat.getAttribute('position').array),
    normal: Float32Array.from(flat.getAttribute('normal').array),
  };
}

/** A box of size 1; each part's box is this one stretched. */
const UNIT_BOX = cornersOf(new BoxGeometry(1, 1, 1));
/** Ready shapes as triangles, worked out once per shape. */
const shapes = new WeakMap<BufferGeometry, Corners>();

const matrix = new Matrix4();
const euler = new Euler();
const color = new Color();
const NO_TURN: [number, number, number] = [0, 0, 0];

/**
 * Merges many coloured parts into one geometry, so they are drawn in a single call. Writes
 * straight into one set of arrays (no geometry per part): a building is made within a frame.
 */
export function mergeParts(parts: readonly Part[]): BufferGeometry {
  // Nothing left (a roof whose every beam fell in): an empty geometry.
  if (parts.length === 0) return new BufferGeometry();
  const shapeOf = (p: Part): Corners => {
    if (!p.geometry) return UNIT_BOX;
    let c = shapes.get(p.geometry);
    if (!c) {
      c = cornersOf(p.geometry);
      shapes.set(p.geometry, c);
    }
    return c;
  };
  let total = 0;
  for (const p of parts) total += shapeOf(p).position.length;
  const pos = new Float32Array(total);
  const nor = new Float32Array(total);
  const col = new Float32Array(total);
  let at = 0;
  for (const p of parts) {
    const c = shapeOf(p);
    const [sx, sy, sz] = p.geometry ? [1, 1, 1] : (p.size ?? [1, 1, 1]);
    matrix.makeRotationFromEuler(euler.set(...(p.rotation ?? NO_TURN)));
    const [m0, m1, m2, , m4, m5, m6, , m8, m9, m10] = matrix.elements;
    const [tx, ty, tz] = p.position;
    color.set(p.color);
    const n = c.position.length;
    for (let i = 0; i < n; i += 3) {
      const x = (c.position[i] ?? 0) * sx;
      const y = (c.position[i + 1] ?? 0) * sy;
      const z = (c.position[i + 2] ?? 0) * sz;
      pos[at + i] = m0 * x + m4 * y + m8 * z + tx;
      pos[at + i + 1] = m1 * x + m5 * y + m9 * z + ty;
      pos[at + i + 2] = m2 * x + m6 * y + m10 * z + tz;
      // A box's faces face along its own axes, so stretching it keeps them; only the turn counts.
      const a = c.normal[i] ?? 0;
      const b = c.normal[i + 1] ?? 0;
      const d = c.normal[i + 2] ?? 0;
      nor[at + i] = m0 * a + m4 * b + m8 * d;
      nor[at + i + 1] = m1 * a + m5 * b + m9 * d;
      nor[at + i + 2] = m2 * a + m6 * b + m10 * d;
      col[at + i] = color.r;
      col[at + i + 1] = color.g;
      col[at + i + 2] = color.b;
    }
    at += n;
  }
  const merged = new BufferGeometry();
  merged.setAttribute('position', new BufferAttribute(pos, 3));
  merged.setAttribute('normal', new BufferAttribute(nor, 3));
  merged.setAttribute('color', new BufferAttribute(col, 3));
  merged.computeBoundingSphere();
  return merged;
}
