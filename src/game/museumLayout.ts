/**
 * The plan of the museum: a round hall (the rotunda) with eleven arches round it, the way out
 * to the valley and the doors of the ten halls. Every hall is a space of its own, with its own
 * frame: its doorway stands at (0, 0) and the hall goes on along +z, first a short passage,
 * then the hall itself. The halls are joined to the rotunda only through their doorways
 * (portals), so each can be as big and as strangely shaped as its animals need without
 * crowding its neighbours.
 *
 * In each hall the pedestals stand in a composition of their own, not in rows: rings round a
 * main exhibit with a walk in from the door, or an avenue (straight or winding) with the
 * animals on both sides of it. Each stands in its real size (the size of the skeletons).
 */
import type { FindId } from '@/game/finds';
import { HALLS, HALL_PICTURE, kindsIn, showcaseOf, type HallId } from '@/game/museum';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';

export type RoomId = Exclude<HallId, 'entrance'>;
/** Where something is: the rotunda or one of the halls. */
export type SpaceId = 'rotunda' | RoomId;

export interface Pedestal extends Vec2 {
  species: Species;
  /** Which way the skeleton looks: along (cos a, -sin a). */
  angle: number;
  /** Footprint of the stone block: along the animal, across it. */
  len: number;
  wide: number;
  /**
   * The low podium beside it where the animal's figure stands once the skeleton is whole (the
   * same way round as the pedestal): its middle, and the animal's size on it (the podium is
   * FIGURE_PAD bigger each way). Kept free from the start, so a figure never crowds a walk.
   */
  figure: { x: number; z: number; len: number; wide: number };
}

export interface Showcase extends Vec2 {
  find: FindId;
  /** The glass case faces along (sin a, cos a): towards the walk. */
  angle: number;
}

/** A turned box (half sizes; turned by `a` round the vertical, like a Part). */
export interface Box {
  x: number;
  z: number;
  hx: number;
  hz: number;
  a: number;
}
export interface Disc {
  x: number;
  z: number;
  r: number;
}
export type Area = ({ kind: 'box' } & Box) | ({ kind: 'disc' } & Disc);

/** How a hall is laid out. */
export type Composition = 'rings' | 'avenue';

export interface Room {
  id: RoomId;
  /** The door's angle round the rotunda: it faces out along (sin a, cos a). */
  angle: number;
  composition: Composition;
  /** The hall's floor: round (rings) or a box (avenue); the passage comes before it. */
  floor: Area;
  height: number;
  /** The main exhibit in the middle (rings), if the hall has one. */
  centre: Vec2 | null;
  pedestals: Pedestal[];
  showcases: Showcase[];
}

export interface Door {
  to: RoomId | 'exit';
  angle: number;
}

export interface MuseumPlan {
  rotunda: { r: number; height: number; doors: Door[] };
  rooms: Room[];
  /** Where the hero comes in (and walks out to the valley), in the rotunda. */
  start: Vec2 & { angle: number };
  exit: Vec2;
  /** The old table with the shovel and the brush (rotunda). */
  tools: Vec2;
}

/** How big a kind's skeleton stands: length, width and height (metres). */
export type Sizer = (species: Species) => { len: number; wide: number; high: number };

/** A rough real size from the kind's size alone (the scene passes the skeletons' own sizes). */
export function bodySize(species: Species): { len: number; wide: number; high: number } {
  const k = SPECIES[species].size;
  return { len: 5.1 * k, wide: Math.max(1.2 * k, 0.6), high: 2.7 * k };
}

export const WALL = 1.2;
/** A doorway: width, and the top of its arch. */
export const DOOR = 5;
export const DOOR_HIGH = 6.5;
/** The passage from the rotunda into a hall. */
export const PASSAGE = 6;
export const ROTUNDA_R = 13;
/**
 * The vestibule outside the way out (and behind the front door in the valley, the same one):
 * its length, half its width and its height. Walking in the one is walking in the other.
 */
export const VESTIBULE = 10;
export const VESTIBULE_HALF = 2.45;
export const VESTIBULE_HIGH = 7.6;
export const ROTUNDA_HIGH = 15;
/** Walks between the exhibits. */
const WALK = 3.4;
/** The walk in from the door to the middle of a round hall. */
const AISLE = 5;
/** Around a pedestal: the skeleton's size plus this. */
const PAD_LEN = 2;
const PAD_WIDE = 2.4;
/** Round the figure on its podium, and from the pedestal's solid border to the podium. */
export const FIGURE_PAD = 0.3;
const FIGURE_GAP = 0.6;

