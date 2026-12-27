/**
 * The museum's stone, wood and bronze, built from the plan (museumLayout.ts) into a few big
 * geometries, one per material: walls with pilasters, a skirting and a cornice; doorways
 * with arches, a keystone and a picture in relief over the dinosaur halls; fluted columns
 * with capitals along the gallery and its barrel vault with ribs and round windows;
 * coffered ceilings; balconies with balusters; pedestals with plaques and velvet ropes on
 * posts; benches, plants in pots and the showcases.
 */
import {
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Curve,
  Vector3,
  ConeGeometry,
} from 'three';

import { findKind } from '@/game/finds';
import { HALL_PICTURE, type HallId } from '@/game/museum';
import type { Hall, MuseumPlan, Pedestal } from '@/game/museumLayout';
import { SPECIES } from '@/game/species';
import type { Rect } from '@/game/world3d/geometry';

import { dinoGeometry } from './dinoShapes';
import { mergeParts, type Part } from './mergeParts';

/** Doorways: width, where the arch starts and the height of its top. */
export const DOOR = 7;
export const ARCH_SPRING = 3.6;
export const ARCH_TOP = ARCH_SPRING + DOOR / 2;
/** The gallery: its walls, the balcony along them, the vault on top. */
export const GALLERY_WALL = 12.5;
export const BALCONY_Y = 9.8;
const VAULT_R = 8;

const STONE = '#cfc3ad';
const STONE_DARK = '#a99a80';
const STONE_WARM = '#d8c8a8';
const PEDESTAL = '#bdb19c';
const RUBBLE = '#9d917c';

/** The ceiling height over a point of the plan (the gallery has its own). */
function heightAt(plan: MuseumPlan, x: number, z: number): number {
  const g = plan.gallery;
  if (x >= g.minX && x <= g.maxX && z >= g.minZ && z <= g.maxZ) return GALLERY_WALL;
  for (const h of plan.halls)
    if (x >= h.rect.minX && x <= h.rect.maxX && z >= h.rect.minZ && z <= h.rect.maxZ)
      return h.height;
  return 0;
}

/** How high a wall stands: as high as the tallest room on either side of it. */
function wallHeight(plan: MuseumPlan, w: Rect): number {
  const cx = (w.minX + w.maxX) / 2;
  const cz = (w.minZ + w.maxZ) / 2;
  let best = 0;
  for (const [dx, dz] of [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
  ] as const)
    best = Math.max(best, heightAt(plan, cx + dx, cz + dz));
  return best || GALLERY_WALL;
}

const cache = new Map<string, BufferGeometry>();
const once = (key: string, make: () => BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
};

/** A column's shaft: 20 flutes (shallow grooves) and a slight swelling (entasis). */
function flutedShaft(r: number, h: number): BufferGeometry {
  return once(`shaft${r}/${h}`, () => {
    const g = new CylinderGeometry(r, r, h, 80, 12, true);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const t = y / h + 0.5;
      const swell = 1 + 0.035 * Math.sin(t * Math.PI) - 0.05 * t;
      const flute = 1 - 0.055 * Math.max(0, Math.cos(a * 20)) ** 0.6;
      pos.setXYZ(i, x * swell * flute, y, z * swell * flute);
    }
    g.computeVertexNormals();
    return g;
  });
}

const torus = (r: number, tube: number) =>
  once(`torus${r}/${tube}`, () => new TorusGeometry(r, tube, 10, 48).rotateX(Math.PI / 2));
const cylinder = (top: number, bottom: number, h: number, seg = 40) =>
  once(`cyl${top}/${bottom}/${h}/${seg}`, () => new CylinderGeometry(top, bottom, h, seg));

/** A column standing on the floor at (x, z): plinth, rings, fluted shaft, capital. */
function column(parts: Part[], x: number, z: number, h: number, r = 0.55) {
  const plinth = r * 2.7;
  parts.push(
    { size: [plinth, 0.35, plinth], position: [x, 0.175, z], color: STONE_DARK },
    { geometry: torus(r * 1.12, 0.14), position: [x, 0.47, z], color: STONE },
    { geometry: torus(r * 1.02, 0.09), position: [x, 0.68, z], color: STONE },
    { geometry: flutedShaft(r, h - 1.6), position: [x, 0.7 + (h - 1.6) / 2, z], color: STONE },
    { geometry: torus(r * 0.98, 0.06), position: [x, h - 0.86, z], color: STONE },
    { geometry: torus(r * 0.98, 0.06), position: [x, h - 0.76, z], color: STONE },
    // The capital: the round cushion (echinus) and the square slab on top (abacus).
    { geometry: cylinder(r * 1.38, r * 0.98, 0.4), position: [x, h - 0.5, z], color: STONE_WARM },
    { size: [r * 3, 0.3, r * 3], position: [x, h - 0.15, z], color: STONE_WARM },
  );
}

