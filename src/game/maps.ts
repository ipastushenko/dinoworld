import type { GameState } from '@/game/types';
import { fallenSide, type Building } from '@/game/world3d/chunk';
import { msg, type TextKey } from '@/i18n/msg';

/**
 * Tom's maps: the expedition's map-maker left a map with a note on the wall of every old
 * station and lost lab. Whatever map the explorer reads first holds the next note, so they
 * are read in order; `maps` keeps, for each note read, the map it came from.
 */
export const MAP_NOTES = 24;

export type Maps = Readonly<Record<number, string>>;

export interface MapSpot {
  id: string;
  /** Where to stand to read it (on the floor, in front of the wall). */
  x: number;
  z: number;
  /** The point on the wall where the map hangs, and the wall's side (-1 left, 1 right). */
  wallX: number;
  side: -1 | 1;
}

/** Inner face of the side walls (they are 0.3 m thick). */
const WALL = 0.3;

/**
 * The side wall the map hangs on: in a station the wall of the room with the door (left), in a
 * lab the right one; never a wall whose front half fell in.
 */
export function mapSide(b: Building): -1 | 1 {
  const want: -1 | 1 = b.kind === 'center' ? -1 : 1;
  return b.decay === 'half' && fallenSide(b.id) === want ? (-want as -1 | 1) : want;
}

/** Where Tom's map hangs in a building: on a side wall near the door (stations and labs). */
export function mapOf(b: Building): MapSpot | null {
  if (b.kind === 'house') return null;
  const side = mapSide(b);
  const front = b.z + (b.doorSide * b.d) / 2;
  const z = front - b.doorSide * (b.kind === 'center' ? 1.8 : 1.5);
  const wallX = b.x + side * (b.w / 2 - WALL);
  return { id: `${b.id}/m`, x: wallX - side * 1.1, z, wallX, side };
}

export const mapsRead = (maps: Maps): number => Object.keys(maps).length;

/** The note a map gave, if it gave one. */
export function noteOf(maps: Maps, id: string): number | null {
  for (const [n, from] of Object.entries(maps)) if (from === id) return Number(n);
  return null;
}

/** The next note to read, or null when all are read. */
export function nextNote(maps: Maps): number | null {
  for (let n = 1; n <= MAP_NOTES; n++) if (!maps[n]) return n;
  return null;
}

export const noteTitle = (n: number) => `map.title.${n}` as TextKey;
export const noteText = (n: number) => `map.text.${n}` as TextKey;

/** E at a map: its note goes into the backpack (or a reminder that it is there). */
export function readMap(state: GameState, id: string): GameState {
  const maps = state.maps;
  const had = noteOf(maps, id);
  if (had !== null)
    return { ...state, message: msg('msg.map.again', { title: msg(noteTitle(had)) }) };
  const n = nextNote(maps);
  if (n === null) return { ...state, message: msg('msg.map.done', { total: MAP_NOTES }) };
  const next = { ...maps, [n]: id };
  return {
    ...state,
    maps: next,
    message:
      mapsRead(next) === MAP_NOTES
        ? msg('msg.map.done', { total: MAP_NOTES })
        : msg('msg.map.found', { n, total: MAP_NOTES, title: msg(noteTitle(n)) }),
  };
}
