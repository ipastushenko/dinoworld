import { addEgg } from '@/game/nest';
import { isGoodScore, type ActivePuzzle } from '@/game/puzzles';
import type { Rng } from '@/game/rng';
import type { GameState } from '@/game/types';

export type ShopItemId = 'meat' | 'veg' | 'feast' | 'darts' | 'rareEgg';

export interface ShopItem {
  id: ShopItemId;
  name: string;
  emoji: string;
  price: number;
  about: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'meat', name: 'Мясо ×3', emoji: '🍖', price: 4, about: 'еда для хищников' },
  { id: 'veg', name: 'Морковка ×3', emoji: '🥕', price: 3, about: 'еда для травоядных' },
  { id: 'feast', name: 'Большой обед', emoji: '🥩', price: 8, about: 'малыш сразу вырастает' },
  { id: 'darts', name: 'Дротики ×20', emoji: '💉', price: 5, about: 'для усыпляющего ружья' },
  { id: 'rareEgg', name: 'Редкое яйцо', emoji: '🥚', price: 25, about: 'внутри новый динозавр!' },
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
    return { ...state, message: `Не хватает монет: нужно 🪙${price}. Реши головоломку!` };
  }
  const paid = { ...state, coins: state.coins - price };
  if (id === 'meat') return { ...paid, food: paid.food + 3, message: 'Купил 🍖 ×3!' };
  if (id === 'veg') return { ...paid, veg: paid.veg + 3, message: 'Купил 🥕 ×3!' };
  if (id === 'feast')
    return { ...paid, feasts: paid.feasts + 1, message: 'Купил 🥩 большой обед!' };
  if (id === 'darts') return { ...paid, darts: paid.darts + 20, message: 'Купил 💉 20 дротиков!' };
  return {
    ...addEgg(paid, rng, true),
    message: 'Купил редкое яйцо 🥚! Оно вылупится, пока ты гуляешь, или в инкубаторе на ферме.',
  };
}

export function puzzleReward(active: ActivePuzzle): number {
  return PUZZLE_REWARD[active.difficulty] + (isGoodScore(active) ? PUZZLE_BONUS : 0);
}
