import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';

export type FarmKind =
  | 'penPlants'
  | 'penMeat'
  | 'penPool'
  | 'garden'
  | 'trough'
  | 'playground'
  | 'incubator'
  | 'pond'
  | 'tree'
  | 'flowers'
  | 'lantern'
  | 'fountain'
  | 'statue'
  | 'arch'
  | 'dinoFountain'
  | 'path'
  | 'kassa'
  | 'tower'
  | 'lab'
  /** Waters every pen near it (no trough to put in each). */
  | 'pump'
  /** Tops up the feeders of pens near it from the barn by itself. */
  | 'autoFeeder';

export interface Cost {
  coins: number;
  planks: number;
  metal: number;
}

export interface FarmItem {
  kind: FarmKind;
  emoji: string;
  /** Size in grid cells (before turning). */
  w: number;
  d: number;
  cost: Cost;
  /** Farm stars needed before it can be built. */
  stars: number;
  /** Something you cannot walk through. */
  solid: boolean;
  /** Belongs inside a pen (water, toys): it may stand on a pen's ground. */
  inPen: boolean;
  /** Decoration: makes pens nearby prettier. */
  beauty: number;
}

/** Grand decorations (a statue, an arch, the dino fountain) let pens nearby be happier still. */
export const GRAND_BEAUTY = 3;

const cost = (coins: number, planks: number, metal: number): Cost => ({ coins, planks, metal });

export const FARM_ITEMS: FarmItem[] = [
  {
    kind: 'penPlants',
    emoji: '🌿',
    w: 5,
    d: 5,
    cost: cost(10, 8, 0),
    stars: 0,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'garden',
    emoji: '🥕',
    w: 3,
    d: 2,
    cost: cost(0, 3, 0),
    stars: 0,
    solid: false,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'trough',
    emoji: '💧',
    w: 1,
    d: 2,
    cost: cost(0, 2, 1),
    stars: 0,
    solid: true,
    inPen: true,
    beauty: 0,
  },
  {
    kind: 'tree',
    emoji: '🌳',
    w: 1,
    d: 1,
    cost: cost(2, 0, 0),
    stars: 0,
    solid: true,
    inPen: false,
    beauty: 1,
  },
  {
    kind: 'flowers',
    emoji: '🌸',
    w: 1,
    d: 1,
    cost: cost(2, 0, 0),
    stars: 0,
    solid: false,
    inPen: false,
    beauty: 1,
  },
  {
    kind: 'penMeat',
    emoji: '🥩',
    w: 5,
    d: 5,
    cost: cost(15, 6, 4),
    stars: 1,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'playground',
    emoji: '🎾',
    w: 2,
    d: 2,
    cost: cost(0, 4, 1),
    stars: 1,
    solid: false,
    inPen: true,
    beauty: 0,
  },
  {
    kind: 'incubator',
    emoji: '🥚',
    w: 2,
    d: 2,
    cost: cost(12, 4, 3),
    stars: 1,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'lantern',
    emoji: '🏮',
    w: 1,
    d: 1,
    cost: cost(0, 0, 2),
    stars: 1,
    solid: true,
    inPen: false,
    beauty: 1,
  },
  {
    kind: 'path',
    emoji: '🟫',
    w: 1,
    d: 1,
    cost: cost(0, 1, 0),
    stars: 1,
    solid: false,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'kassa',
    emoji: '🎟️',
    w: 2,
    d: 2,
    cost: cost(15, 6, 2),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'penPool',
    emoji: '🌊',
    w: 5,
    d: 5,
    cost: cost(20, 4, 6),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'pond',
    emoji: '🐟',
    w: 4,
    d: 3,
    cost: cost(15, 2, 2),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 1,
  },
  {
    kind: 'fountain',
    emoji: '⛲',
    w: 2,
    d: 2,
    cost: cost(20, 0, 4),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 2,
  },
  {
    kind: 'statue',
    emoji: '🗿',
    w: 2,
    d: 2,
    cost: cost(90, 0, 8),
    stars: 3,
    solid: true,
    inPen: false,
    beauty: 3,
  },
  {
    kind: 'arch',
    emoji: '🌈',
    w: 3,
    d: 1,
    cost: cost(140, 10, 10),
    stars: 4,
    solid: false,
    inPen: false,
    beauty: 3,
  },
  {
    kind: 'dinoFountain',
    emoji: '🦕',
    w: 3,
    d: 3,
    cost: cost(220, 0, 16),
    stars: 5,
    solid: true,
    inPen: false,
    beauty: 4,
  },
  {
    kind: 'tower',
    emoji: '🗼',
    w: 2,
    d: 2,
    cost: cost(20, 12, 6),
    stars: 3,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'lab',
    emoji: '🧪',
    w: 3,
    d: 3,
    cost: cost(30, 10, 8),
    stars: 3,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'pump',
    emoji: '🚰',
    w: 2,
    d: 2,
    cost: cost(25, 4, 3),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'autoFeeder',
    emoji: '🧺',
    w: 2,
    d: 2,
    cost: cost(40, 6, 4),
    stars: 3,
    solid: true,
    inPen: false,
    beauty: 0,
  },
];

