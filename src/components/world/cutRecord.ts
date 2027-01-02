import { Matrix4, Vector3 } from 'three';

/**
 * Trees cut with the axe, as the plant stream sees them (plantStream.ts): by the trunk's spot, when
 * it was cut and which way it falls. Filled each frame by CutTrees.tsx from the game's record.
 *
 * A cut tree stands while the axe swings, then falls (turning over at its foot, faster and
 * faster), lies a moment and is gone; a stump is left (CutTrees draws it) and, after the first
 * of its three days, a sapling grows back to the full tree.
 */

export interface CutInfo {
  at: number;
  /** The way it falls (as the hero's angle: 0 is +z). */
  dir: number;
}

/** Seconds of the axe, of the fall, and of lying on the ground before it is gone. */
export const SWING = 1.6;
export const FALL = 1.4;
export const LIE = 0.8;
/** The share of the three days a stump stands alone, before the sapling shows. */
export const STUMP_SHARE = 0.33;

export const cutTrees = {
  /** Trunk spot (see spotKey) → the cut. */
  byKey: new Map<number, CutInfo>(),
  /** The game's clock now, and how long a tree takes to grow back. */
  now: 0,
  regrow: 1,
  /** True while some tree is falling: the plants are gathered every frame then. */
  falling: false,
};

/** A number key for a trunk's spot (quarter metres), the same from the rules and the plants. */
export const spotKey = (x: number, z: number) => Math.round(x * 4) * 1_000_003 + Math.round(z * 4);

const m = new Matrix4();
const t = new Matrix4();
const r = new Matrix4();
const axis = new Vector3();

const ease = (u: number) => u * u;
/** The turning and scaling numbers of a 4×4 matrix. */
const BASIS = [0, 1, 2, 4, 5, 6, 8, 9, 10];

/**
 * Writes a cut tree's matrix as it is drawn now (16 numbers at `to` in `out`): as it stands,
 * turned over at its foot while it falls, or a sapling's size while it grows back. False when
 * it is not drawn at all (lying gone, or only the stump).
 */
export function cutMatrix(
  info: CutInfo,
  x: number,
  y: number,
  z: number,
  src: ArrayLike<number>,
  from: number,
  out: { [k: number]: number; length: number },
  to: number,
): boolean {
  const age = cutTrees.now - info.at;
  if (age < SWING) return copy(src, from, out, to, 1, x, y, z);
  if (age < SWING + FALL + LIE) {
    const u = Math.min(1, (age - SWING) / FALL);
    const angle = ease(u) * Math.PI * 0.49;
    axis.set(Math.cos(info.dir), 0, -Math.sin(info.dir));
    m.fromArray(src, from);
    t.makeTranslation(-x, -y, -z);
    m.premultiply(t);
    r.makeRotationAxis(axis, angle);
    m.premultiply(r);
    t.makeTranslation(x, y, z);
    m.premultiply(t);
    const e = m.elements;
    for (let c = 0; c < 16; c++) out[to + c] = e[c] ?? 0;
    return true;
  }
  const grown = age / cutTrees.regrow;
  if (grown < STUMP_SHARE) return false;
  const s = 0.15 + 0.85 * Math.min(1, (grown - STUMP_SHARE) / (1 - STUMP_SHARE));
  return copy(src, from, out, to, s, x, y, z);
}

function copy(
  src: ArrayLike<number>,
  from: number,
  out: { [k: number]: number; length: number },
  to: number,
  s: number,
  x: number,
  y: number,
  z: number,
): boolean {
  for (let c = 0; c < 16; c++) out[to + c] = src[from + c] ?? 0;
  if (s !== 1) {
    for (const c of BASIS) out[to + c] = (out[to + c] ?? 0) * s;
    // Shrunk round the trunk's foot (the part's own lift shrinks with it).
    out[to + 12] = x + ((out[to + 12] ?? x) - x) * s;
    out[to + 13] = y + ((out[to + 13] ?? y) - y) * s;
    out[to + 14] = z + ((out[to + 14] ?? z) - z) * s;
  }
  return true;
}
