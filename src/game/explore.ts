/**
 * The big map: where the explorer has been (fog lifts there), what was found on the way (old
 * ruins, diary pages lying around), and the explorer's own marks.
 *
 * Explored ground is a grid of 40 m cells over the land around home (5 km across since the
 * biomes grew in v12), kept as a hex string of bits so the save stays small. A string of the
 * old smaller grid is a world that has since changed: it counts as nothing explored yet.
 */
import type { GameState } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import { msg } from '@/i18n/msg';

export const EXPLORE_CELL = 40;
export const EXPLORE_GRID = 128;
/** Half the explored square, in metres (the grid is centred on home, 0,0). */
export const EXPLORE_HALF = (EXPLORE_CELL * EXPLORE_GRID) / 2;
/** The fog lifts this far around the hero. */
export const REVEAL = 70;
const HEX = (EXPLORE_GRID * EXPLORE_GRID) / 4;

export const MARK_ICONS = ['📍', '⭐', '❤️', '🥚', '🦖', '⚠️'] as const;
export type MarkIcon = (typeof MARK_ICONS)[number];
export const MAX_MARKS = 12;

export interface MapMark extends Vec2 {
  id: number;
  icon: MarkIcon;
}

/** Something seen on the way, drawn on the big map. */
export interface MapSeen extends Vec2 {
  kind: 'ruin' | 'page';
}

export const noneExplored = () => '0'.repeat(HEX);

const cellIndex = (x: number, z: number): number | null => {
  const i = Math.floor((x + EXPLORE_HALF) / EXPLORE_CELL);
  const j = Math.floor((z + EXPLORE_HALF) / EXPLORE_CELL);
  if (i < 0 || j < 0 || i >= EXPLORE_GRID || j >= EXPLORE_GRID) return null;
  return j * EXPLORE_GRID + i;
};

function bit(explored: string, n: number): boolean {
  if (explored.length !== HEX) return false;
  const digit = parseInt(explored.charAt(n >> 2) || '0', 16);
  return ((digit >> (n & 3)) & 1) === 1;
}

/** Has the explorer been near this spot? Far outside the grid everything stays in fog. */
export function isExplored(explored: string, x: number, z: number): boolean {
  const n = cellIndex(x, z);
  return n !== null && bit(explored, n);
}

/** The cells (by index) within `r` of a spot. */
function cellsAround(x: number, z: number, r: number): number[] {
  const out: number[] = [];
  for (let dz = -r; dz <= r; dz += EXPLORE_CELL / 2)
    for (let dx = -r; dx <= r; dx += EXPLORE_CELL / 2) {
      if (dx * dx + dz * dz > r * r) continue;
      const n = cellIndex(x + dx, z + dz);
      if (n !== null && !out.includes(n)) out.push(n);
    }
  return out;
}

/** The fog lifted around a spot (the same string when nothing new was seen). */
export function reveal(explored: string, x: number, z: number, r = REVEAL): string {
  const fresh = cellsAround(x, z, r).filter((n) => !bit(explored, n));
  if (fresh.length === 0) return explored;
  const digits = (explored.length === HEX ? explored : noneExplored()).split('');
  for (const n of fresh) {
    const k = n >> 2;
    digits[k] = (parseInt(digits[k] ?? '0', 16) | (1 << (n & 3))).toString(16);
  }
  return digits.join('');
}

export function exploredShare(explored: string): number {
  if (explored.length !== HEX) return 0;
  let n = 0;
  for (const ch of explored) {
    let d = parseInt(ch, 16);
    while (d) {
      n += d & 1;
      d >>= 1;
    }
  }
  return n / (EXPLORE_GRID * EXPLORE_GRID);
}

/** The hero walked: lift the fog and remember what was seen. */
export function explore(
  state: GameState,
  at: Vec2,
  seen: readonly (MapSeen & { id: string })[],
): GameState {
  const explored = reveal(state.explored, at.x, at.z);
  const fresh = seen.filter((s) => !(s.id in state.mapSeen));
  if (explored === state.explored && fresh.length === 0) return state;
  const mapSeen = { ...state.mapSeen };
  for (const { id, kind, x, z } of fresh)
    mapSeen[id] = { kind, x: Math.round(x), z: Math.round(z) };
  return { ...state, explored, mapSeen };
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