/** Round halls, with their main exhibit; the rest are avenues (with how much they wind). */
const ROUND: Partial<Record<RoomId, Species | 'none' | 'tent'>> = {
  predators: 'trex',
  longnecks: 'argentino',
  sky: 'quetzal',
  fossils: 'none',
  expedition: 'tent',
};
const WIND: Partial<Record<RoomId, number>> = {
  horned: 1.6,
  duckbills: 2.4,
  small: 3.2,
  sea: 0,
  neighbours: 2.6,
};

interface Item {
  len: number;
  /** Across all of it: the pedestal, the gap and the figure's podium. */
  wide: number;
  species?: Species;
  find?: FindId;
  /** A skeleton's: the stone's width and the animal's size (for its figure). */
  stone?: { wide: number; body: { len: number; wide: number } };
}

/**
 * A skeleton's place split in two: the pedestal on one side, the figure's podium on the other
 * (towards n, a unit vector across the place).
 */
function split(i: Item, x: number, z: number, angle: number, nx: number, nz: number): Pedestal[] {
  if (!i.species || !i.stone) return [];
  const { wide, body } = i.stone;
  const podium = body.wide + 2 * FIGURE_PAD;
  const back = (i.wide - wide) / 2;
  const on = (i.wide - podium) / 2;
  return [
    {
      species: i.species,
      x: x - nx * back,
      z: z - nz * back,
      angle,
      len: i.len,
      wide,
      figure: { x: x + nx * on, z: z + nz * on, len: body.len, wide: body.wide },
    },
  ];
}

/** Eleven doors round the rotunda: the way out at the south (-z), the halls after it. */
function doors(): Door[] {
  const rooms = HALLS.filter((h): h is RoomId => h !== 'entrance');
  const step = (Math.PI * 2) / (rooms.length + 1);
  return [
    { to: 'exit', angle: Math.PI },
    ...rooms.map((to, k) => ({ to, angle: Math.PI + (k + 1) * step })),
  ];
}

const dirAngle = (dx: number, dz: number) => Math.atan2(-dz, dx);

/**
 * Rings round a middle: the biggest first, each ring as close as it can be, with a walk (the
 * aisle) in from the door (at -z) to the middle. Returns the places and the floor's radius.
 */
function rings(
  items: Item[],
  middle: number,
): { at: (Item & { x: number; z: number; angle: number })[]; radius: number } {
  const left = [...items].sort((a, b) => b.len - a.len);
  const at: (Item & { x: number; z: number; angle: number })[] = [];
  let inner = middle;
  let turn = 1;
  while (left.length > 0) {
    const wide = Math.max(...left.map((i) => i.wide));
    let r = inner + WALK + wide / 2;
    r = Math.max(r, (left[0]?.len ?? 0) * 0.7 + wide / 2);
    // A straight pedestal on a curve: its inner corners come nearest to its neighbours'.
    const near = r - wide / 2;
    const span = (it: Item) => 2 * Math.atan(it.len / 2 / near) + 1.2 / near;
    const gap = AISLE / near;
    const usable = Math.PI * 2 - gap;
    const ring: Item[] = [];
    let used = 0;
    while (left.length > 0) {
      const next = left[0];
      if (!next) break;
      const need = span(next);
      if (ring.length > 0 && used + need > usable) break;
      ring.push(next);
      left.shift();
      used += need;
    }
    // Spread evenly over the ring (leaving the aisle at the door's side free).
    const spare = (usable - used) / ring.length;
    let phi = Math.PI + gap / 2;
    let outer = r + wide / 2;
    for (const it of ring) {
      const arc = span(it) + spare;
      const mid = phi + arc / 2;
      const x = Math.sin(mid) * r;
      const z = Math.cos(mid) * r;
      // Along the ring, every other ring going the other way round.
      const angle = dirAngle(Math.cos(mid) * turn, -Math.sin(mid) * turn);
      at.push({ ...it, x, z, angle });
      phi += arc;
      outer = Math.max(outer, Math.hypot(r + it.wide / 2, it.len / 2));
    }
    inner = outer;
    turn = -turn;
  }
  return { at, radius: inner + WALK };
}

/**
 * An avenue: the animals on both sides of a walk, the biggest nearest the door, the walk
 * winding `wind` metres to each side. Returns places (z from 0) and the box's size.
 */
