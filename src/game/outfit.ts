import type { GameState } from '@/game/types';
import { msg } from '@/i18n/msg';

/** What the explorer wears: something to spend coins on once the farm runs well. */
export type HatId = 'safari' | 'cap' | 'top' | 'hood' | 'crown';
export type PackId = 'leather' | 'dino' | 'rocket' | 'golden';
export type OutfitPart = 'hat' | 'pack';

export interface Outfit {
  hat: HatId;
  pack: PackId;
  /** Bought things, as "hat:cap", "pack:rocket" (the first hat and pack are free). */
  owned: string[];
}

export interface Wearable<T extends string> {
  id: T;
  emoji: string;
  price: number;
}

export const HATS: Wearable<HatId>[] = [
  { id: 'safari', emoji: '🤠', price: 0 },
  { id: 'cap', emoji: '🧢', price: 40 },
  { id: 'top', emoji: '🎩', price: 90 },
  { id: 'hood', emoji: '🦖', price: 160 },
  { id: 'crown', emoji: '👑', price: 300 },
];

export const PACKS: Wearable<PackId>[] = [
  { id: 'leather', emoji: '🎒', price: 0 },
  { id: 'dino', emoji: '🦕', price: 120 },
  { id: 'rocket', emoji: '🚀', price: 200 },
  { id: 'golden', emoji: '💰', price: 260 },
];

export const createOutfit = (): Outfit => ({ hat: 'safari', pack: 'leather', owned: [] });

const listOf = (part: OutfitPart): Wearable<string>[] => (part === 'hat' ? HATS : PACKS);

export const ownsWear = (outfit: Outfit, part: OutfitPart, id: string): boolean =>
  (listOf(part).find((w) => w.id === id)?.price ?? 1) === 0 ||
  outfit.owned.includes(`${part}:${id}`);

/** Puts a hat or a backpack on; buys it first if it is not the hero's yet. */
export function wear(state: GameState, part: OutfitPart, id: string): GameState {
  const item = listOf(part).find((w) => w.id === id);
  if (!item) return state;
  const outfit = state.outfit;
  const put = (o: Outfit): Outfit =>
    part === 'hat' ? { ...o, hat: item.id as HatId } : { ...o, pack: item.id as PackId };
  if (ownsWear(outfit, part, id)) {
    return { ...state, outfit: put(outfit), message: msg('msg.outfit.wear') };
  }
  if (state.coins < item.price) {
    return { ...state, message: msg('msg.shop.noCoins', { price: item.price }) };
  }
  return {
    ...state,
    coins: state.coins - item.price,
    outfit: put({ ...outfit, owned: [...outfit.owned, `${part}:${id}`] }),
    message: msg('msg.outfit.bought'),
  };
}

/** A save from before the wardrobe, or a broken one, gets the plain outfit. */
export function cleanOutfit(value: unknown): Outfit {
  const base = createOutfit();
  if (typeof value !== 'object' || value === null) return base;
  const v = value as Partial<Outfit>;
  const owned = Array.isArray(v.owned) ? v.owned.filter((x) => typeof x === 'string') : [];
  const hat = HATS.find((h) => h.id === v.hat)?.id ?? base.hat;
  const pack = PACKS.find((p) => p.id === v.pack)?.id ?? base.pack;
  return { hat, pack, owned };
}
