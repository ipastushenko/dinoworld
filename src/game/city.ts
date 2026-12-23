import { addEgg } from '@/game/nest';
import { isGoodScore, type ActivePuzzle } from '@/game/puzzles';
import type { Rng } from '@/game/rng';
import type { GameState } from '@/game/types';
import { msg } from '@/i18n/msg';

export type ShopItemId = 'meat' | 'veg' | 'feast' | 'darts' | 'rareEgg';

export interface ShopItem {
  id: ShopItemId;
  emoji: string;
  price: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'meat', emoji: '🍖', price: 4 },
  { id: 'veg', emoji: '🥕', price: 3 },
  { id: 'feast', emoji: '🥩', price: 8 },
  { id: 'darts', emoji: '💉', price: 5 },
  { id: 'rareEgg', emoji: '🥚', price: 25 },
];

export const HOME_PRICE_FACTOR = 1;
export const PUZZLE_REWARD = { easy: 5, hard: 12 } as const;
export const PUZZLE_BONUS = 3;

export function priceOf(item: ShopItem, factor: number): number {
  return Math.ceil(item.price * factor);
}

export function buy(state: GameState, id: ShopItemId, factor: number, rng: Rng): GameState {
  const item = SHOP_ITEMS.find((i) => i.id === id);
  if (!item) return state;
  const price = priceOf(item, factor);
  if (state.coins < price) {
    return { ...state, message: msg('msg.shop.noCoins', { price }) };
  }
  const paid = { ...state, coins: state.coins - price };
  const message = msg(`msg.shop.${id}`);
  if (id === 'meat') return { ...paid, food: paid.food + 3, message };
  if (id === 'veg') return { ...paid, veg: paid.veg + 3, message };
  if (id === 'feast') return { ...paid, feasts: paid.feasts + 1, message };
  if (id === 'darts') return { ...paid, darts: paid.darts + 20, message };
  return { ...addEgg(paid, rng, true), message };
}

export function puzzleReward(active: ActivePuzzle): number {
  return PUZZLE_REWARD[active.difficulty] + (isGoodScore(active) ? PUZZLE_BONUS : 0);
}
