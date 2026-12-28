/**
 * The plan of the museum's halls, worked out from what stands in them: the entrance hall
 * (the way out to the valley, the table with the tools), a long gallery, and the halls on
 * both sides of it. A dinosaur hall is as big as its skeletons need: each stands on a
 * pedestal in its real size (the size of the live animals in the valley), in rows across the
 * hall with walks between them.
 */
import type { FindId } from '@/game/finds';
import { HALLS, kindsIn, showcaseOf, type HallId } from '@/game/museum';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import type { Rect, Vec2 } from '@/game/world3d/geometry';

export interface Pedestal extends Vec2 {
  species: Species;
  /** The skeleton looks along +x (angle 0) or -x (π): towards the walk. */
  angle: number;
  /** Footprint of the stone block (along the animal, across it). */
  len: number;
  wide: number;
}

export interface Showcase extends Vec2 {
  find: FindId;
}

export interface Hall {
  id: HallId;
  rect: Rect;
  /** How high the ceiling is. */
  height: number;
  /** The doorway (in the wall towards the gallery). */
  door: Vec2;
  /** The side of the hall the door is on: -1 west wall, +1 east wall, 0 the entrance. */
  side: -1 | 0 | 1;
  pedestals: Pedestal[];
  showcases: Showcase[];
}

export interface MuseumPlan {
  halls: Hall[];
  /** The long gallery between the halls. */
  gallery: Rect;
  galleryHeight: number;
  /** Walls the hero cannot walk through (doorways are gaps; closed halls add their rubble). */
  walls: Rect[];
  /** Fallen stones in the doorway of each hall (a wall until it is repaired). */
  rubble: Partial<Record<HallId, Rect>>;
  /** Where the hero comes in (and walks out to the valley). */
  start: Vec2 & { angle: number };
  exit: Vec2;
  /** The old table with the shovel and the brush. */
  tools: Vec2;
}

/** How big a kind's skeleton stands: length, width and height (metres). */
export type Sizer = (species: Species) => { len: number; wide: number; high: number };

/** A rough real size from the kind's size alone (the scene passes the skeletons' own sizes). */
export function bodySize(species: Species): { len: number; wide: number; high: number } {
  const k = SPECIES[species].size;
  // Measured from the animals' models (dinoShapes): length about 5.1, height about 2.7 and
  // width about 1.2 times the size.
  return { len: 5.1 * k, wide: Math.max(1.2 * k, 0.6), high: 2.7 * k };
}

const WALL = 1.2;
const DOOR = 7;
const GALLERY_W = 16;
const ENTRANCE = { w: 30, d: 22 };
/** Width of a dinosaur hall (across the gallery). */
const HALL_W = 48;
const WALK = 3.4;

/** Rows of pedestals filling a hall of the given width; returns them and the depth used. */
function packPedestals(
  kinds: Species[],
  width: number,
  bodySize: Sizer,
): { list: Pedestal[]; depth: number } {
  const sized = kinds.map((s) => ({ s, ...bodySize(s) })).sort((a, b) => b.len - a.len);
  const list: Pedestal[] = [];
  let z = WALK + 1;
  let row: typeof sized = [];
  const flush = () => {
    if (row.length === 0) return;
    const deep = Math.max(...row.map((r) => r.wide + 2.4));
    const used = row.reduce((n, r) => n + r.len + 2, 0);
    const gap = (width - 2 * WALK - used) / Math.max(1, row.length + 1);
    let x = -width / 2 + WALK + gap;
    row.forEach((r, i) => {
      list.push({
        species: r.s,
        x: x + (r.len + 2) / 2,
        z: z + deep / 2,
        angle: i % 2 === 0 ? 0 : Math.PI,
        len: r.len + 2,
        wide: r.wide + 2.4,
      });
      x += r.len + 2 + gap;
    });
    z += deep + WALK;
    row = [];
  };
  for (const r of sized) {
    const used = row.reduce((n, x) => n + x.len + 2 + 1.5, 0);
    if (row.length > 0 && used + r.len + 2 > width - 2 * WALK) flush();
    row.push(r);
  }
  flush();
  return { list, depth: z + 1 };
}

function packShowcases(finds: FindId[], width: number): { list: Showcase[]; depth: number } {
  const perRow = Math.max(1, Math.floor((width - 2 * WALK) / 4));
  const list = finds.map((find, i) => ({
    find,
    x: -width / 2 + WALK + 2 + (i % perRow) * 4,
    z: WALK + 2 + Math.floor(i / perRow) * 4.5,
  }));
  return { list, depth: WALK + 4 + Math.ceil(finds.length / perRow) * 4.5 };
}

const cache = new Map<Sizer, MuseumPlan>();

