import { isAdult } from '@/game/nest';
import type { GameState } from '@/game/types';
import type { TextKey } from '@/i18n/msg';

export type InventoryProps = Pick<
  GameState,
  'coins' | 'food' | 'veg' | 'feasts' | 'darts' | 'eggs' | 'dinos' | 'planks' | 'metal'
>;

export type BagItemId =
  'coins' | 'food' | 'veg' | 'feasts' | 'darts' | 'planks' | 'metal' | 'eggs' | 'babies' | 'adults';

export interface BagItem {
  id: BagItemId;
  emoji: string;
  n: number;
  /** Shown on the top bar even at zero. */
  always: boolean;
  name: TextKey;
  about: TextKey;
}

/** Everything the explorer carries, in the order of the top bar. */
export function bagItems(s: InventoryProps): BagItem[] {
  const adults = s.dinos.filter(isAdult).length;
  const item = (id: BagItemId, emoji: string, n: number, always = false): BagItem => ({
    id,
    emoji,
    n,
    always,
    name: `ui.inv.${id}`,
    about: `ui.bag.${id}`,
  });
  return [
    item('coins', '🪙', s.coins, true),
    item('food', '🍖', s.food),
    item('veg', '🥕', s.veg),
    item('feasts', '🥩', s.feasts),
    item('darts', '💉', s.darts, true),
    item('planks', '🪵', s.planks),
    item('metal', '🔩', s.metal),
    item('eggs', '🥚', s.eggs.length),
    item('babies', '🐣', s.dinos.length - adults),
    item('adults', '💪', adults),
  ];
}
