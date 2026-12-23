export interface Vec2 {
  x: number;
  z: number;
}

export interface Circle extends Vec2 {
  r: number;
}

/** Axis-aligned rectangle on the ground. */
export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Moves a circle of radius r at p out of the solid circle c. */
export function pushOutOfCircle(p: Vec2, r: number, c: Circle): Vec2 {
  const d = dist(p, c);
  const min = r + c.r;
  if (d >= min) return p;
  if (d === 0) return { x: c.x + min, z: c.z };
  const k = min / d;
  return { x: c.x + (p.x - c.x) * k, z: c.z + (p.z - c.z) * k };
}

/** Moves a circle of radius r at p out of the solid rectangle. */
export function pushOutOfRect(p: Vec2, r: number, rect: Rect): Vec2 {
  const cx = Math.max(rect.minX, Math.min(p.x, rect.maxX));
  const cz = Math.max(rect.minZ, Math.min(p.z, rect.maxZ));
  const dx = p.x - cx;
  const dz = p.z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r) return p;
  if (d > 0) return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
  // Centre is inside the rectangle: leave by the nearest side.
  const options = [
    { x: rect.minX - r, z: p.z, cost: p.x - rect.minX },
    { x: rect.maxX + r, z: p.z, cost: rect.maxX - p.x },
    { x: p.x, z: rect.minZ - r, cost: p.z - rect.minZ },
    { x: p.x, z: rect.maxZ + r, cost: rect.maxZ - p.z },
  ].sort((a, b) => a.cost - b.cost);
  const best = options[0] ?? { x: p.x, z: p.z };
  return { x: best.x, z: best.z };
}

export function rectOverlapsCircle(rect: Rect, c: Circle): boolean {
  const cx = Math.max(rect.minX, Math.min(c.x, rect.maxX));
  const cz = Math.max(rect.minZ, Math.min(c.z, rect.maxZ));
  return Math.hypot(c.x - cx, c.z - cz) < c.r;
}
