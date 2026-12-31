import { REGION, type CreatureDesc, type V3 } from './species';

/**
 * The body as a distance field: negative inside, positive outside, about metres. Parts are
 * round cones (tubes) and thin sheets, blended with a soft minimum so there are no seams; the
 * mouth's slit is cut out with a soft maximum. Also says which bones carry the skin at a point
 * (for the bone weights) and its region.
 */

interface Seg {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  r1: number;
  r2: number;
  b1: number;
  b2: number;
}

interface TubeP {
  kind: 'tube';
  segs: Seg[];
  sx: number;
  sy: number;
  sz: number;
  smin: number;
  blend: number;
  region: number;
  box: Float64Array;
}

interface SheetP {
  kind: 'sheet';
  a: V3;
  b: V3;
  c: V3;
  bones: [number, number, number];
  half: number;
  blend: number;
  region: number;
  box: Float64Array;
}

interface CutP {
  at: V3;
  half: V3;
  cos: number;
  sin: number;
  blend: number;
}

type Prim = TubeP | SheetP;

const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** iq's round cone between a (radius r1) and b (radius r2); t is the place along it. */
function roundCone(px: number, py: number, pz: number, s: Seg, out: { t: number }): number {
  const bax = s.bx - s.ax;
  const bay = s.by - s.ay;
  const baz = s.bz - s.az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = s.r1 - s.r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = px - s.ax;
  const pay = py - s.ay;
  const paz = pz - s.az;
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const qx = pax * l2 - bax * y;
  const qy = pay * l2 - bay * y;
  const qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  out.t = clamp01(y * il2);
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - s.r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - s.r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - s.r1;
}

/** Distance to a triangle, with the barycentric place of the nearest point. */
function triangle(p: V3, a: V3, b: V3, c: V3, bary: [number, number, number]): number {
  const abx = b[0] - a[0],
    aby = b[1] - a[1],
    abz = b[2] - a[2];
  const acx = c[0] - a[0],
    acy = c[1] - a[1],
    acz = c[2] - a[2];
  const apx = p[0] - a[0],
    apy = p[1] - a[1],
    apz = p[2] - a[2];
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  let u = 0;
  let v = 0;
  if (d1 <= 0 && d2 <= 0) {
    u = 0;
    v = 0;
  } else {
    const bpx = p[0] - b[0],
      bpy = p[1] - b[1],
      bpz = p[2] - b[2];
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    const cpx = p[0] - c[0],
      cpy = p[1] - c[1],
      cpz = p[2] - c[2];
    const d5 = abx * cpx + aby * cpy + abz * cpz;
    const d6 = acx * cpx + acy * cpy + acz * cpz;
    const vc = d1 * d4 - d3 * d2;
    const vb = d5 * d2 - d1 * d6;
    const va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) {
      u = 1;
      v = 0;
    } else if (d6 >= 0 && d5 <= d6) {
      u = 0;
      v = 1;
    } else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      u = d1 / (d1 - d3);
      v = 0;
    } else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      u = 0;
      v = d2 / (d2 - d6);
    } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
      u = 1 - w;
      v = w;
    } else {
      const den = 1 / (va + vb + vc);
      u = vb * den;
      v = vc * den;
    }
  }
  bary[0] = 1 - u - v;
  bary[1] = u;
  bary[2] = v;
  const qx = a[0] + abx * u + acx * v - p[0];
  const qy = a[1] + aby * u + acy * v - p[1];
  const qz = a[2] + abz * u + acz * v - p[2];
  return Math.sqrt(qx * qx + qy * qy + qz * qz);
}