export const ITEM: Record<FarmKind, FarmItem> = Object.fromEntries(
  FARM_ITEMS.map((i) => [i.kind, i]),
) as Record<FarmKind, FarmItem>;

export const isPen = (kind: FarmKind) =>
  kind === 'penPlants' || kind === 'penMeat' || kind === 'penPool';

/** Which pen a dinosaur lives in: sea reptiles in a pool, others by what they eat. */
export function penFor(species: Species): FarmKind {
  const info = SPECIES[species];
  if (info.water) return 'penPool';
  return info.diet === 'plants' ? 'penPlants' : 'penMeat';
}

/** The food sign of a pen. */
export const PEN_EMOJI: Partial<Record<FarmKind, string>> = {
  penPlants: '🌿',
  penMeat: '🥩',
  penPool: '🌊',
};

export const PEN_CAPACITY = 3;
/** Babies in one pen at most: the last place is kept for a grown-up. */
export const BABIES_PER_PEN = 2;

export function costText(c: Cost): string {
  const parts = [
    c.coins > 0 ? `🪙${c.coins}` : '',
    c.planks > 0 ? `🪵${c.planks}` : '',
    c.metal > 0 ? `🔩${c.metal}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '🆓';
}

/** The tabs of the build bar: a few buildings each, so they all fit on the screen. */
export type FarmGroup = 'pens' | 'care' | 'beauty' | 'grand' | 'special';

export const FARM_GROUPS: { group: FarmGroup; emoji: string }[] = [
  { group: 'pens', emoji: '🏡' },
  { group: 'care', emoji: '🥕' },
  { group: 'beauty', emoji: '🌸' },
  { group: 'grand', emoji: '👑' },
  { group: 'special', emoji: '⭐' },
];

const GROUP_OF: Record<FarmKind, FarmGroup> = {
  penPlants: 'pens',
  penMeat: 'pens',
  penPool: 'pens',
  garden: 'care',
  trough: 'care',
  playground: 'care',
  pond: 'care',
  pump: 'care',
  autoFeeder: 'special',
  tree: 'beauty',
  flowers: 'beauty',
  path: 'beauty',
  lantern: 'beauty',
  fountain: 'beauty',
  statue: 'grand',
  arch: 'grand',
  dinoFountain: 'grand',
  incubator: 'special',
  kassa: 'special',
  tower: 'special',
  lab: 'special',
};

export const groupOf = (kind: FarmKind): FarmGroup => GROUP_OF[kind];

/** The buildings on one tab, the ones that open first at the front. */
export function itemsIn(group: FarmGroup): FarmItem[] {
  return FARM_ITEMS.filter((i) => GROUP_OF[i.kind] === group).sort((a, b) => a.stars - b.stars);
}
