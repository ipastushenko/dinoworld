import type { TextKey } from '@/i18n/msg';

/** The groups of signs on the big map that can be switched off, and which are off now. */
export const MAP_GROUPS = [
  'home',
  'farm',
  'museum',
  'dark',
  'camp',
  'ruin',
  'lab',
  'mystery',
  'portal',
  'dig',
  'mine',
  'page',
  'goal',
  'mark',
] as const;
export type MapGroup = (typeof MAP_GROUPS)[number];

const KEY = 'dinoworld.mapHidden';

/** The groups switched off, as last left (kept in the browser, not in the saved game). */
export function loadHidden(store: Pick<Storage, 'getItem'> | null): MapGroup[] {
  try {
    const raw: unknown = JSON.parse(store?.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return MAP_GROUPS.filter((g) => raw.includes(g));
  } catch {
    return [];
  }
}

export function saveHidden(store: Pick<Storage, 'setItem'> | null, hidden: readonly MapGroup[]) {
  try {
    store?.setItem(KEY, JSON.stringify(hidden));
  } catch {
    // A full or closed store: the choice lasts until the page closes.
  }
}

/** Switches a group on or off. */
export const toggleGroup = (hidden: readonly MapGroup[], g: MapGroup): MapGroup[] =>
  hidden.includes(g) ? hidden.filter((x) => x !== g) : [...hidden, g];

/** Always on, on both maps: the way home and where to go next (without them one gets lost). */
export const LOCKED: readonly MapGroup[] = ['home', 'goal'];

/** Whether signs of this group show. */
export const shown = (hidden: readonly MapGroup[], g: MapGroup): boolean =>
  LOCKED.includes(g) || !hidden.includes(g);

/** The groups the minimap draws, in the order the 🔍 lens lists them. */
export const LENS_GROUPS: readonly MapGroup[] = [
  'home',
  'goal',
  'farm',
  'dark',
  'camp',
  'lab',
  'mystery',
  'portal',
  'dig',
  'mine',
  'page',
  'mark',
];

/** "Only the main ones": every group off but the locked ones. */
export const ONLY_MAIN: readonly MapGroup[] = MAP_GROUPS.filter((g) => !LOCKED.includes(g));

/** Far signs of the open groups that the minimap keeps on its edge, nearest first. */
export const EDGE_EXTRA = 3;

/**
 * What the minimap draws: signs inside it, as the lens allows; on its edge the locked ones
 * always and of the others only the EDGE_EXTRA nearest, so the ring does not fill up.
 */
export function minimapSigns<S extends { group: MapGroup; far: boolean; d: number }>(
  list: readonly S[],
  hidden: readonly MapGroup[],
): S[] {
  const open = list.filter((s) => shown(hidden, s.group));
  const edge = open
    .filter((s) => s.far && !LOCKED.includes(s.group))
    .sort((a, b) => a.d - b.d)
    .slice(0, EDGE_EXTRA);
  return open.filter((s) => !s.far || LOCKED.includes(s.group) || edge.includes(s));
}

// The choice, shared by the minimap, its lens and the big map while the game runs.
let current: MapGroup[] | null = null;
const listeners = new Set<() => void>();

const store = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

/** The groups switched off now. */
export function getHidden(): readonly MapGroup[] {
  current ??= loadHidden(store());
  return current;
}

/** Switches groups off (and the rest on), keeps the choice and tells both maps. */
export function setHidden(next: readonly MapGroup[]) {
  current = MAP_GROUPS.filter((g) => next.includes(g) && !LOCKED.includes(g));
  saveHidden(store(), current);
  for (const f of listeners) f();
}

export function onHidden(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

/** The signs of the big map's legend and the lens: sign, name, and the group it switches. */
export const LEGEND: readonly [string, TextKey, MapGroup | null][] = [
  ['🔺', 'ui.bigMap.you', null],
  ['🏕️', 'ui.bigMap.home', 'home'],
  ['🌾', 'ui.bigMap.farm', 'farm'],
  ['🏛️', 'ui.bigMap.museum', 'museum'],
  ['🏯', 'ui.bigMap.dark', 'dark'],
  ['⛺', 'ui.bigMap.camp', 'camp'],
  ['🏚️', 'ui.bigMap.ruin', 'ruin'],
  ['🧪', 'ui.bigMap.lab', 'lab'],
  ['🗿🦴🪺🎒', 'ui.bigMap.mystery', 'mystery'],
  ['🌀', 'ui.bigMap.portal', 'portal'],
  ['⛏️', 'ui.bigMap.dig', 'dig'],
  ['⚒️', 'ui.bigMap.mine', 'mine'],
  ['📖', 'ui.bigMap.page', 'page'],
  ['🎯', 'ui.bigMap.goal', 'goal'],
  ['📍⭐❤️', 'ui.bigMap.mark', 'mark'],
  ['✓', 'ui.bigMap.done', null],
];
