/**
 * The bigger things standing about in the themed halls (palms, trees, boulders, bushes) and
 * the smaller ones (ferns, reeds, nests): where they stand is worked out from the plan alone,
 * so the walk knows the big ones as solid (museumWalk.ts) and they never close a way between
 * the exhibits. Kept free of three.js.
 */
import { DOOR, PASSAGE, type Room, type RoomId } from '@/game/museumLayout';

import { podiumBox } from '../figures';

/** A stretch of wall on the floor plan, at its face, the room on its left. */
export interface Stretch {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export type PropKind =
  | 'palm'
  | 'fern'
  | 'tree'
  | 'boulder'
  | 'bush'
  | 'reeds'
  | 'nest'
  | 'cliff'
  | 'weed'
  | 'log'
  | 'cabinet'
  | 'books'
  | 'globe'
  | 'crates'
  | 'table'
  | 'lantern';

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  /** How far round it is solid (0: the hero walks through it). */
  r: number;
  seed: number;
}

/** The walls of a hall, round it with the hall on the left (the doorway left out). */
export function wallsOf(room: Room, inset = 0): Stretch[] {
  const fl = room.floor;
  if (fl.kind === 'disc') {
    const r = fl.r - inset;
    const gap = Math.atan(DOOR / 2 / fl.r) + 0.01;
    const a0 = Math.PI + gap;
    const a1 = Math.PI * 3 - gap;
    const n = Math.max(2, Math.ceil(((a1 - a0) * r) / 1.2));
    const out: Stretch[] = [];
    // Going round with the middle on the left: from a1 down to a0.
    for (let i = 0; i < n; i++) {
      const a = a1 - ((a1 - a0) * i) / n;
      const b = a1 - ((a1 - a0) * (i + 1)) / n;
      out.push({
        x0: fl.x + Math.sin(a) * r,
        z0: fl.z + Math.cos(a) * r,
        x1: fl.x + Math.sin(b) * r,
        z1: fl.z + Math.cos(b) * r,
      });
    }
    return out;
  }
  const minX = fl.x - fl.hx + inset;
  const maxX = fl.x + fl.hx - inset;
  const minZ = fl.z - fl.hz + inset;
  const maxZ = fl.z + fl.hz - inset;
  return [
    { x0: DOOR / 2 + 0.5, z0: minZ, x1: maxX, z1: minZ },
    { x0: maxX, z0: minZ, x1: maxX, z1: maxZ },
    { x0: maxX, z0: maxZ, x1: minX, z1: maxZ },
    { x0: minX, z0: maxZ, x1: minX, z1: minZ },
    { x0: minX, z0: minZ, x1: -DOOR / 2 - 0.5, z1: minZ },
  ];
}

/** Points along the walls, `step` apart, `inset` into the hall (with the way in, n). */
export function alongWalls(
  walls: readonly Stretch[],
  step: number,
  inset: number,
): { x: number; z: number; nx: number; nz: number }[] {
  const out: { x: number; z: number; nx: number; nz: number }[] = [];
  let carry = step / 2;
  for (const w of walls) {
    const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0);
    const dx = (w.x1 - w.x0) / len;
    const dz = (w.z1 - w.z0) / len;
    let s = carry;
    for (; s < len; s += step)
      out.push({ x: w.x0 + dx * s - dz * inset, z: w.z0 + dz * s + dx * inset, nx: -dz, nz: dx });
    carry = s - len;
  }
  return out;
}

/** How far a point is from a box turned by `a` (0 inside it). */
function fromBox(
  x: number,
  z: number,
  b: { x: number; z: number; hx: number; hz: number; a: number },
) {
  const dx = x - b.x;
  const dz = z - b.z;
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.hypot(Math.max(0, Math.abs(lx) - b.hx), Math.max(0, Math.abs(lz) - b.hz));
}

/** Room for the hero to pass between a solid prop and an exhibit. */
const CLEAR = 1.3;