/** A flat pilaster against a wall: base, shaft and capital, sticking out `out` metres. */
function pilaster(parts: Part[], x: number, z: number, h: number, alongX: boolean) {
  const [w, d] = alongX ? [0.9, 1.9] : [1.9, 0.9];
  const [cw, cd] = alongX ? [1.1, 2.3] : [2.3, 1.1];
  parts.push(
    { size: [w + 0.15, 0.5, d + 0.15], position: [x, 0.25, z], color: STONE_DARK },
    { size: [w, h - 1.1, d], position: [x, 0.5 + (h - 1.1) / 2, z], color: STONE },
    { size: [cw, 0.25, cd], position: [x, h - 0.48, z], color: STONE_WARM },
    { size: [cw + 0.1, 0.35, cd + 0.1], position: [x, h - 0.18, z], color: STONE_WARM },
  );
}

/** The stone around a doorway's arch: from the spring line up to the lintel, a half-round hole. */
function archFill(width: number, top: number, depth: number): BufferGeometry {
  return once(`arch${width}/${top}/${depth}`, () => {
    const r = width / 2;
    const s = new Shape();
    s.moveTo(-r, 0);
    s.lineTo(-r, top);
    s.lineTo(r, top);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 32 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** The moulded ring round an arch (archivolt). */
function archRing(r: number, band: number, depth: number): BufferGeometry {
  return once(`ring${r}/${band}/${depth}`, () => {
    const s = new Shape();
    s.absarc(0, 0, r + band, 0, Math.PI, false);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    const g = new ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 40,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/**
 * A doorway in a wall running along z (the gallery's sides) or x (the entrance): the arch
 * fill, the ring, a keystone, the jambs.
 */
function doorway(
  parts: Part[],
  x: number,
  z: number,
  wallThick: number,
  wallH: number,
  alongZ: boolean,
) {
  const turn: [number, number, number] = alongZ ? [0, Math.PI / 2, 0] : [0, 0, 0];
  parts.push(
    {
      geometry: archFill(DOOR, wallH - ARCH_SPRING, wallThick),
      position: [x, ARCH_SPRING, z],
      rotation: turn,
      color: STONE,
    },
    {
      geometry: archRing(DOOR / 2, 0.45, wallThick + 0.5),
      position: [x, ARCH_SPRING, z],
      rotation: turn,
      color: STONE_WARM,
    },
    {
      size: alongZ ? [wallThick + 0.7, 1.1, 0.8] : [0.8, 1.1, wallThick + 0.7],
      position: [x, ARCH_TOP + 0.2, z],
      color: STONE_WARM,
    },
  );
  for (const s of [-1, 1]) {
    const jx = alongZ ? x : x + s * (DOOR / 2 + 0.3);
    const jz = alongZ ? z + s * (DOOR / 2 + 0.3) : z;
    parts.push(
      {
        size: alongZ ? [wallThick + 0.5, ARCH_SPRING, 0.6] : [0.6, ARCH_SPRING, wallThick + 0.5],
        position: [jx, ARCH_SPRING / 2, jz],
        color: STONE_WARM,
      },
      {
        size: alongZ ? [wallThick + 0.7, 0.3, 0.8] : [0.8, 0.3, wallThick + 0.7],
        position: [jx, ARCH_SPRING, jz],
        color: STONE_WARM,
      },
    );
  }
}

/** The walls of the plan, with their skirting, cornice and pilasters, and the doorways. */
function walls(plan: MuseumPlan, parts: Part[]) {
  for (const w of plan.walls) {
    const h = wallHeight(plan, w);
    const sx = w.maxX - w.minX;
    const sz = w.maxZ - w.minZ;
    const cx = (w.minX + w.maxX) / 2;
    const cz = (w.minZ + w.maxZ) / 2;
    parts.push(
      { size: [sx, h, sz], position: [cx, h / 2, cz], color: STONE },
      // Skirting low down and a cornice under the ceiling, on both faces.
      { size: [sx + 0.3, 0.45, sz + 0.3], position: [cx, 0.225, cz], color: STONE_DARK },
      { size: [sx + 0.5, 0.35, sz + 0.5], position: [cx, h - 0.55, cz], color: STONE_WARM },
      { size: [sx + 0.8, 0.3, sz + 0.8], position: [cx, h - 0.2, cz], color: STONE_WARM },
      { size: [sx + 0.36, 0.18, sz + 0.36], position: [cx, h * 0.42, cz], color: STONE_WARM },
    );
    const alongX = sx > sz;
    const length = Math.max(sx, sz);
    const n = Math.floor(length / 7);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const px = alongX ? w.minX + sx * t : cx;
      const pz = alongX ? cz : w.minZ + sz * t;
      pilaster(parts, px, pz, h, !alongX);
    }
  }
  // The doorways: from the gallery into every hall, from the entrance into the gallery and
  // out into the valley.
  for (const hall of plan.halls) {
    if (hall.side === 0) continue;
    const h = Math.max(GALLERY_WALL, hall.height);
    doorway(parts, hall.door.x, hall.door.z, 1.2, h, true);
  }
  const e = plan.halls[0];
  if (e) {
    doorway(parts, 0, 0.6, 1.2, GALLERY_WALL, false);
    doorway(parts, 0, e.rect.minZ - 0.6, 1.2, e.height, false);
  }
}

/** The gallery: two rows of columns, the balconies above, the vault with ribs and round windows. */
function gallery(plan: MuseumPlan, stone: Part[], ceiling: Part[], bronze: Part[]) {
  const g = plan.gallery;
  const doors = plan.halls.filter((h) => h.side !== 0).map((h) => h.door.z);
  const step = 8;
  for (let z = 6; z < g.maxZ - 3; z += step) {
    for (const s of [-1, 1]) {
      // A column does not stand in front of a doorway.
      const x = s * (g.maxX - 2.2);
      if (doors.some((d) => Math.abs(d - z) < DOOR / 2 + 1.2)) continue;
      column(stone, x, z, BALCONY_Y - 0.4);
    }
  }
  // The balconies along both walls: a slab on brackets, balusters and a rail.
  for (const s of [-1, 1]) {
    const inner = s * (g.maxX - 2.2);
    const wallX = s * g.maxX;
    const cx = (inner + wallX) / 2;
    const w = Math.abs(wallX - inner) + 0.6;
    stone.push({
      size: [w, 0.4, g.maxZ - 1],
      position: [cx, BALCONY_Y, g.maxZ / 2],
      color: STONE_WARM,
    });
    stone.push({
      size: [0.3, 0.12, g.maxZ - 1],
      position: [inner - s * 0.15, BALCONY_Y + 1.05, g.maxZ / 2],
      color: STONE_WARM,
    });
    for (let z = 1; z < g.maxZ - 1; z += 0.45) {
      stone.push({
        geometry: cylinder(0.06, 0.085, 0.82, 8),
        position: [inner - s * 0.15, BALCONY_Y + 0.6, z],
        color: STONE,
      });
    }
    for (let z = 2; z < g.maxZ - 1; z += 4) {
      stone.push({
        size: [1.2, 0.8, 0.5],
        position: [wallX - s * 0.6, BALCONY_Y - 0.5, z],
        color: STONE_DARK,
      });
    }
  }
  // The barrel vault over the gallery, with a rib over every pair of columns and round
  // windows at the top.
  const vault = once(`vault${g.maxZ}`, () => {
    const c = new CylinderGeometry(VAULT_R, VAULT_R, g.maxZ, 48, 1, true, -Math.PI / 2, Math.PI);
    c.rotateX(Math.PI / 2);
    // Inside faces in: flip the triangles.
    const idx = c.getIndex();
    if (idx) {
      const a = idx.array as Uint16Array | Uint32Array;
      for (let i = 0; i < a.length; i += 3) {
        const t = a[i] ?? 0;
        a[i] = a[i + 1] ?? 0;
        a[i + 1] = t;
      }
    }
    c.computeVertexNormals();
    c.scale(-1, 1, 1);
    c.computeVertexNormals();
    return c;
  });
  ceiling.push({
    geometry: vault,
    position: [0, GALLERY_WALL, g.maxZ / 2],
    rotation: [0, 0, 0],
    color: STONE,
  });
  const rib = once('rib', () => new TorusGeometry(VAULT_R - 0.15, 0.35, 6, 40, Math.PI));
  for (let z = 6; z < g.maxZ; z += step)
    ceiling.push({ geometry: rib, position: [0, GALLERY_WALL, z], color: STONE_WARM });
  for (let z = 14; z < g.maxZ; z += step * 2) {
    bronze.push({
      geometry: torus(1.3, 0.12),
      position: [0, GALLERY_WALL + VAULT_R - 0.2, z],
      color: '#a7753e',
    });
  }
}

/** Flat ceilings of the halls with coffers (a grid of deep beams). */
function hallCeilings(plan: MuseumPlan, ceiling: Part[]) {
  for (const h of plan.halls) {
    const r = h.rect;
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;
    ceiling.push({
      size: [w + 2.4, 0.6, d + 2.4],
      position: [cx, h.height + 0.3, cz],
      color: STONE,
    });
    const cell = 4;
    for (let x = r.minX + cell; x < r.maxX - 0.5; x += cell)
      ceiling.push({ size: [0.5, 0.7, d], position: [x, h.height - 0.35, cz], color: STONE_WARM });
    for (let z = r.minZ + cell; z < r.maxZ - 0.5; z += cell)
      ceiling.push({ size: [w, 0.7, 0.5], position: [cx, h.height - 0.35, z], color: STONE_WARM });
  }
}

/** A pedestal: plinth, block and top slab; a plaque in front; posts and ropes round it. */
function pedestal(p: Pedestal, stone: Part[], bronze: Part[], rope: Part[]) {
  const { x, z, len, wide } = p;
  stone.push(
    { size: [len + 0.4, 0.3, wide + 0.4], position: [x, 0.15, z], color: STONE_DARK },
    { size: [len, 0.7, wide], position: [x, 0.65, z], color: PEDESTAL },
    { size: [len + 0.16, 0.14, wide + 0.16], position: [x, 1.07, z], color: STONE_WARM },
  );
  // The plaque on the walk side (towards -z), leaning back a little.
  bronze.push({
    size: [1.1, 0.55, 0.05],
    position: [x, 0.62, z - wide / 2 - 0.05],
    rotation: [-0.25, 0, 0],
    color: '#a7753e',
  });
  const ox = len / 2 + 0.9;
  const oz = wide / 2 + 0.9;
  const corners: [number, number][] = [];
  const along = Math.max(1, Math.ceil((2 * ox) / 4));
  for (let i = 0; i <= along; i++) corners.push([-ox + (2 * ox * i) / along, -oz]);
  corners.push([ox, oz]);
  for (let i = along - 1; i >= 0; i--) corners.push([-ox + (2 * ox * i) / along, oz]);
  const posts = corners;
  for (const [cx, cz] of posts) {
    bronze.push(
      {
        geometry: cylinder(0.035, 0.035, 0.95, 10),
        position: [x + cx, 0.5, z + cz],
        color: '#a7753e',
      },
      {
        geometry: cylinder(0.16, 0.2, 0.06, 16),
        position: [x + cx, 0.03, z + cz],
        color: '#a7753e',
      },
      {
        geometry: once('knob', () => new SphereGeometry(0.06, 10, 8)),
        position: [x + cx, 1.0, z + cz],
        color: '#c2924e',
      },
    );
  }
  // Velvet ropes sagging between the posts, all the way round.
  const ring = [...posts, posts[0] ?? [-ox, -oz]];
  for (let i = 0; i + 1 < ring.length; i++) {
    const [ax, az] = ring[i] ?? [0, 0];
    const [bx, bz] = ring[i + 1] ?? [0, 0];
    if (Math.hypot(bx - ax, bz - az) < 0.01) continue;
    const curve = new SagCurve(
      new Vector3(x + ax, 0.92, z + az),
      new Vector3(x + bx, 0.92, z + bz),
      0.14,
    );
    rope.push({
      geometry: new TubeGeometry(curve, 10, 0.028, 5, false),
      position: [0, 0, 0],
      color: '#7a1f24',
    });
  }
}

/** A rope hanging between two posts. */
class SagCurve extends Curve<Vector3> {
  constructor(
    private readonly a: Vector3,
    private readonly b: Vector3,
    private readonly sag: number,
  ) {
    super();
  }
  override getPoint(t: number, target = new Vector3()) {
    return target.lerpVectors(this.a, this.b, t).setY(this.a.y - this.sag * Math.sin(Math.PI * t));
  }
}

/** A plant in a big clay pot: broad leaves fanning out. */
function plant(decor: Part[], x: number, z: number, k: number) {
  decor.push(
    { geometry: cylinder(0.55, 0.38, 0.9, 20), position: [x, 0.45, z], color: '#a85a35' },
    { geometry: torus(0.56, 0.06), position: [x, 0.88, z], color: '#8f4a2b' },
    { geometry: cylinder(0.5, 0.5, 0.05, 20), position: [x, 0.86, z], color: '#3b2b1d' },
  );
  const leaf = once('leaf', () => new ConeGeometry(0.16, 1.6, 4).scale(1, 1, 0.25));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + k;
    const tilt = 0.45 + (i % 3) * 0.18;
    decor.push({
      geometry: leaf,
      position: [x + Math.sin(a) * 0.35, 1.55 - (i % 3) * 0.12, z + Math.cos(a) * 0.35],
      rotation: [tilt * Math.cos(a), a, -tilt * Math.sin(a)],
      color: i % 2 ? '#3f7a3a' : '#4f8f45',
    });
  }
}

/** A wooden bench on iron legs. */
function bench(wood: Part[], bronze: Part[], x: number, z: number, alongZ: boolean) {
  const [sx, sz] = alongZ ? [0.55, 2.4] : [2.4, 0.55];
  wood.push(
    { size: [sx, 0.08, sz], position: [x, 0.48, z], color: '#6b4426' },
    {
      size: alongZ ? [0.08, 0.4, sz] : [sx, 0.4, 0.08],
      position: [x + (alongZ ? 0.24 : 0), 0.75, z + (alongZ ? 0 : 0.24)],
      color: '#6b4426',
    },
  );
  for (const s of [-1, 1]) {
    const lx = alongZ ? x : x + s * 1.05;
    const lz = alongZ ? z + s * 1.05 : z;
    bronze.push({
      size: [alongZ ? 0.5 : 0.06, 0.46, alongZ ? 0.06 : 0.5],
      position: [lx, 0.23, lz],
      color: '#2b2b2b',
    });
  }
}

/** The finds in their showcases: a little shape of each kind. */
function showcase(c: Hall['showcases'][number], wood: Part[], glass: Part[], decor: Part[]) {
  wood.push(
    { size: [1.7, 0.95, 1.1], position: [c.x, 0.475, c.z], color: '#5a3820' },
    { size: [1.8, 0.08, 1.2], position: [c.x, 0.99, c.z], color: '#4a2c18' },
  );
  glass.push({ size: [1.6, 0.8, 1.0], position: [c.x, 1.43, c.z], color: '#ffffff' });
  const kind = findKind(c.find);
  if (kind === 'amber')
    decor.push({
      geometry: once('amber', () => new IcosahedronGeometry(0.18, 1)),
      position: [c.x, 1.2, c.z],
      color: '#e8962a',
    });
  else if (kind === 'item')
    decor.push({ size: [0.35, 0.12, 0.25], position: [c.x, 1.1, c.z], color: '#b08a3e' });
  else
    decor.push({
      geometry: torus(0.16, 0.07),
      position: [c.x, 1.1, c.z],
      rotation: [Math.PI / 2, 0, 0],
      color: '#8d8a80',
    });
  decor.push({ size: [1.2, 0.04, 0.7], position: [c.x, 1.04, c.z], color: '#2f4a3a' });
}

/** A big stone ammonite on a round plinth in the middle of the entrance hall. */
function ammonite(stone: Part[], x: number, z: number) {
  stone.push(
    { geometry: cylinder(2.2, 2.4, 0.5, 48), position: [x, 0.25, z], color: STONE_DARK },
    { geometry: cylinder(1.7, 1.9, 1.1, 48), position: [x, 1.05, z], color: PEDESTAL },
  );
  class Spiral extends Curve<Vector3> {
    override getPoint(t: number) {
      const a = t * Math.PI * 5;
      const r = 1.25 * Math.exp(-0.21 * a);
      return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
    }
  }
  const tube = once('ammonite', () => {
    const g = new TubeGeometry(new Spiral(), 160, 0.32, 14, false);
    // The coil gets thinner towards the middle.
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x0 = pos.getX(i);
      const y0 = pos.getY(i);
      const d = Math.hypot(x0, y0);
      const k = 0.35 + 0.65 * Math.min(1, d / 1.25);
      pos.setZ(i, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  });
  stone.push({ geometry: tube, position: [x, 3.0, z], rotation: [0, 0.4, 0], color: '#d9cbb0' });
}

/** The picture in relief over a hall's door: a stone panel with the animal standing out of it. */
function relief(parts: Part[], hall: Hall) {
  const species = HALL_PICTURE[hall.id];
  const y0 = ARCH_TOP + 0.4;
  const x = hall.door.x - hall.side * 0.75;
  const z = hall.door.z;
  parts.push({ size: [0.3, 2.1, 6.6], position: [x, y0 + 1.05, z], color: STONE_DARK });
  parts.push({ size: [0.4, 0.2, 7], position: [x, y0 + 2.15, z], color: STONE_WARM });
  parts.push({ size: [0.4, 0.2, 7], position: [x, y0 - 0.05, z], color: STONE_WARM });
  if (!species) return;
  const flat = once(`relief-${species}`, () => {
    const d = dinoGeometry(species, 'normal');
    const pieces = [d.body, ...d.legs.map((l) => l.geometry.clone().translate(l.x, l.y, l.z))];
    const merged = mergeParts(
      pieces.map((g) => ({
        geometry: g,
        position: [0, 0, 0] as [number, number, number],
        color: STONE_WARM,
      })),
    );
    merged.computeBoundingBox();
    const b = merged.boundingBox;
    const len = b ? b.max.z - b.min.z : 1;
    const high = b ? b.max.y - b.min.y : 1;
    const k = Math.min(5.6 / len, 1.7 / high);
    merged.translate(0, b ? -b.min.y : 0, 0);
    merged.scale(0.12, k, k);
    return merged;
  });
  parts.push({
    geometry: flat,
    position: [x - hall.side * 0.2, y0 + 0.15, z],
    rotation: [0, 0, 0],
    color: STONE_WARM,
  });
}

/** The windows high in the outer walls of the halls, and where the sun comes in. */
export interface Window {
  x: number;
  y: number;
  z: number;
  /** The way the light goes into the room (unit, along x). */
  into: -1 | 1;
}

export function windowsOf(plan: MuseumPlan): Window[] {
  const out: Window[] = [];
  for (const h of plan.halls) {
    if (h.side === 0) continue;
    const wallX = h.side < 0 ? h.rect.minX : h.rect.maxX;
    for (let z = h.rect.minZ + 5; z < h.rect.maxZ - 3; z += 8)
      out.push({ x: wallX, y: h.height - 3.2, z, into: h.side < 0 ? 1 : -1 });
  }
  return out;
}

function windows(plan: MuseumPlan, stone: Part[], glow: Part[]) {
  for (const w of windowsOf(plan)) {
    const x = w.x - w.into * 0.62;
    glow.push({ size: [0.1, 3.2, 2.4], position: [x - w.into * 0.05, w.y, w.z], color: '#ffffff' });
    stone.push(
      {
        size: [0.5, 0.25, 3.0],
        position: [w.x + w.into * 0.1, w.y - 1.72, w.z],
        color: STONE_WARM,
      },
      {
        size: [0.5, 0.35, 3.0],
        position: [w.x + w.into * 0.1, w.y + 1.75, w.z],
        color: STONE_WARM,
      },
      { size: [0.14, 3.2, 0.12], position: [x, w.y, w.z], color: '#3b3226' },
      { size: [0.14, 0.12, 2.4], position: [x, w.y + 0.4, w.z], color: '#3b3226' },
    );
  }
}

/** Lamps: bronze sconces by every doorway and along the walls. */
export function lampsOf(plan: MuseumPlan): Vector3[] {
  const out: Vector3[] = [];
  for (const h of plan.halls) {
    if (h.side === 0) continue;
    for (const s of [-1, 1]) {
      out.push(new Vector3(h.door.x - h.side * 0.75, 3.2, h.door.z + s * (DOOR / 2 + 1.4)));
      out.push(new Vector3(h.door.x + h.side * 0.75, 3.2, h.door.z + s * (DOOR / 2 + 1.4)));
    }
  }
  const e = plan.halls[0];
  if (e)
    for (const x of [-10, 10]) {
      out.push(new Vector3(x, 3.4, e.rect.minZ + 0.8));
      out.push(new Vector3(x, 3.4, -0.8));
    }
  return out;
}

function lamps(plan: MuseumPlan, bronze: Part[], glow: Part[]) {
  const bulb = once('bulb', () => new SphereGeometry(0.2, 14, 10));
  for (const l of lampsOf(plan)) {
    bronze.push(
      {
        geometry: cylinder(0.12, 0.2, 0.25, 12),
        position: [l.x, l.y - 0.32, l.z],
        color: '#a7753e',
      },
      {
        geometry: cylinder(0.26, 0.14, 0.12, 14),
        position: [l.x, l.y - 0.14, l.z],
        color: '#a7753e',
      },
    );
    glow.push({ geometry: bulb, position: [l.x, l.y + 0.05, l.z], color: '#ffffff' });
  }
}

export interface MuseumGeometry {
  stone: BufferGeometry;
  ceiling: BufferGeometry;
  bronze: BufferGeometry;
  wood: BufferGeometry;
  rope: BufferGeometry;
  decor: BufferGeometry;
  glass: BufferGeometry;
  glow: BufferGeometry;
  windows: BufferGeometry;
  floor: BufferGeometry;
}

/** Everything that never changes, as one geometry per material. */
export function museumGeometry(plan: MuseumPlan): MuseumGeometry {
  const stone: Part[] = [];
  const ceiling: Part[] = [];
  const bronze: Part[] = [];
  const wood: Part[] = [];
  const rope: Part[] = [];
  const decor: Part[] = [];
  const glass: Part[] = [];
  const glow: Part[] = [];
  const win: Part[] = [];
  walls(plan, stone);
  gallery(plan, stone, ceiling, bronze);
  hallCeilings(plan, ceiling);
  windows(plan, stone, win);
  lamps(plan, bronze, glow);
  for (const h of plan.halls) {
    for (const p of h.pedestals) pedestal(p, stone, bronze, rope);
    for (const c of h.showcases) showcase(c, wood, glass, decor);
    if (h.side !== 0) relief(stone, h);
    // Plants in the corners of every hall.
    const r = h.rect;
    plant(decor, r.minX + 2, r.maxZ - 2, r.minX);
    plant(decor, r.maxX - 2, r.maxZ - 2, r.maxZ);
  }
  // The entrance hall: the stone ammonite, columns, benches.
  const e = plan.halls[0];
  if (e) {
    ammonite(stone, 0, e.rect.minZ + 11);
    for (const x of [-11, 11]) for (const z of [-16, -6]) column(stone, x, z, e.height - 0.6, 0.65);
    bench(wood, bronze, 6, -10, true);
    bench(wood, bronze, -6, -10, true);
  }
  // Benches and plants along the gallery between the doorways.
  const g = plan.gallery;
  for (let z = 10; z < g.maxZ - 6; z += 20) {
    bench(wood, bronze, 0, z, true);
    plant(decor, -3.2, z + 10, z);
    plant(decor, 3.2, z + 10, z + 1);
  }
  const floorParts: Part[] = plan.halls.map((h) => ({
    size: [h.rect.maxX - h.rect.minX + 2.4, 0.2, h.rect.maxZ - h.rect.minZ + 2.4],
    position: [(h.rect.minX + h.rect.maxX) / 2, -0.1, (h.rect.minZ + h.rect.maxZ) / 2],
    color: '#ffffff',
  }));
  floorParts.push({
    size: [g.maxX - g.minX + 2.4, 0.2, g.maxZ - g.minZ + 2.4],
    position: [0, -0.1, (g.minZ + g.maxZ) / 2],
    color: '#ffffff',
  });
  return {
    stone: mergeParts(stone),
    ceiling: mergeParts(ceiling),
    bronze: mergeParts(bronze),
    wood: mergeParts(wood),
    rope: mergeParts(rope),
    decor: mergeParts(decor),
    glass: mergeParts(glass),
    glow: mergeParts(glow),
    windows: mergeParts(win),
    floor: mergeParts(floorParts),
  };
}

/** The fallen stones closing the halls not repaired yet, with planks across and a sign. */
export function rubbleGeometry(plan: MuseumPlan, closed: readonly HallId[]): BufferGeometry {
  const parts: Part[] = [];
  for (const id of closed) {
    const r = plan.rubble[id];
    const hall = plan.halls.find((h) => h.id === id);
    if (!r || !hall) continue;
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;
    let k = id.length * 7;
    const rnd = () => {
      k = (k * 16807 + 11) % 2147483647;
      return (k % 1000) / 1000;
    };
    for (let i = 0; i < 38; i++) {
      const s = 0.6 + rnd() * 1.1;
      const y = Math.min(4.6, rnd() * 3.2 + (i > 25 ? 1.5 : 0));
      parts.push({
        block: i,
        size: [s * 1.3, s * 0.8, s],
        position: [
          cx + (rnd() - 0.5) * 2.6,
          y * (1 - Math.abs(rnd() - 0.5)) + s * 0.3,
          cz + (rnd() - 0.5) * (DOOR - 0.8),
        ],
        rotation: [rnd() * 0.6, rnd() * 3, rnd() * 0.6],
        color: i % 3 ? RUBBLE : STONE_DARK,
      });
    }
    // Planks nailed across, and a sign post in front (the sign is read on the screen).
    const fx = cx - hall.side * 1.6;
    parts.push(
      {
        size: [0.12, 0.3, DOOR],
        position: [fx, 1.2, cz],
        rotation: [0.25, 0, 0],
        color: '#7a5532',
      },
      {
        size: [0.12, 0.3, DOOR],
        position: [fx, 1.9, cz],
        rotation: [-0.2, 0, 0],
        color: '#7a5532',
      },
      {
        size: [0.15, 1.5, 0.15],
        position: [fx - hall.side * 0.8, 0.75, cz - 1.5],
        color: '#6b4426',
      },
      { size: [0.08, 0.7, 1.2], position: [fx - hall.side * 0.8, 1.6, cz - 1.5], color: '#c8a46a' },
    );
  }
  return mergeParts(parts);
}

/** The table with the old shovel and brush in the entrance hall. */
export function toolsGeometry(): BufferGeometry {
  return mergeParts([
    { size: [2.2, 0.1, 1.1], position: [0, 0.9, 0], color: '#6b4426' },
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz): Part => ({
        size: [0.1, 0.85, 0.1],
        position: [sx * 0.95, 0.43, sz * 0.45],
        color: '#5a3820',
      })),
    ),
    // The shovel lying on the table, and the brush next to it.
    { size: [1.3, 0.06, 0.06], position: [-0.25, 0.98, 0.1], color: '#a3743f' },
    { size: [0.36, 0.04, 0.3], position: [0.55, 0.98, 0.1], color: '#9aa0a6' },
    { size: [0.4, 0.06, 0.06], position: [0.1, 0.98, -0.3], color: '#c8503f' },
    { size: [0.14, 0.08, 0.12], position: [0.35, 0.98, -0.3], color: '#e8d9a8' },
  ]);
}

/**
 * The pale projections of the skeletons on the pedestals of a hall, in one geometry (the
 * skeleton branch draws the bones; until then the projection is the animal's outline).
 */
export function projectionGeometry(
  hall: Hall,
  done: (species: Hall['pedestals'][number]['species']) => boolean,
): BufferGeometry {
  const parts: Part[] = [];
  for (const p of hall.pedestals) {
    if (done(p.species)) continue;
    const d = dinoGeometry(p.species, 'normal');
    const k = SPECIES[p.species].size;
    const pieces = [
      d.body,
      ...d.legs.map((l) => l.geometry.clone().translate(l.x, l.y, l.z)),
      ...d.wings.map((w) => w.geometry.clone().translate(w.x, w.y, w.z)),
    ];
    for (const g of pieces) {
      const scaled = g.clone().scale(k, k, k);
      parts.push({
        geometry: scaled,
        position: [p.x, 1.14, p.z],
        // The models look along +z: turned to look along the pedestal (±x).
        rotation: [0, p.angle + Math.PI / 2, 0],
        color: '#ffffff',
      });
    }
  }
  return mergeParts(parts);
}

/** A flat geometry of the floor's outline (for the floor material). */
export function quad(w: number, d: number): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      [-w / 2, 0, -d / 2, w / 2, 0, -d / 2, w / 2, 0, d / 2, -w / 2, 0, d / 2],
      3,
    ),
  );
  g.setIndex([0, 2, 1, 0, 3, 2]);
  g.computeVertexNormals();
  return g;
}

