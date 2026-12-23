import type { Diet } from '@/game/species';

export type FarmKind =
  | 'penPlants'
  | 'penMeat'
  | 'garden'
  | 'trough'
  | 'playground'
  | 'incubator'
  | 'pond'
  | 'tree'
  | 'flowers'
  | 'lantern'
  | 'fountain'
  | 'path'
  | 'kassa';

export interface Cost {
  coins: number;
  planks: number;
  metal: number;
}

export interface FarmItem {
  kind: FarmKind;
  name: string;
  emoji: string;
  about: string;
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

const cost = (coins: number, planks: number, metal: number): Cost => ({ coins, planks, metal });

export const FARM_ITEMS: FarmItem[] = [
  {
    kind: 'penPlants',
    name: 'Загон для травоядных',
    emoji: '🌿',
    about: 'дом для 3 травоядных',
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
    name: 'Грядка',
    emoji: '🥕',
    about: 'растит морковку',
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
    name: 'Поилка',
    emoji: '💧',
    about: 'поставь в загон',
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
    name: 'Дерево',
    emoji: '🌳',
    about: 'красота рядом с загоном',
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
    name: 'Клумба',
    emoji: '🌸',
    about: 'красота рядом с загоном',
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
    name: 'Загон для хищников',
    emoji: '🥩',
    about: 'крепкий дом для 3 хищников',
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
    name: 'Игровая площадка',
    emoji: '🎾',
    about: 'поставь в загон',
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
    name: 'Инкубатор',
    emoji: '🥚',
    about: 'яйца вылупляются сами',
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
    name: 'Фонарь',
    emoji: '🏮',
    about: 'светит ночью',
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
    name: 'Дорожка',
    emoji: '🟫',
    about: 'по ней ходят посетители',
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
    name: 'Касса',
    emoji: '🎟️',
    about: 'приходят посетители и платят',
    w: 2,
    d: 2,
    cost: cost(15, 6, 2),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 0,
  },
  {
    kind: 'pond',
    name: 'Рыбный пруд',
    emoji: '🐟',
    about: 'рыба — еда хищникам',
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
    name: 'Фонтан',
    emoji: '⛲',
    about: 'очень красиво!',
    w: 2,
    d: 2,
    cost: cost(20, 0, 4),
    stars: 2,
    solid: true,
    inPen: false,
    beauty: 2,
  },
];

export const ITEM: Record<FarmKind, FarmItem> = Object.fromEntries(
  FARM_ITEMS.map((i) => [i.kind, i]),
) as Record<FarmKind, FarmItem>;

export const isPen = (kind: FarmKind) => kind === 'penPlants' || kind === 'penMeat';

/** Which pen a dinosaur with this diet lives in. */
export const penFor = (diet: Diet): FarmKind => (diet === 'plants' ? 'penPlants' : 'penMeat');

export const PEN_CAPACITY = 3;

export function costText(c: Cost): string {
  const parts = [
    c.coins > 0 ? `🪙${c.coins}` : '',
    c.planks > 0 ? `🪵${c.planks}` : '',
    c.metal > 0 ? `🔩${c.metal}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : 'бесплатно';
}
