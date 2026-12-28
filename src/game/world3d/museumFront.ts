/**
 * The museum's front in the valley as something to walk on: three steps up to the podium,
 * the portico between the columns, up to the doorway. The building behind, the columns, the
 * drums of the broken one lying on the steps and the stones fallen round it are solid. The
 * numbers follow the drawing (facadeGeometry in museumShapes.ts), built facing +z and turned.
 */
import type { Circle, Rect, Vec2 } from './geometry';
import type { MuseumSite } from './landmarks';

/** The podium's height and the tops of the three steps (from the podium down). */
export const PODIUM = 0.8;
const STEP_TOPS = [0.73, 0.47, 0.21];
const STEP_DEPTH = 0.7;
/** How far the front wall stands behind the front edge of the podium. */
export const WALL_BACK = 4;
/** Width of the doorway. */
export const FRONT_DOOR = 5;
const COLUMNS = 8;
const BROKEN = 2;

/** A point in the museum's own frame: x along the front, z out of it (the front is at d/2). */
export function toLocal(m: MuseumSite, p: Vec2): Vec2 {
  const dx = p.x - m.x;
  const dz = p.z - m.z;
  return { x: dx * m.face.z - dz * m.face.x, z: dx * m.face.x + dz * m.face.z };
}

export function toWorld(m: MuseumSite, l: Vec2): Vec2 {
  return {
    x: m.x + l.x * m.face.z + l.z * m.face.x,
    z: m.z - l.x * m.face.x + l.z * m.face.z,
  };
}

const stepsHalf = (m: MuseumSite) => m.w * 0.35;

/** How high above the ground the hero stands here: on a step, on the podium, or 0. */
export function museumLift(m: MuseumSite, p: Vec2): number {
  const l = toLocal(m, p);
  const front = m.d / 2;
  if (Math.abs(l.x) <= m.w / 2 && l.z >= -m.d / 2 && l.z <= front) return PODIUM;
  if (Math.abs(l.x) > stepsHalf(m) || l.z < front) return 0;
  const i = Math.floor((l.z - front) / STEP_DEPTH);
  return STEP_TOPS[i] ?? 0;
}

/** Local x of each column of the portico (the broken one's too). */
export function columnXs(m: MuseumSite): number[] {
  return Array.from(
    { length: COLUMNS },
    (_, i) => -m.w / 2 + 2.5 + ((m.w - 5) * i) / (COLUMNS - 1),
  );
}

function rectOf(m: MuseumSite, minX: number, maxX: number, minZ: number, maxZ: number): Rect {
  const a = toWorld(m, { x: minX, z: minZ });
  const b = toWorld(m, { x: maxX, z: maxZ });
  return {
    minX: Math.min(a.x, b.x),
    maxX: Math.max(a.x, b.x),
    minZ: Math.min(a.z, b.z),
    maxZ: Math.max(a.z, b.z),
  };
}

/** What the hero cannot walk through at the museum's front. */
export function museumSolids(m: MuseumSite): { rects: Rect[]; circles: Circle[] } {
  const front = m.d / 2;
  const wallZ = front - WALL_BACK;
  const half = FRONT_DOOR / 2;
  const rects = [
    // The building, its front wall on both sides of the doorway...
    rectOf(m, -m.w / 2, -half, -m.d / 2, wallZ + 0.5),
    rectOf(m, half, m.w / 2, -m.d / 2, wallZ + 0.5),
    // ...and behind the doorway (the hero steps into it, up to the dark of the hall).
    rectOf(m, -half, half, -m.d / 2, wallZ - 0.6),
    // The podium's high edge on both sides of the steps.
    rectOf(m, -m.w / 2, -stepsHalf(m), wallZ, front),
    rectOf(m, stepsHalf(m), m.w / 2, wallZ, front),
  ];
  const circles: Circle[] = [];
  const at = (x: number, z: number, r: number) => {
    circles.push({ ...toWorld(m, { x, z }), r });
  };
  columnXs(m).forEach((x, i) => {
    at(x, front - 1.6, 0.8);
    // The broken column's drums: one lying across the steps, one on the podium.
    if (i === BROKEN) {
      at(x + 1.6, front + 1.2, 1.0);
      at(x + 0.9, front + 1.0, 0.6);
      at(x - 1.3, front - 0.4, 0.8);
    }
  });
  // Stones fallen round the walls (as the drawing puts them).
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39;
    const r = 0.5 + (i % 4) * 0.25;
    at(Math.cos(a) * (m.w / 2 + 1.5), Math.sin(a) * (m.d / 2 - 2), r * 0.75);
  }
  return { rects, circles };
}

/** Where E takes the hero in: in the doorway, on the portico. */
export function museumDoor(m: MuseumSite): Vec2 {
  return toWorld(m, { x: 0, z: m.d / 2 - WALL_BACK + 1.6 });
}
