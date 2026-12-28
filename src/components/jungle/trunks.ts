/**
 * Trunks one cannot walk through, and the height of the crowns for the flight: circles on a grid of 8 m cells, looked up around a point.
 * Filled once the plants are laid out; empty until then.
 */
const CELL = 8;
const SIDE = 256; // cells across the land (±1024 m)
const cells = new Map<number, number[]>();

const key = (cx: number, cz: number) => (cz + SIDE / 2) * SIDE + cx + SIDE / 2;

/** The top of the canopy per cell (metres above sea), for the flight to pass over the crowns. */
const canopy = new Float32Array(SIDE * SIDE).fill(-1e9);

export function clearTrunks(): void {
  cells.clear();
  canopy.fill(-1e9);
}

export function addCanopy(x: number, z: number, top: number, r: number): void {
  const x0 = Math.floor((x - r) / CELL);
  const x1 = Math.floor((x + r) / CELL);
  const z0 = Math.floor((z - r) / CELL);
  const z1 = Math.floor((z + r) / CELL);
  for (let cz = z0; cz <= z1; cz++) {
    for (let cx = x0; cx <= x1; cx++) {
      const k = key(cx, cz);
      if (k < 0 || k >= canopy.length) continue;
      canopy[k] = Math.max(canopy[k] ?? 0, top);
    }
  }
}

/** The canopy's top here (very low where there are no trees). */
export function canopyAt(x: number, z: number): number {
  return canopy[key(Math.floor(x / CELL), Math.floor(z / CELL))] ?? -1e9;
}

export function addTrunk(x: number, z: number, r: number): void {
  const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
  let list = cells.get(k);
  if (!list) {
    list = [];
    cells.set(k, list);
  }
  list.push(x, z, r);
}

/** Is a body of radius `pad` at (x, z) inside some trunk? */
export function hitsTrunk(x: number, z: number, pad = 0.35): boolean {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const list = cells.get(key(cx + dx, cz + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i += 3) {
        const ox = x - (list[i] ?? 0);
        const oz = z - (list[i + 1] ?? 0);
        const r = (list[i + 2] ?? 0) + pad;
        if (ox * ox + oz * oz < r * r) return true;
      }
    }
  }
  return false;
}