/**
 * The museum as the valley sees it: a stone podium with steps, a portico of eight columns
 * (one broken, its drums lying on the steps), a pediment with a crack, the walls behind with
 * half the roof fallen in, a dark doorway and moss. Built facing +z; the caller turns it.
 */
export function facadeGeometry(w: number, d: number): BufferGeometry {
  return once(`facade${w}/${d}`, () => {
    const parts: Part[] = [];
    const front = d / 2;
    const wallZ = front - 4;
    const h = 11;
    // The podium (the whole footprint) and three steps in front of it.
    parts.push({ size: [w, 0.8, d], position: [0, 0.4, 0], color: STONE_DARK });
    for (let i = 0; i < 3; i++)
      parts.push({
        size: [w * 0.7, 0.26, 0.75],
        position: [0, 0.13 + (2 - i) * 0.26 - 0.05, front + 0.37 + i * 0.7],
        color: i % 2 ? STONE : STONE_WARM,
      });
    // Walls: front (with the doorway), sides and back; the tops broken off here and there.
    const door = 5;
    const side = (w - 2 - door) / 2;
    for (const s of [-1, 1])
      parts.push({
        size: [side, h, 1],
        position: [s * (door / 2 + side / 2), 0.8 + h / 2, wallZ],
        color: STONE,
      });
    parts.push({
      size: [door, h - 7, 1],
      position: [0, 0.8 + 7 + (h - 7) / 2, wallZ],
      color: STONE,
    });
    parts.push({
      size: [door - 0.2, 7, 0.4],
      position: [0, 0.8 + 3.5, wallZ - 0.6],
      color: '#1b1612',
    });
    parts.push({
      geometry: archRing(door / 2, 0.45, 1.4),
      position: [0, 0.8 + 4.5, wallZ],
      color: STONE_WARM,
    });
    for (const s of [-1, 1]) {
      parts.push({
        size: [1, h - (s > 0 ? 2.2 : 0), d - 6],
        position: [s * (w / 2 - 1.5), 0.8 + (h - (s > 0 ? 2.2 : 0)) / 2, -2],
        color: STONE,
      });
      for (let i = 0; i < 4; i++)
        parts.push({
          size: [0.6, 0.9, 0.6],
          position: [s * (w / 2 - 1.5), 0.8 + h + 0.45, -d / 2 + 4 + i * 4],
          color: STONE_WARM,
        });
    }
    parts.push({
      size: [w - 2, h - 1.5, 1],
      position: [0, 0.8 + (h - 1.5) / 2, -d / 2 + 1],
      color: STONE,
    });
    // The portico: eight columns, the third one broken.
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 2.5 + ((w - 5) * i) / (n - 1);
      if (i === 2) {
        parts.push(
          { size: [1.5, 0.35, 1.5], position: [x, 0.98, front - 1.6], color: STONE_DARK },
          { geometry: flutedShaft(0.6, 3.2), position: [x, 2.75, front - 1.6], color: STONE },
          {
            geometry: flutedShaft(0.6, 2.2),
            position: [x + 1.6, 0.55 + 0.6, front + 1.2],
            rotation: [0, 0.4, Math.PI / 2],
            color: STONE,
          },
          {
            geometry: flutedShaft(0.6, 1.6),
            position: [x - 1.3, 0.8 + 0.6, front - 0.4],
            rotation: [Math.PI / 2, 0.8, 0],
            color: STONE,
          },
        );
        continue;
      }
      column(parts, x, front - 1.6, h - 0.6, 0.6);
      // Columns stand on the podium: lift what `column` put at the floor.
      for (let k = parts.length - 8; k < parts.length; k++) {
        const p = parts[k];
        if (p) p.position = [p.position[0], p.position[1] + 0.8, p.position[2]];
      }
    }
    // Entablature over the columns: architrave, frieze, cornice.
    const top = 0.8 + h - 0.6;
    parts.push(
      { size: [w - 1, 0.8, 1.8], position: [0, top + 0.4, front - 1.6], color: STONE_WARM },
      { size: [w - 1, 0.7, 1.6], position: [0, top + 1.15, front - 1.6], color: STONE },
      { size: [w - 0.4, 0.35, 2.3], position: [0, top + 1.68, front - 1.6], color: STONE_WARM },
    );
    for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 1.6)
      parts.push({
        size: [0.5, 0.6, 0.15],
        position: [x, top + 1.15, front - 0.75],
        color: STONE_DARK,
      });
    // The pediment: a low triangle, cracked through on one side (two pieces, one sunk).
    const tri = (half: number, high: number) => {
      const s = new Shape();
      s.moveTo(-half, 0);
      s.lineTo(half, 0);
      s.lineTo(0, high);
      s.lineTo(-half, 0);
      return new ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false });
    };
    const ped = once(`ped${w}`, () => tri(w / 2 - 0.4, 3.4));
    parts.push({ geometry: ped, position: [0, top + 1.85, front - 2.2], color: STONE });
    parts.push({
      size: [w * 0.25, 0.4, 1.4],
      position: [w * 0.3, top + 2.7, front - 1.4],
      rotation: [0, 0, -0.5],
      color: STONE_WARM,
    });
    // What is left of the roof: slabs on the left, fallen ones leaning in on the right.
    for (let i = 0; i < 5; i++) {
      const z = front - 5 - i * 3.4;
      parts.push({
        size: [w / 2 - 1, 0.5, 3.3],
        position: [-w / 4, 0.8 + h + 0.2, z],
        rotation: [0, 0, 0.08],
        color: STONE_DARK,
      });
      if (i % 2 === 0)
        parts.push({
          size: [w / 2 - 2, 0.5, 3.2],
          position: [w / 4, 0.8 + h - 2.6 - i * 0.4, z],
          rotation: [0.2, 0.1, -0.5],
          color: STONE_DARK,
        });
    }
    // Fallen blocks round the walls, and moss.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39;
      const r = 0.5 + (i % 4) * 0.25;
      parts.push({
        block: i,
        size: [r * 1.4, r, r * 1.1],
        position: [Math.cos(a) * (w / 2 + 1.5), r * 0.4, Math.sin(a) * (d / 2 - 2)],
        rotation: [0.2 * i, a, 0.1 * i],
        color: i % 3 ? RUBBLE : STONE_DARK,
      });
    }
    for (let i = 0; i < 10; i++)
      parts.push({
        size: [1.2 + (i % 3), 0.9 + (i % 2), 0.08],
        position: [-w / 2 + 3 + i * (w / 10), 1.4 + (i % 3) * 1.6, wallZ + 0.55],
        color: i % 2 ? '#5f7a3a' : '#4d6a30',
      });
    return mergeParts(parts);
  });
}
