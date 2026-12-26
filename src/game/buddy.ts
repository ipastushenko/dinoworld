/**
 * A buddy: a small farm dinosaur (a baby, or a grown-up no bigger than a raptor) that walks
 * along with the hero. Every now and then it sniffs out a crate, a diary page or a mystery
 * place nearby (a 🐾 on the compass), it is glad to meet its own kind, and it grows when the
 * hero feeds it. While the hero rides, it waits on the farm.
 */
import { feederFood } from '@/game/farm/farm';
import { isAdult } from '@/game/nest';
import { MEALS_TO_GROW, SPECIES } from '@/game/species';
import type { Dino, GameState } from '@/game/types';
import { msg } from '@/i18n/msg';

/** The biggest grown-up that can come along (a raptor is 0.85, an iguanodon 1.3). */
export const BUDDY_MAX_SIZE = 1.3;
/** Seconds between two sniffs. */
export const SNIFF_SECONDS = 40;
/** How far it can smell. */
export const SNIFF_REACH = 60;
/** It stays this close to the hero (and comes running from farther). */
export const BUDDY_NEAR = 6;

export type SniffWhat = 'crate' | 'page' | 'place';
export const SNIFF_ICON: Record<SniffWhat, string> = { crate: '📦', page: '📖', place: '❓' };

/** Why this dinosaur cannot come along, or null if it can. */
export function noBuddyReason(d: Dino): 'water' | 'big' | 'pen' | null {
  const info = SPECIES[d.species];
  if (info.water || info.flies) return 'water';
  if (d.pen === null) return 'pen';
  if (isAdult(d) && info.size > BUDDY_MAX_SIZE) return 'big';
  return null;
}

export const canBuddy = (d: Dino) => noBuddyReason(d) === null;

/** The buddy walking with the hero now (not while the hero rides). */
export function walkingBuddy(state: Pick<GameState, 'buddy' | 'dinos' | 'riding'>): Dino | null {
  if (state.buddy === null || state.riding !== null) return null;
  return state.dinos.find((d) => d.id === state.buddy) ?? null;
}

/** "Take along" / "Back to the farm" from the dinosaur's card. */
export function toggleBuddy(state: GameState, id: number): GameState {
  if (state.buddy === id)
    return {
      ...state,
      buddy: null,
      sniff: null,
      message: msg('msg.buddy.home', { species: speciesOf(state, id) }),
    };
  const d = state.dinos.find((x) => x.id === id);
  if (!d || !canBuddy(d)) return state;
  return { ...state, buddy: id, message: msg('msg.buddy.along', { species: d.species }) };
}

const speciesOf = (state: GameState, id: number) =>
  state.dinos.find((d) => d.id === id)?.species ?? 'raptor';

/** Feeds the buddy from the barn: carrots or meat, as its pen eats. */
export function feedBuddy(state: GameState): GameState {
  const d = state.dinos.find((x) => x.id === state.buddy);
  const pen = state.farm.buildings.find((b) => b.id === d?.pen);
  if (!d || !pen) return state;
  const food = feederFood(pen.kind);
  if (state[food] <= 0)
    return { ...state, message: msg(food === 'veg' ? 'msg.buddy.noVeg' : 'msg.buddy.noFood') };
  const grew = !isAdult(d) && d.meals + 1 >= MEALS_TO_GROW;
  const dinos = state.dinos.map((x) =>
    x.id === d.id ? { ...x, fullness: 1, meals: Math.min(MEALS_TO_GROW, x.meals + 1) } : x,
  );
  return {
    ...state,
    dinos,
    [food]: state[food] - 1,
    message: msg(grew ? 'msg.buddy.grew' : 'msg.buddy.fed', {
      species: d.species,
      left: Math.max(0, MEALS_TO_GROW - d.meals - 1),
    }),
  };
}

/** The buddy smelled something (or the hero got there: `at` is null). */
export function buddySniff(
  state: GameState,
  at: { x: number; z: number; what: SniffWhat } | null,
): GameState {
  if (!at) return state.sniff ? { ...state, sniff: null } : state;
  const d = walkingBuddy(state);
  if (!d) return state;
  return {
    ...state,
    sniff: at,
    message: msg('msg.buddy.sniff', { species: d.species, what: SNIFF_ICON[at.what] }),
  };
}