/** Whether a prop of radius r standing there leaves every way open. */
export function freeSpot(room: Room, x: number, z: number, r: number): boolean {
  // Well inside the floor (spots by a corner come out too near the other wall).
  const fl = room.floor;
  const edge = Math.max(0.6, r + 0.3);
  if (fl.kind === 'disc') {
    if (Math.hypot(x - fl.x, z - fl.z) > fl.r - edge) return false;
  } else if (Math.abs(x - fl.x) > fl.hx - edge || Math.abs(z - fl.z) > fl.hz - edge) return false;
  // Not in front of the way in.
  if (Math.abs(x) < DOOR / 2 + r + 1 && z < PASSAGE + 4 + r) return false;
  for (const p of room.pedestals)
    if (
      fromBox(x, z, { x: p.x, z: p.z, hx: p.len / 2 + 0.2, hz: p.wide / 2 + 0.2, a: p.angle }) <
        r + CLEAR ||
      // and the figure's podium beside it
      fromBox(x, z, podiumBox(p.figure, p.angle)) < r + CLEAR
    )
      return false;
  for (const c of room.showcases)
    if (fromBox(x, z, { x: c.x, z: c.z, hx: 0.9, hz: 0.6, a: c.angle }) < r + CLEAR) return false;
  return true;
}

interface Recipe {
  /** Along the walls: every `step` metres, `inset` in, the kinds in turn. */
  step: number;
  inset: number;
  kinds: { kind: PropKind; r: number }[];
}

const RECIPES: Partial<Record<RoomId, Recipe>> = {
  longnecks: {
    step: 4.5,
    inset: 1.6,
    kinds: [
      { kind: 'palm', r: 0.8 },
      { kind: 'fern', r: 0 },
    ],
  },
  horned: {
    step: 3.2,
    inset: 1.4,
    kinds: [
      { kind: 'boulder', r: 0.9 },
      { kind: 'bush', r: 0 },
      { kind: 'boulder', r: 0.6 },
    ],
  },
  duckbills: {
    step: 3.4,
    inset: 1.7,
    kinds: [
      { kind: 'tree', r: 0.8 },
      { kind: 'reeds', r: 0 },
      { kind: 'reeds', r: 0 },
    ],
  },
  small: {
    step: 2.2,
    inset: 1.1,
    kinds: [
      { kind: 'fern', r: 0 },
      { kind: 'bush', r: 0.7 },
      { kind: 'fern', r: 0 },
      { kind: 'nest', r: 0 },
    ],
  },
};

Object.assign(RECIPES, {
  sky: { step: 7, inset: 1.6, kinds: [{ kind: 'cliff', r: 1.0 }] },
  sea: { step: 2.6, inset: 0.9, kinds: [{ kind: 'weed', r: 0 }] },
  neighbours: {
    step: 3,
    inset: 1.5,
    kinds: [
      { kind: 'reeds', r: 0 },
      { kind: 'log', r: 1.2 },
      { kind: 'bush', r: 0 },
    ],
  },
  fossils: {
    step: 3.4,
    inset: 0.8,
    kinds: [
      { kind: 'cabinet', r: 0.9 },
      { kind: 'books', r: 0.9 },
      { kind: 'cabinet', r: 0.9 },
      { kind: 'globe', r: 0.55 },
    ],
  },
  expedition: {
    step: 3.6,
    inset: 1.3,
    kinds: [
      { kind: 'crates', r: 0.9 },
      { kind: 'lantern', r: 0.3 },
      { kind: 'table', r: 1.0 },
      { kind: 'lantern', r: 0.3 },
    ],
  },
} satisfies Partial<Record<RoomId, Recipe>>);

const known = new Map<RoomId, Prop[]>();

/** The props of a hall (the same every time). */
export function propsOf(room: Room): Prop[] {
  const had = known.get(room.id);
  if (had) return had;
  const recipe = RECIPES[room.id];
  const out: Prop[] = [];
  if (recipe) {
    const spots = alongWalls(wallsOf(room), recipe.step, recipe.inset);
    spots.forEach((s, i) => {
      const k = recipe.kinds[i % recipe.kinds.length];
      if (!k) return;
      // A solid one needs its way clear; a soft one only must not stand in an exhibit.
      if (!freeSpot(room, s.x, s.z, k.r > 0 ? k.r : 0.3 - CLEAR)) return;
      out.push({ kind: k.kind, x: s.x, z: s.z, r: k.r, seed: i * 13 + 5 });
    });
  }
  known.set(room.id, out);
  return out;
}

/** The solid props of every hall, as discs for the walk. */
export function propSolids(rooms: readonly Room[]) {
  const out: Partial<
    Record<RoomId, { boxes: never[]; discs: { x: number; z: number; r: number }[] }>
  > = {};
  for (const r of rooms) {
    const discs = propsOf(r)
      .filter((p) => p.r > 0)
      .map((p) => ({ x: p.x, z: p.z, r: p.r }));
    if (discs.length) out[r.id] = { boxes: [], discs };
  }
  return out;
}
