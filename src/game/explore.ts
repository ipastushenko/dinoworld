/**
 * The big map: where the explorer has been (fog lifts there), what was found on the way (old
 * ruins, diary pages lying around), and the explorer's own marks.
 *
 * The valley has no end, and neither has the map. Explored ground is kept in blocks of
 * 128×128 cells of 40 m (5 km across), each a hex string of bits so the save stays small. The
 * block around home ("0,0") is `explored` (as in every older save); the blocks further away
 * live in `exploredFar` by their "i,j" and appear only once the explorer walks there.
 */
import type { GameState } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import { msg } from '@/i18n/msg';

export const EXPLORE_CELL = 40;
export const EXPLORE_GRID = 128;
/** One block of explored cells, in metres. */
export const EXPLORE_BLOCK = EXPLORE_CELL * EXPLORE_GRID;
/** Half the block around home, in metres (it is centred on home, 0,0). */
export const EXPLORE_HALF = EXPLORE_BLOCK / 2;
/** The fog lifts this far around the hero. */
export const REVEAL = 70;
const HEX = (EXPLORE_GRID * EXPLORE_GRID) / 4;
export const HOME_BLOCK = '0,0';

export const MARK_ICONS = ['📍', '⭐', '❤️', '🥚', '🦖', '⚠️'] as const;
export type MarkIcon = (typeof MARK_ICONS)[number];
export const MAX_MARKS = 12;

export interface MapMark extends Vec2 {
  id: number;
  icon: MarkIcon;
}

/** Something seen on the way, drawn on the big map. */
export interface MapSeen extends Vec2 {
  kind: 'ruin' | 'page' | 'portal';
}

/** The explored blocks away from home, by "i,j". */
export type FarExplored = Readonly<Record<string, string>>;

export const noneExplored = () => '0'.repeat(HEX);

/** The block a spot is in, and the cell inside it. */
function locate(x: number, z: number): { key: string; n: number } {
  const gx = Math.floor((x + EXPLORE_HALF) / EXPLORE_CELL);
  const gz = Math.floor((z + EXPLORE_HALF) / EXPLORE_CELL);
  const bi = Math.floor(gx / EXPLORE_GRID);
  const bj = Math.floor(gz / EXPLORE_GRID);
  const i = gx - bi * EXPLORE_GRID;
  const j = gz - bj * EXPLORE_GRID;
  return { key: `${bi},${bj}`, n: j * EXPLORE_GRID + i };
}

/** The south-west corner of a block, in metres. */
export function blockCorner(key: string): Vec2 {
  const [bi = 0, bj = 0] = key.split(',').map(Number);
  return { x: bi * EXPLORE_BLOCK - EXPLORE_HALF, z: bj * EXPLORE_BLOCK - EXPLORE_HALF };
}

/** The bits of one block ('' when nothing there is explored). */
export function blockBits(home: string, far: FarExplored, key: string): string {
  return key === HOME_BLOCK ? home : (far[key] ?? '');
}

export function bit(bits: string, n: number): boolean {
  if (bits.length !== HEX) return false;
  const digit = parseInt(bits.charAt(n >> 2) || '0', 16);
  return ((digit >> (n & 3)) & 1) === 1;
}

/** Has the explorer been near this spot? */
export function isExplored(home: string, x: number, z: number, far: FarExplored = {}): boolean {
  const { key, n } = locate(x, z);
  return bit(blockBits(home, far, key), n);
}