function avenue(
  items: Item[],
  wind: number,
): { at: (Item & { x: number; z: number; angle: number })[]; wide: number; deep: number } {
  const sorted = [...items].sort((a, b) => b.len - a.len);
  const rows: [Item[], Item[]] = [[], []];
  const length = [0, 0];
  for (const it of sorted) {
    const side = (length[0] ?? 0) <= (length[1] ?? 0) ? 0 : 1;
    rows[side].push(it);
    length[side] = (length[side] ?? 0) + it.len + 1.5;
  }
  const deep = Math.max(...length) + WALK * 2;
  const bend = (z: number) => wind * Math.sin((z / deep) * Math.PI * 2);
  const at: (Item & { x: number; z: number; angle: number })[] = [];
  let widest = 0;
  rows.forEach((row, side) => {
    const s = side === 0 ? -1 : 1;
    let z = WALK;
    row.forEach((it, k) => {
      const mid = z + it.len / 2;
      const x = s * (AISLE / 2 + it.wide / 2) + bend(mid);
      // Along the walk, each the other way from its neighbour.
      at.push({ ...it, x, z: mid, angle: dirAngle(0, k % 2 === 0 ? 1 : -1) });
      widest = Math.max(widest, it.wide);
      z += it.len + 1.5;
    });
  });
  return { at, wide: AISLE + 2 * widest + 2 * wind + 2 * WALK, deep };
}

function room(id: RoomId, angle: number, size: Sizer): Room {
  const kinds = kindsIn(id);
  const finds = showcaseOf(id);
  const items: Item[] = [
    ...kinds.map((species) => {
      const s = size(species);
      const wide = s.wide + PAD_WIDE;
      // (a flier's skeleton spreads its wings; its figure folds them: as wide as a body)
      const body = { len: s.len, wide: Math.min(s.wide, s.len * 0.6) };
      return {
        species,
        len: s.len + PAD_LEN,
        wide: wide + 0.2 + FIGURE_GAP + body.wide + 2 * FIGURE_PAD,
        stone: { wide, body },
      };
    }),
    ...finds.map((find) => ({ find, len: 2.2, wide: 1.6 })),
  ];
  const high = Math.max(0, ...kinds.map((k) => size(k).high));
  const round = ROUND[id];
  const place = (
    list: (Item & { x: number; z: number; angle: number })[],
    face: (i: { x: number; z: number }) => number,
    side: (i: { x: number; z: number; angle: number }) => [number, number],
  ) => ({
    pedestals: list.flatMap((i) => split(i, i.x, i.z, i.angle, ...side(i))),
    showcases: list.flatMap((i) =>
      i.find ? [{ find: i.find, x: i.x, z: i.z, angle: face(i) }] : [],
    ),
  });
  if (round) {
    const mainKind = round !== 'none' && round !== 'tent' ? round : null;
    const main = mainKind ? items.find((i) => i.species === mainKind) : undefined;
    const rest = items.filter((i) => i !== main);
    const middle = main ? Math.hypot(main.len, main.wide) / 2 : round === 'tent' ? 4 : 2.5;
    const { at, radius } = rings(rest, middle);
    const cz = PASSAGE + radius;
    const list = at.map((i) => ({ ...i, z: i.z + cz }));
    if (main && mainKind) list.push({ ...main, x: 0, z: cz, angle: dirAngle(1, 0.35) });
    const height =
      id === 'longnecks'
        ? Math.max(18, high + 7)
        : id === 'sky'
          ? 17
          : Math.max(11, Math.ceil(high + 6));
    return {
      id,
      angle,
      composition: 'rings',
      floor: { kind: 'disc', x: 0, z: cz, r: radius },
      height,
      centre: { x: 0, z: cz },
      // A showcase faces the middle of its hall; a figure stands on the outer side of its
      // pedestal (the main one's on its left).
      ...place(
        list,
        (i) => Math.atan2(-i.x, cz - i.z),
        (i) => {
          const d = Math.hypot(i.x, i.z - cz);
          return d < 0.01 ? [Math.sin(i.angle), Math.cos(i.angle)] : [i.x / d, (i.z - cz) / d];
        },
      ),
    };
  }
  const { at, wide, deep } = avenue(items, WIND[id] ?? 0);
  const list = at.map((i) => ({ ...i, z: i.z + PASSAGE }));
  return {
    id,
    angle,
    composition: 'avenue',
    floor: { kind: 'box', x: 0, z: PASSAGE + deep / 2, hx: wide / 2, hz: deep / 2, a: 0 },
    height: Math.max(10, Math.ceil(high + 5)),
    centre: null,
    // A showcase faces the walk; a figure stands behind its pedestal, towards the wall.
    ...place(
      list,
      (i) => (i.x > 0 ? -Math.PI / 2 : Math.PI / 2),
      // (the bend is never as wide as half the walk and a place: x's sign is the side)
      (i) => [Math.sign(i.x), 0],
    ),
  };
}

const cache = new Map<Sizer, MuseumPlan>();

