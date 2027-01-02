import { growFarm } from '@/game/farm/farm';
import { isGoodScore, type ActivePuzzle } from '@/game/puzzles';
import type { GameState } from '@/game/types';
import { FARM_GROW_MAX } from '@/game/world3d/landmarks';
import { msg } from '@/i18n/msg';

export type ShopItemId =
  'meat' | 'veg' | 'feast' | 'darts' | 'pickaxe' | 'metal' | 'land' | 'wideBrush' | 'strongShovel';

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
  { id: 'pickaxe', emoji: '⛏️', price: 25 },
  { id: 'metal', emoji: '🔩', price: 10 },
  { id: 'land', emoji: '🗺️', price: 150 },
  { id: 'wideBrush', emoji: '🖌️', price: 80 },
  { id: 'strongShovel', emoji: '🪏', price: 120 },
];

/** Metal gets dearer: +2 coins every 3 packs bought, up to this much. */
export const METAL_MAX_PRICE = 30;
/** Each piece of land costs this much more than the one before. */
export const LAND_STEP = 100;
/** Land is sold once the farm has this many stars. */
export const LAND_STARS = 1;

/**
 * What an item costs now, or null if it cannot be bought (the farm is as big as it gets,
 * or has too few stars for more land).
 */
export function shopPrice(state: GameState, id: ShopItemId, factor: number): number | null {
  const item = SHOP_ITEMS.find((i) => i.id === id);
  if (!item) return null;
  if (id === 'metal') {
    const bought = state.tally.metal ?? 0;
    return Math.min(METAL_MAX_PRICE, priceOf(item, factor) + 2 * Math.floor(bought / 3));
  }
  // The better tools are sold once, after the old ones are found in the museum.
  if (id === 'wideBrush' || id === 'strongShovel')
    return state.arch.tools && !state.arch[id] ? priceOf(item, factor) : null;
  // The pickaxe is bought once.
  if (id === 'pickaxe') return state.pickaxe ? null : priceOf(item, factor);
  if (id === 'land') {
    if (state.farm.grow >= FARM_GROW_MAX || state.farm.stars < LAND_STARS) return null;
    return priceOf(item, factor) + LAND_STEP * state.farm.grow;
  }
  return priceOf(item, factor);
}

export const HOME_PRICE_FACTOR = 1;
export const PUZZLE_REWARD = { easy: 5, hard: 12 } as const;
export const PUZZLE_BONUS = 3;

export function priceOf(item: ShopItem, factor: number): number {
  return Math.ceil(item.price * factor);
}

export function buy(state: GameState, id: ShopItemId, factor: number): GameState {
  const price = shopPrice(state, id, factor);
  if (price === null && (id === 'wideBrush' || id === 'strongShovel'))
    return { ...state, message: msg(state.arch[id] ? 'msg.shop.toolHave' : 'msg.shop.toolLocked') };
  if (price === null && id === 'pickaxe') return { ...state, message: msg('msg.shop.pickaxeHave') };
  if (price === null) {
    return {
      ...state,
      message: msg(state.farm.grow >= FARM_GROW_MAX ? 'msg.shop.landMax' : 'msg.shop.landLocked', {
        stars: LAND_STARS,
      }),
    };
  }
  if (state.coins < price) {
    return { ...state, message: msg('msg.shop.noCoins', { price }) };
  }
  const paid = { ...state, coins: state.coins - price };
  const message = msg(`msg.shop.${id}`);
  if (id === 'meat') return { ...paid, food: paid.food + 3, message };
  if (id === 'veg') return { ...paid, veg: paid.veg + 3, message };
  if (id === 'feast') return { ...paid, feasts: paid.feasts + 1, message };
  if (id === 'darts') return { ...paid, darts: paid.darts + 20, message };
  if (id === 'pickaxe') return { ...paid, pickaxe: true, message };
  if (id === 'metal') {
    const tally = { ...paid.tally, metal: (paid.tally.metal ?? 0) + 1 };
    return { ...paid, metal: paid.metal + 3, tally, message };
  }
  if (id === 'land') return { ...growFarm(paid, paid.farm.grow + 1), message };
  return { ...paid, arch: { ...paid.arch, [id]: true }, message };
}

export function puzzleReward(active: ActivePuzzle): number {
  return PUZZLE_REWARD[active.difficulty] + (isGoodScore(active) ? PUZZLE_BONUS : 0);
}