/** The fog lifted around a spot (the same strings when nothing new was seen). */
export function reveal(
  home: string,
  far: FarExplored,
  x: number,
  z: number,
  r = REVEAL,
): { home: string; far: FarExplored } {
  const fresh = new Map<string, Set<number>>();
  for (let dz = -r; dz <= r; dz += EXPLORE_CELL / 2)
    for (let dx = -r; dx <= r; dx += EXPLORE_CELL / 2) {
      if (dx * dx + dz * dz > r * r) continue;
      const { key, n } = locate(x + dx, z + dz);
      if (bit(blockBits(home, far, key), n)) continue;
      const set = fresh.get(key) ?? new Set<number>();
      set.add(n);
      fresh.set(key, set);
    }
  if (fresh.size === 0) return { home, far };
  let nextFar: Record<string, string> | null = null;
  let nextHome = home;
  for (const [key, cells] of fresh) {
    const was = blockBits(home, far, key);
    const digits = (was.length === HEX ? was : noneExplored()).split('');
    for (const n of cells) {
      const k = n >> 2;
      digits[k] = (parseInt(digits[k] ?? '0', 16) | (1 << (n & 3))).toString(16);
    }
    if (key === HOME_BLOCK) nextHome = digits.join('');
    else {
      nextFar ??= { ...far };
      nextFar[key] = digits.join('');
    }
  }
  return { home: nextHome, far: nextFar ?? far };
}

function countBits(bits: string): number {
  let n = 0;
  for (const ch of bits) {
    let d = parseInt(ch, 16);
    while (d) {
      n += d & 1;
      d >>= 1;
    }
  }
  return n;
}

/** How much of the land around home (its own block) is explored, 0…1. */
export function exploredShare(explored: string): number {
  if (explored.length !== HEX) return 0;
  return countBits(explored) / (EXPLORE_GRID * EXPLORE_GRID);
}

/** Every block with something explored in it. */
export function exploredBlocks(home: string, far: FarExplored): string[] {
  const keys = Object.keys(far).filter((k) => far[k]?.length === HEX && /[1-9a-f]/.test(far[k]));
  return /[1-9a-f]/.test(home) && home.length === HEX ? [HOME_BLOCK, ...keys] : keys;
}

/** How far the explored land reaches from home, in metres (at least one cell). */
export function exploredReach(home: string, far: FarExplored): number {
  let reach = EXPLORE_CELL;
  for (const key of exploredBlocks(home, far)) {
    const bits = blockBits(home, far, key);
    const c = blockCorner(key);
    for (let k = 0; k < HEX; k++) {
      const d = parseInt(bits.charAt(k), 16);
      if (!d) continue;
      for (let b = 0; b < 4; b++) {
        if (!((d >> b) & 1)) continue;
        const n = k * 4 + b;
        const x = c.x + ((n % EXPLORE_GRID) + 0.5) * EXPLORE_CELL;
        const z = c.z + (Math.floor(n / EXPLORE_GRID) + 0.5) * EXPLORE_CELL;
        reach = Math.max(reach, Math.abs(x), Math.abs(z));
      }
    }
  }
  return reach;
}

/** The hero walked: lift the fog and remember what was seen. */
export function explore(
  state: GameState,
  at: Vec2,
  seen: readonly (MapSeen & { id: string })[],
): GameState {
  const { home, far } = reveal(state.explored, state.exploredFar, at.x, at.z);
  const fresh = seen.filter((s) => !(s.id in state.mapSeen));
  if (home === state.explored && far === state.exploredFar && fresh.length === 0) return state;
  const mapSeen = { ...state.mapSeen };
  for (const { id, kind, x, z } of fresh)
    mapSeen[id] = { kind, x: Math.round(x), z: Math.round(z) };
  return { ...state, explored: home, exploredFar: far, mapSeen };
}

export function addMark(state: GameState, at: Vec2, icon: MarkIcon): GameState {
  if (state.marks.length >= MAX_MARKS)
    return { ...state, message: msg('msg.mark.full', { n: MAX_MARKS }) };
  const mark: MapMark = { id: state.nextId, icon, x: Math.round(at.x), z: Math.round(at.z) };
  return { ...state, marks: [...state.marks, mark], nextId: state.nextId + 1 };
}

export function removeMark(state: GameState, id: number): GameState {
  return { ...state, marks: state.marks.filter((m) => m.id !== id) };
}
