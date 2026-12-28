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
  'dig',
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
