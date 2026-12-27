/**
 * Volcano mountains: one cone with a crater in each volcano land, at its highest place (where
 * the mountain noise is strongest), far from home, the farm, the Dark Town, the camps and the
 * roads. Found lazily, cell by cell, and remembered.
 */

export interface Volcano {
  id: number;
  x: number;
  z: number;
}

/** Radius of the cone at its foot. */
export const VOLCANO_R = 180;
/** How much the cone lifts the land at its top. */
export const VOLCANO_H = 75;
/** Radius of the crater at the rim. */
export const CRATER_R = 26;
/** How deep the crater bowl is under the rim. */
export const CRATER_DEPTH = 16;
/** Nearer than this to a town, the farm or a camp there is no volcano. */
export const VOLCANO_AWAY = 300;

/** Size of the cells the land is searched in: at most one volcano per cell. */
const CELL = 640;
/** Step of the search inside a cell. */
const STEP = 32;
/** Two volcanoes are at least this far apart: the higher one stays. */
const APART = 750;

/** How much the cone lifts the land `d` metres from its middle (0 past the foot). */
export function coneLift(d: number): number {
  if (d >= VOLCANO_R) return 0;
  const rim = VOLCANO_H * (1 - CRATER_R / VOLCANO_R) ** 1.5;
  if (d > CRATER_R) return VOLCANO_H * (1 - d / VOLCANO_R) ** 1.5;
  const k = d / CRATER_R;
  // A bowl: deepest in the middle, meeting the rim smoothly.
  return rim - CRATER_DEPTH * (1 - k * k) ** 2;
}

/** Height of the crater floor above the cone's foot (where the lava lake lies). */
export const CRATER_FLOOR = coneLift(0);

export interface VolcanoFinder {
  /** The volcano whose cone covers this point, or null. */
  near: (x: number, z: number) => Volcano | null;
  /** All volcanoes in a square around a point (for showing them from afar). */
  around: (x: number, z: number, r: number) => Volcano[];
}

interface Spot {
  x: number;
  z: number;
  score: number;
}

/**
 * `score(x, z)` says how good a place is for a volcano's middle (the mountain noise), or -1
 * where there may be none (not volcano land, too near a town or a road, under water).
 */
export function createVolcanoFinder(score: (x: number, z: number) => number): VolcanoFinder {
  const best = new Map<number, Spot | null>();
  const kept = new Map<number, Volcano | null>();
  const key = (i: number, j: number) => (i + 5000) * 10_000 + (j + 5000);

  const bestIn = (i: number, j: number): Spot | null => {
    const k = key(i, j);
    let s = best.get(k);
    if (s !== undefined) return s;
    s = null;
    for (let x = i * CELL + STEP / 2; x < (i + 1) * CELL; x += STEP) {
      for (let z = j * CELL + STEP / 2; z < (j + 1) * CELL; z += STEP) {
        const v = score(x, z);
        if (v > 0 && (!s || v > s.score)) s = { x, z, score: v };
      }
    }
    best.set(k, s);
    return s;
  };

  const keptIn = (i: number, j: number): Volcano | null => {
    const k = key(i, j);
    let v = kept.get(k);
    if (v !== undefined) return v;
    v = null;
    const s = bestIn(i, j);
    if (s) {
      let stays = true;
      for (let di = -2; di <= 2 && stays; di++) {
        for (let dj = -2; dj <= 2 && stays; dj++) {
          if (di === 0 && dj === 0) continue;
          const o = bestIn(i + di, j + dj);
          if (!o || Math.hypot(o.x - s.x, o.z - s.z) > APART) continue;
          // The higher one stays; on a tie, the one in the smaller cell.
          if (o.score > s.score || (o.score === s.score && (di < 0 || (di === 0 && dj < 0))))
            stays = false;
        }
      }
      if (stays) v = { id: k, x: s.x, z: s.z };
    }
    kept.set(k, v);
    return v;
  };

  const near = (x: number, z: number): Volcano | null => {
    const i0 = Math.floor((x - VOLCANO_R) / CELL);
    const i1 = Math.floor((x + VOLCANO_R) / CELL);
    const j0 = Math.floor((z - VOLCANO_R) / CELL);
    const j1 = Math.floor((z + VOLCANO_R) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const v = keptIn(i, j);
        if (v && Math.hypot(v.x - x, v.z - z) < VOLCANO_R) return v;
      }
    }
    return null;
  };

  const around = (x: number, z: number, r: number): Volcano[] => {
    const out: Volcano[] = [];
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const v = keptIn(i, j);
        if (v && Math.abs(v.x - x) <= r && Math.abs(v.z - z) <= r) out.push(v);
      }
    }
    return out;
  };

  return { near, around };
}

/** One eruption cycle of a volcano, in seconds of world time. */
export const ERUPT_EVERY = 150;
/** How long an eruption lasts. */
export const ERUPT_FOR = 36;

/**
 * How strong a volcano's eruption is at a world time: 0 at rest, rising to 1 in a few seconds,
 * holding, then dying down. Each volcano has its own offset, so they do not erupt together.
 */
export function eruption(v: Volcano, time: number): number {
  const offset = (Math.imul(v.id, 2654435761) >>> 0) % ERUPT_EVERY;
  const t = (((time + offset) % ERUPT_EVERY) + ERUPT_EVERY) % ERUPT_EVERY;
  if (t >= ERUPT_FOR) return 0;
  const rise = Math.min(1, t / 4);
  const fall = Math.min(1, (ERUPT_FOR - t) / 8);
  return Math.min(rise, fall);
}

/** Seconds since the current eruption began, or -1 at rest. */
export function eruptionAge(v: Volcano, time: number): number {
  const offset = (Math.imul(v.id, 2654435761) >>> 0) % ERUPT_EVERY;
  const t = (((time + offset) % ERUPT_EVERY) + ERUPT_EVERY) % ERUPT_EVERY;
  return t < ERUPT_FOR ? t : -1;
}