/** The museum's plan (the same in every world). */
export function museumPlan(size: Sizer = bodySize): MuseumPlan {
  const known = cache.get(size);
  if (known) return known;
  const ds = doors();
  const rooms = ds.flatMap((d) => (d.to === 'exit' ? [] : [room(d.to, d.angle, size)]));
  const R = ROTUNDA_R;
  const plan: MuseumPlan = {
    rotunda: { r: R, height: ROTUNDA_HIGH, doors: ds },
    rooms,
    start: { x: 0, z: -R + 3, angle: 0 },
    // By the front door at the end of the vestibule outside the way out.
    exit: { x: 0, z: -(R + WALL) - VESTIBULE + 1.2 },
    tools: { x: -6.5, z: -R + 5 },
  };
  cache.set(size, plan);
  return plan;
}

// ---------- frames: the rotunda's and each hall's ----------

/** The doorway's outer face, where the rotunda ends and the hall's frame begins. */
export const DOOR_RADIUS = ROTUNDA_R + WALL;

/** A point of a hall's frame in the rotunda's frame. */
export function roomToRotunda(angle: number, p: Vec2): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: DOOR_RADIUS * s + p.x * c + p.z * s,
    z: DOOR_RADIUS * c - p.x * s + p.z * c,
  };
}

/** A point of the rotunda's frame in a hall's frame. */
export function rotundaToRoom(angle: number, p: Vec2): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = p.x - DOOR_RADIUS * s;
  const dz = p.z - DOOR_RADIUS * c;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export const roomOf = (plan: MuseumPlan, id: SpaceId): Room | undefined =>
  plan.rooms.find((r) => r.id === id);

/** A point in a box (grown by `pad`, or shrunk when negative) or a disc. */
export function inArea(a: Area, p: Vec2, pad = 0): boolean {
  if (a.kind === 'disc') return Math.hypot(p.x - a.x, p.z - a.z) <= a.r + pad;
  const c = Math.cos(a.a);
  const s = Math.sin(a.a);
  const dx = p.x - a.x;
  const dz = p.z - a.z;
  // Into the box's own frame (a Part turned by `a`: its x along (cos a, -sin a)).
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= a.hx + pad && Math.abs(lz) <= a.hz + pad;
}

/** The floor the hero may stand on in a space (walls and doorways; not the things on it). */
export function areasOf(plan: MuseumPlan, space: SpaceId, open: readonly HallId[]): Area[] {
  if (space === 'rotunda') {
    const out: Area[] = [{ kind: 'disc', x: 0, z: 0, r: plan.rotunda.r }];
    // The way out: through the wall, the vestibule and a step into the front door.
    out.push({
      kind: 'box',
      x: 0,
      z: -(plan.rotunda.r - 2 + plan.rotunda.r + WALL + VESTIBULE + 1) / 2,
      hx: VESTIBULE_HALF,
      hz: (WALL + VESTIBULE + 3) / 2,
      a: 0,
    });
    for (const d of plan.rotunda.doors) {
      if (d.to === 'exit' || !open.includes(d.to)) continue;
      // The doorway through the wall, a little past its outer face (where the hall begins).
      const mid = roomToRotunda(d.angle, { x: 0, z: -(WALL + 1.5) / 2 + 0.5 });
      out.push({ kind: 'box', x: mid.x, z: mid.z, hx: DOOR / 2, hz: (WALL + 2.5) / 2, a: d.angle });
    }
    return out;
  }
  const r = roomOf(plan, space);
  if (!r) return [];
  return [
    // The passage, a metre past the doorway at one end and into the hall at the other.
    { kind: 'box', x: 0, z: (PASSAGE + 2 - 1) / 2, hx: DOOR / 2, hz: (PASSAGE + 3) / 2, a: 0 },
    r.floor,
  ];
}

/** The space a walker crossing a doorway is now in, and where (frames change). */
export function crossing(
  plan: MuseumPlan,
  space: SpaceId,
  p: Vec2,
  open: readonly HallId[],
): { space: SpaceId; at: Vec2; turn: number } | null {
  if (space === 'rotunda') {
    for (const d of plan.rotunda.doors) {
      if (d.to === 'exit' || !open.includes(d.to)) continue;
      const l = rotundaToRoom(d.angle, p);
      if (l.z >= 0 && Math.abs(l.x) <= DOOR / 2 + 0.5 && l.z < PASSAGE)
        return { space: d.to, at: l, turn: -d.angle };
    }
    return null;
  }
  const r = roomOf(plan, space);
  if (!r || p.z >= 0) return null;
  return { space: 'rotunda', at: roomToRotunda(r.angle, p), turn: r.angle };
}

/** Which hall a spot is in (the rotunda counts as the entrance). */
export const hallAt = (spot: { space: SpaceId }): HallId =>
  spot.space === 'rotunda' ? 'entrance' : spot.space;

/** The kind shown over a hall's door (a big stone picture). */
export const pictureOf = (id: HallId): Species | undefined => HALL_PICTURE[id];