const boxDist = (b: Float64Array, x: number, y: number, z: number) => {
  const dx = Math.max((b[0] ?? 0) - x, 0, x - (b[3] ?? 0));
  const dy = Math.max((b[1] ?? 0) - y, 0, y - (b[4] ?? 0));
  const dz = Math.max((b[2] ?? 0) - z, 0, z - (b[5] ?? 0));
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

export class Field {
  readonly prims: Prim[] = [];
  readonly cuts: CutP[] = [];
  readonly bounds = new Float64Array([
    Infinity,
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
    -Infinity,
  ]);
  private readonly tmp = { t: 0 };
  private readonly bary: [number, number, number] = [0, 0, 0];
  private readonly pt: [number, number, number] = [0, 0, 0];

  /**
   * `minThick`: thin parts are made at least this thick (a coarse mesh keeps them closed).
   * `minSheet`: sheets smaller than this (feathers, little crests) are left out — on a coarse
   * mesh they would only tangle into holes, and from far away they can't be seen.
   */
  constructor(d: CreatureDesc, minThick = 0, minSheet = 0) {
    const bone = (n: string) => {
      const i = d.joints.findIndex((j) => j.name === n);
      if (i < 0) throw new Error(`${d.id}: no bone ${n}`);
      return i;
    };
    for (const s of d.shapes) {
      if (s.kind === 'cut') {
        this.cuts.push({
          at: s.at,
          half: s.half,
          cos: Math.cos(s.pitch),
          sin: Math.sin(s.pitch),
          blend: s.blend,
        });
        continue;
      }
      const box = new Float64Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      const grow = (v: V3, r: number) => {
        for (let k = 0; k < 3; k++) {
          box[k] = Math.min(box[k] ?? 0, (v[k] ?? 0) - r);
          box[k + 3] = Math.max(box[k + 3] ?? 0, (v[k] ?? 0) + r);
        }
      };
      if (s.kind === 'tube') {
        const [sx, sy, sz] = s.scale ?? [1, 1, 1];
        const segs: Seg[] = [];
        for (let i = 0; i + 1 < s.pts.length; i++) {
          const a = s.pts[i];
          const b = s.pts[i + 1];
          if (!a || !b) continue;
          segs.push({
            ax: a.at[0] / sx,
            ay: a.at[1] / sy,
            az: a.at[2] / sz,
            bx: b.at[0] / sx,
            by: b.at[1] / sy,
            bz: b.at[2] / sz,
            r1: Math.max(a.r, minThick),
            r2: Math.max(b.r, minThick),
            b1: bone(a.bone),
            b2: bone(b.bone),
          });
          // The box in real space: the scaled radius reaches r × scale along each axis.
          const big = Math.max(sx, sy, sz);
          grow(a.at, a.r * big);
          grow(b.at, b.r * big);
        }
        this.prims.push({
          kind: 'tube',
          segs,
          sx,
          sy,
          sz,
          smin: Math.min(sx, sy, sz),
          blend: s.blend,
          region: s.region ?? REGION.skin,
          box,
        });
      } else {
        const [a, b, c] = s.tri;
        const edge = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        if (Math.max(edge(a.at, b.at), edge(b.at, c.at), edge(c.at, a.at)) < minSheet) continue;
        grow(a.at, s.half);
        grow(b.at, s.half);
        grow(c.at, s.half);
        this.prims.push({
          kind: 'sheet',
          a: a.at,
          b: b.at,
          c: c.at,
          bones: [bone(a.bone), bone(b.bone), bone(c.bone)],
          half: Math.max(s.half, minThick),
          blend: s.blend,
          region: s.region ?? REGION.membrane,
          box,
        });
      }
      for (let k = 0; k < 6; k++) {
        const v = box[k] ?? 0;
        this.bounds[k] =
          k < 3 ? Math.min(this.bounds[k] ?? 0, v) : Math.max(this.bounds[k] ?? 0, v);
      }
    }
  }

  /** Distance of one part; fills `tmp.t` (tube: place along the nearest segment) or `bary`. */
  private primDist(q: Prim, x: number, y: number, z: number, seg: { i: number }): number {
    if (q.kind === 'tube') {
      const px = x / q.sx;
      const py = y / q.sy;
      const pz = z / q.sz;
      let best = Infinity;
      let bestT = 0;
      for (let i = 0; i < q.segs.length; i++) {
        const s = q.segs[i];
        if (!s) continue;
        const d = roundCone(px, py, pz, s, this.tmp);
        if (d < best) {
          best = d;
          bestT = this.tmp.t;
          seg.i = i;
        }
      }
      this.tmp.t = bestT;
      return best * q.smin;
    }
    this.pt[0] = x;
    this.pt[1] = y;
    this.pt[2] = z;
    return triangle(this.pt, q.a, q.b, q.c, this.bary) - q.half;
  }

  private readonly seg = { i: 0 };

  private cutDist(c: CutP, x: number, y: number, z: number): number {
    const dx = x - c.at[0];
    const dy0 = y - c.at[1];
    const dz0 = z - c.at[2];
    const dy = dy0 * c.cos - dz0 * c.sin;
    const dz = dy0 * c.sin + dz0 * c.cos;
    const qx = Math.abs(dx) - c.half[0];
    const qy = Math.abs(dy) - c.half[1];
    const qz = Math.abs(dz) - c.half[2];
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    const oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0);
  }

  /** The signed distance at a point. */
  dist(x: number, y: number, z: number): number {
    let d = 1e9;
    for (const q of this.prims) {
      // A part farther than the blend can't change the answer.
      if (boxDist(q.box, x, y, z) - q.blend > d) continue;
      d = smin(d, this.primDist(q, x, y, z, this.seg), q.blend);
    }
    for (const c of this.cuts) d = smax(d, -this.cutDist(c, x, y, z), c.blend);
    return d;
  }

  /**
   * Which bones carry the skin here: weights per bone (summing to 1) into `out` (bone → weight),
   * and the region. Parts near the closest one share the point (so blends bend smoothly);
   * inside a tube the weight slides from bone to bone along it.
   */
  bones(x: number, y: number, z: number, out: Map<number, number>): number {
    out.clear();
    const ds: number[] = [];
    let dmin = Infinity;
    for (const q of this.prims) {
      const d = this.primDist(q, x, y, z, this.seg);
      ds.push(d);
      if (d < dmin) dmin = d;
    }
    let region: number = REGION.skin;
    let best = Infinity;
    let total = 0;
    this.prims.forEach((q, i) => {
      const d = ds[i] ?? Infinity;
      const reach = Math.max(q.blend, 1e-4) * 1.2;
      const w0 = Math.max(0, 1 - (d - dmin) / reach);
      if (w0 <= 0) return;
      const w = w0 * w0;
      if (d < best) {
        best = d;
        region = q.region;
      }
      // Recompute the nearest segment of this part, for the weights along it.
      this.primDist(q, x, y, z, this.seg);
      const add = (b: number, v: number) => {
        if (v <= 0) return;
        out.set(b, (out.get(b) ?? 0) + v);
        total += v;
      };
      if (q.kind === 'tube') {
        const s = q.segs[this.seg.i];
        if (!s) return;
        const t = this.tmp.t;
        const u = t * t * (3 - 2 * t);
        add(s.b1, w * (1 - u));
        add(s.b2, w * u);
      } else {
        add(q.bones[0], w * this.bary[0]);
        add(q.bones[1], w * this.bary[1]);
        add(q.bones[2], w * this.bary[2]);
      }
    });
    if (total > 0) for (const [b, v] of out) out.set(b, v / total);
    return region;
  }

  /** How much a point is inside the mouth (on the slit's walls): 1 there, 0 under a cell away, so the lips keep the skin colour. */
  mouth(x: number, y: number, z: number, h: number): number {
    let m = 0;
    for (const c of this.cuts) {
      m = Math.max(m, 1 - Math.min(1, Math.abs(this.cutDist(c, x, y, z)) / (h * 0.7)));
    }
    return m;
  }

  /** The gradient (outward normal, not normalised) by central differences. */
  grad(x: number, y: number, z: number, e: number, out: [number, number, number]): void {
    out[0] = this.dist(x + e, y, z) - this.dist(x - e, y, z);
    out[1] = this.dist(x, y + e, z) - this.dist(x, y - e, z);
    out[2] = this.dist(x, y, z + e) - this.dist(x, y, z - e);
  }
}