/** The museum's plan (the same in every world). */
export function museumPlan(size: Sizer = bodySize): MuseumPlan {
  const known = cache.get(size);
  if (known) return known;
  const halls: Hall[] = [];
  const walls: Rect[] = [];
  const rubble: MuseumPlan['rubble'] = {};
  const wall = (minX: number, maxX: number, minZ: number, maxZ: number) =>
    walls.push({ minX, maxX, minZ, maxZ });

  // The entrance hall: the door to the valley in its south wall, the gallery to the north.
  const e = { minX: -ENTRANCE.w / 2, maxX: ENTRANCE.w / 2, minZ: -ENTRANCE.d, maxZ: 0 };
  halls.push({
    id: 'entrance',
    rect: e,
    height: 12,
    door: { x: 0, z: e.minZ },
    side: 0,
    pedestals: [],
    showcases: [],
  });

  // The halls along the gallery, on its west and east sides.
  const side: Record<-1 | 1, number> = { [-1]: 0, [1]: 0 };
  const others = HALLS.filter((h) => h !== 'entrance');
  others.forEach((id) => {
    // The next hall goes to the shorter side: the gallery stays as short as it can be.
    const s: -1 | 1 = side[-1] <= side[1] ? -1 : 1;
    const kinds = kindsIn(id);
    const longest = Math.max(0, ...kinds.map((k) => size(k).len));
    const width = Math.max(HALL_W, longest + 2 + 2 * WALK + 4);
    const show = showcaseOf(id);
    const cases = packShowcases(show, width);
    const stands = packPedestals(kinds, width, size);
    const depth = Math.max(26, show.length > 0 ? cases.depth : stands.depth);
    const z0 = side[s];
    side[s] = z0 + depth + WALL;
    const near = (s * GALLERY_W) / 2 + s * WALL;
    const far = near + s * width;
    const rect = {
      minX: Math.min(near, far),
      maxX: Math.max(near, far),
      minZ: z0,
      maxZ: z0 + depth,
    };
    // Pedestals were laid out with x across the hall (from the gallery wall) and z along it.
    const cx = (rect.minX + rect.maxX) / 2;
    const pedestals = stands.list;
    const showcases = show.length > 0 ? cases.list : [];
    const high = Math.max(0, ...kinds.map((k) => size(k).high));
    halls.push({
      id,
      rect,
      height: Math.max(11, Math.ceil(high + 5)),
      door: { x: near - (s * WALL) / 2, z: z0 + depth / 2 },
      side: s,
      pedestals: pedestals.map((p) => ({ ...p, x: cx + p.x, z: z0 + p.z })),
      showcases: showcases.map((c) => ({ ...c, x: cx + c.x, z: z0 + c.z })),
    });
  });

  const length = Math.max(side[-1], side[1]);
  const gallery = { minX: -GALLERY_W / 2, maxX: GALLERY_W / 2, minZ: 0, maxZ: length };

  // The walls: around the entrance (a doorway to the valley and one to the gallery)...
  const gap = (from: number, to: number, at: number, w: number) => [
    [from, at - w / 2],
    [at + w / 2, to],
  ];
  for (const [a, b] of gap(e.minX, e.maxX, 0, DOOR)) wall(a ?? 0, b ?? 0, e.minZ - WALL, e.minZ);
  for (const [a, b] of [
    [e.minX, gallery.minX],
    [gallery.maxX, e.maxX],
  ])
    wall(a ?? 0, b ?? 0, 0, WALL);
  wall(e.minX - WALL, e.minX, e.minZ - WALL, WALL);
  wall(e.maxX, e.maxX + WALL, e.minZ - WALL, WALL);
  // ...the gallery's sides with a doorway into every hall, and its end...
  for (const s of [-1, 1] as const) {
    const x0 = s < 0 ? gallery.minX - WALL : gallery.maxX;
    const doors = halls
      .filter((h) => h.side === s)
      .map((h) => h.door.z)
      .sort((a, b) => a - b);
    let from = 0;
    for (const dz of doors) {
      wall(x0, x0 + WALL, from, dz - DOOR / 2);
      from = dz + DOOR / 2;
    }
    wall(x0, x0 + WALL, from, length + WALL);
  }
  wall(gallery.minX, gallery.maxX, length, length + WALL);
  // ...and each hall's other three walls (the side between two halls is one wall).
  for (const h of halls) {
    if (h.side === 0) continue;
    const r = h.rect;
    const outerX = h.side < 0 ? r.minX - WALL : r.maxX;
    wall(outerX, outerX + WALL, r.minZ - WALL, r.maxZ + WALL);
    wall(r.minX, r.maxX, r.maxZ, r.maxZ + WALL);
    if (r.minZ === 0) wall(r.minX, r.maxX, -WALL, 0);
    rubble[h.id] = {
      minX: h.door.x - WALL,
      maxX: h.door.x + WALL,
      minZ: h.door.z - DOOR / 2,
      maxZ: h.door.z + DOOR / 2,
    };
  }

  const plan: MuseumPlan = {
    halls,
    gallery,
    galleryHeight: 16,
    walls,
    rubble,
    start: { x: 0, z: e.minZ + 3, angle: 0 },
    exit: { x: 0, z: e.minZ + 0.5 },
    tools: { x: -8, z: e.minZ + 9 },
  };
  cache.set(size, plan);
  return plan;
}

/** The hall a point is in (the gallery counts as none). */
export function hallAt(plan: MuseumPlan, p: Vec2): Hall | null {
  return (
    plan.halls.find(
      (h) => p.x >= h.rect.minX && p.x <= h.rect.maxX && p.z >= h.rect.minZ && p.z <= h.rect.maxZ,
    ) ?? null
  );
}
