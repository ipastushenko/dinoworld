/**
 * Each hall its own world: the colours of its stone, floor and ceiling, whether torches burn
 * on its walls, and what it is dressed in (museum/rooms/<hall>.ts).
 */
import type { RoomId } from '@/game/museumLayout';

import { duckbills } from './duckbills';
import { expedition } from './expedition';
import { fossils } from './fossils';
import { horned } from './horned';
import type { RoomKit } from './kit';
import { longnecks } from './longnecks';
import { neighbours } from './neighbours';
import { predators } from './predators';
import { sea } from './sea';
import { sky } from './sky';
import { small } from './small';

export interface Theme {
  wall: string;
  floor: string;
  ceiling: string;
  pedestal: string;
  /** Torches along the walls (a painted world all round needs fewer). */
  torches: 'all' | 'few' | 'none';
}

const MUSEUM: Theme = {
  wall: '#cfc3ad',
  floor: '#ffffff',
  ceiling: '#d8c8a8',
  pedestal: '#bdb19c',
  torches: 'all',
};

export const THEMES: Partial<Record<RoomId, Theme>> = {
  predators: {
    wall: '#5a3f38',
    floor: '#8a6656',
    ceiling: '#2e211e',
    pedestal: '#5a4840',
    torches: 'few',
  },
  longnecks: {
    wall: '#ece4d4',
    floor: '#ffffff',
    ceiling: '#e6dcc8',
    pedestal: '#d8ccb6',
    torches: 'none',
  },
  horned: {
    wall: '#c98b5a',
    floor: '#e0b58a',
    ceiling: '#9a6a44',
    pedestal: '#b88a5e',
    torches: 'few',
  },
  duckbills: {
    wall: '#7f8c6a',
    floor: '#a8b496',
    ceiling: '#4a5a3c',
    pedestal: '#8e9678',
    torches: 'few',
  },
  small: {
    wall: '#7e7052',
    floor: '#b8a888',
    ceiling: '#2c4226',
    pedestal: '#8a7a5a',
    torches: 'few',
  },
};

Object.assign(THEMES, {
  sky: {
    wall: '#d8dce0',
    floor: '#e8ecf0',
    ceiling: '#c8ccd0',
    pedestal: '#c8c8c0',
    torches: 'none',
  },
  sea: {
    wall: '#4a6a7a',
    floor: '#8ab0c0',
    ceiling: '#1e3a4a',
    pedestal: '#6a8a96',
    torches: 'none',
  },
  neighbours: {
    wall: '#8a7a5a',
    floor: '#b09a78',
    ceiling: '#5a4a34',
    pedestal: '#9a8a6a',
    torches: 'few',
  },
  fossils: {
    wall: '#a88a68',
    floor: '#d8c0a0',
    ceiling: '#5a3a22',
    pedestal: '#b0a088',
    torches: 'all',
  },
  expedition: {
    wall: '#8a6a5a',
    floor: '#c8a888',
    ceiling: '#2a2440',
    pedestal: '#a88a6a',
    torches: 'none',
  },
} satisfies Partial<Record<RoomId, Theme>>);

export const themeOf = (id: RoomId): Theme => THEMES[id] ?? MUSEUM;

const DRESS: Partial<Record<RoomId, (k: RoomKit) => void>> = {
  predators,
  longnecks,
  horned,
  duckbills,
  small,
  sky,
  sea,
  neighbours,
  fossils,
  expedition,
};

/** Dresses a hall in its own world (nothing for halls still plain). */
export function dressRoom(k: RoomKit) {
  DRESS[k.room.id]?.(k);
}
