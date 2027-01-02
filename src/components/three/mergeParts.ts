import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Euler, Matrix4 } from 'three';

export interface Part {
  /** Box size, or a ready geometry. */
  size?: [number, number, number];
  geometry?: BufferGeometry;
  /** A ready geometry stretched along its own axes (a post as high as the wall). */
  scale?: [number, number, number];
  /**
   * A worn stone block instead of the sharp box: which of the chipped shapes (any number; the
   * shape is stretched by `size` like the box).
   */
  block?: number;
  position: [number, number, number];
  rotation?: [number, number, number];
  /** Turned round y first, then tilted in its own frame ('YXZ'), instead of the usual order. */
  yawFirst?: boolean;
  color: string;
}

/** A shape as plain triangles: positions and normals, three numbers per corner. */
interface Corners {
  position: Float32Array;
  normal: Float32Array;
  /** The lowest and the highest y of the shape (for the shade from foot to top). */
  low: number;
  high: number;
}

function cornersOf(g: BufferGeometry): Corners {
  const flat = g.index ? g.toNonIndexed() : g.clone();
  if (!flat.hasAttribute('normal')) flat.computeVertexNormals();
  const position = Float32Array.from(flat.getAttribute('position').array);
  let low = Infinity;
  let high = -Infinity;
  for (let i = 1; i < position.length; i += 3) {
    const y = position[i] ?? 0;
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return {
    position,
    normal: Float32Array.from(flat.getAttribute('normal').array),
    low,
    high: Math.max(high, low + 1e-6),
  };
}

/**
 * The showcases' shade (see worldLook/build.ts `box`): each part darker at its foot and a little
 * lighter at its top, as if lit from above and in its own shadow below. Linear colour factors.
 */
const FOOT = Math.pow(0.72, 2.2);
const TOP = Math.pow(1.05, 2.2);

export interface MergeOptions {
  /** Shade every part from its foot to its top (the cartoon look of the showcases' models). */
  shade?: boolean;
}

/** A box of size 1; each part's box is this one stretched. */
const UNIT_BOX = cornersOf(new BoxGeometry(1, 1, 1));
/**
 * Worn blocks: a box of size 1 whose corners are knocked in by different amounts and whose
 * top edges sag a little (old stone: chipped, rounded, never quite square).
 */
const CHIPPED: Corners[] = Array.from({ length: 8 }, (_, k) => {
  const g = new BoxGeometry(1, 1, 1).toNonIndexed();
  const pos = g.getAttribute('position');
  const pushes = new Map<string, [number, number, number]>();
  let r = 9301 * (k + 1);
  const rnd = () => {
    r = (r * 16807) % 2147483647;
    return r / 2147483647;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x},${y},${z}`;
    let p = pushes.get(key);
    if (!p) {
      // Some corners are knocked off hard (a chip), most only a little.
      const hard = rnd() < 0.3 ? 0.22 : 0.07;
      p = [1 - rnd() * hard, 1 - rnd() * hard * (y > 0 ? 1.2 : 0.4), 1 - rnd() * hard];
      pushes.set(key, p);
    }
    pos.setXYZ(i, x * p[0], y * p[1], z * p[2]);
  }
  g.computeVertexNormals();
  return cornersOf(g);
});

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
export function mergeParts(parts: readonly Part[], o: MergeOptions = {}): BufferGeometry {
  // Nothing left (a roof whose every beam fell in): an empty geometry.
  if (parts.length === 0) return new BufferGeometry();
  const shapeOf = (p: Part): Corners => {
    if (p.block !== undefined) return CHIPPED[Math.abs(p.block) % CHIPPED.length] ?? UNIT_BOX;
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
    const [sx, sy, sz] = p.geometry ? (p.scale ?? [1, 1, 1]) : (p.size ?? [1, 1, 1]);
    matrix.makeRotationFromEuler(euler.set(...(p.rotation ?? NO_TURN), p.yawFirst ? 'YXZ' : 'XYZ'));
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
      // A worn block's faces lean a little: stretching tilts them the other way.
      let a = c.normal[i] ?? 0;
      let b = c.normal[i + 1] ?? 0;
      let d = c.normal[i + 2] ?? 0;
      if (p.block !== undefined || p.scale) {
        a /= sx;
        b /= sy;
        d /= sz;
        const l = Math.hypot(a, b, d) || 1;
        a /= l;
        b /= l;
        d /= l;
      }
      nor[at + i] = m0 * a + m4 * b + m8 * d;
      nor[at + i + 1] = m1 * a + m5 * b + m9 * d;
      nor[at + i + 2] = m2 * a + m6 * b + m10 * d;
      let k = 1;
      if (o.shade) {
        const t = ((c.position[i + 1] ?? 0) - c.low) / (c.high - c.low);
        k = FOOT + (TOP - FOOT) * t;
      }
      col[at + i] = color.r * k;
      col[at + i + 1] = color.g * k;
      col[at + i + 2] = color.b * k;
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
