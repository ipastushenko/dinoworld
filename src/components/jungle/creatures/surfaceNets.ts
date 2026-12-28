/**
 * Surface Nets: one vertex per grid cell the surface passes through (at the average of the
 * edge crossings, then pulled onto the surface), one quad per grid edge the surface crosses.
 * The result is a closed, smooth mesh with no seams; quads are split along the shorter diagonal.
 */

export interface Net {
  positions: Float32Array;
  index: Uint32Array;
}

const CORNERS = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 1],
] as const;

/** The three face orientations of the grid, as two steps (a, b). */
const FACES = [
  [1, 0, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, 1],
  [0, 1, 0, 0, 0, 1],
] as const;

/** The 12 cube edges as corner pairs (corners differ in one bit). */
const EDGES: [number, number][] = [];
for (let a = 0; a < 8; a++) {
  for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);
}

export function surfaceNets(
  dist: (x: number, y: number, z: number) => number,
  min: readonly number[],
  max: readonly number[],
  h: number,
  project?: (p: [number, number, number]) => void,
): Net {
  const pad = 2;
  const ox = (min[0] ?? 0) - pad * h;
  const oy = (min[1] ?? 0) - pad * h;
  const oz = (min[2] ?? 0) - pad * h;
  const nx = Math.ceil(((max[0] ?? 0) - (min[0] ?? 0)) / h) + 2 * pad + 1;
  const ny = Math.ceil(((max[1] ?? 0) - (min[1] ?? 0)) / h) + 2 * pad + 1;
  const nz = Math.ceil(((max[2] ?? 0) - (min[2] ?? 0)) / h) + 2 * pad + 1;

  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        values[i + nx * (j + ny * k)] = dist(ox + i * h, oy + j * h, oz + k * h);
      }
    }
  }
  const at = (i: number, j: number, k: number) => values[i + nx * (j + ny * k)] ?? 1;

  // A grid face with signs in a chess pattern (+ - + -) would join four quads on one edge.
  // Settle each such face by flipping the corner nearest to zero (a change far below a cell).
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let pass = 0; pass < 6; pass++) {
    let changed = 0;
    for (let k = 0; k < nz; k++) {
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          for (const [ax, ay, az, bx, by, bz] of FACES) {
            if (i + ax + bx >= nx || j + ay + by >= ny || k + az + bz >= nz) continue;
            const c = [
              id(i, j, k),
              id(i + ax, j + ay, k + az),
              id(i + ax + bx, j + ay + by, k + az + bz),
              id(i + bx, j + by, k + bz),
            ] as const;
            const s0 = (values[c[0]] ?? 0) < 0;
            const s1 = (values[c[1]] ?? 0) < 0;
            const s2 = (values[c[2]] ?? 0) < 0;
            const s3 = (values[c[3]] ?? 0) < 0;
            if (s0 !== s2 || s1 !== s3 || s0 === s1) continue;
            let m = c[0];
            for (const q of c) if (Math.abs(values[q] ?? 0) < Math.abs(values[m] ?? 0)) m = q;
            values[m] = (values[m] ?? 0) < 0 ? 1e-7 : -1e-7;
            changed++;
          }
        }
      }
    }
    if (!changed) break;
  }

  const cx = nx - 1;
  const cy = ny - 1;
  const cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const pos: number[] = [];
  const v = new Float64Array(8);
  const p: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const o = CORNERS[c] ?? [0, 0, 0];
          const val = at(i + o[0], j + o[1], k + o[2]);
          v[c] = val;
          if (val < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        for (const [a, b] of EDGES) {
          const va = v[a] ?? 0;
          const vb = v[b] ?? 0;
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          const ca = CORNERS[a] ?? [0, 0, 0];
          const cb = CORNERS[b] ?? [0, 0, 0];
          sx += ca[0] + (cb[0] - ca[0]) * t;
          sy += ca[1] + (cb[1] - ca[1]) * t;
          sz += ca[2] + (cb[2] - ca[2]) * t;
          n++;
        }
        p[0] = ox + (i + sx / n) * h;
        p[1] = oy + (j + sy / n) * h;
        p[2] = oz + (k + sz / n) * h;
        project?.(p);
        cellVert[i + cx * (j + cy * k)] = pos.length / 3;
        pos.push(p[0], p[1], p[2]);
      }
    }
  }

  // Quads first (outward by the grid's own winding), triangles after, so a diagonal never
  // repeats an edge that already exists.
  const quads: number[] = [];
  const cell = (i: number, j: number, k: number) => {
    if (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz) return -1;
    return cellVert[i + cx * (j + cy * k)] ?? -1;
  };
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) quads.push(a, d, c, b);
    else quads.push(a, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const in0 = at(i, j, k) < 0;
        // The four cells round an edge go counter-clockwise about +x, -y and +z; the face
        // must point where the field grows (+axis when this end is inside).
        if (in0 !== at(i + 1, j, k) < 0) {
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !in0);
        }
        if (in0 !== at(i, j + 1, k) < 0) {
          quad(cell(i - 1, j, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i - 1, j, k), in0);
        }
        if (in0 !== at(i, j, k + 1) < 0) {
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !in0);
        }
      }
    }
  }
  const key = (a: number, b: number) => (a < b ? a * 4294967296 + b : b * 4294967296 + a);
  const edges = new Set<number>();
  for (let q = 0; q < quads.length; q += 4) {
    for (let e = 0; e < 4; e++) edges.add(key(quads[q + e] ?? 0, quads[q + ((e + 1) % 4)] ?? 0));
  }
  const P = (vi: number, c: number) => pos[vi * 3 + c] ?? 0;
  const d2 = (a: number, b: number) =>
    (P(a, 0) - P(b, 0)) ** 2 + (P(a, 1) - P(b, 1)) ** 2 + (P(a, 2) - P(b, 2)) ** 2;
  const index: number[] = [];
  for (let q = 0; q < quads.length; q += 4) {
    const a = quads[q] ?? 0;
    const b = quads[q + 1] ?? 0;
    const c = quads[q + 2] ?? 0;
    const d = quads[q + 3] ?? 0;
    const acTaken = edges.has(key(a, c));
    const bdTaken = edges.has(key(b, d));
    const useAC = acTaken !== bdTaken ? !acTaken : d2(a, c) <= d2(b, d);
    if (useAC) {
      index.push(a, b, c, a, c, d);
      edges.add(key(a, c));
    } else {
      index.push(a, b, d, b, c, d);
      edges.add(key(b, d));
    }
  }
  return { positions: new Float32Array(pos), index: new Uint32Array(index) };
}
