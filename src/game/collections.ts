import { addEgg } from '@/game/nest';
import { createRng } from '@/game/rng';
import { ALL_SPECIES, DINO_COLORS, SPECIES } from '@/game/species';
import type { Dinopedia, GameState, Species } from '@/game/types';
import { joinMsgs, msg } from '@/i18n/msg';

/** Sets of dinosaurs to collect in the Dinopedia; each full set gives a reward once. */
export type CollectionId =
  'predators' | 'sea' | 'flyers' | 'neighbours' | 'rainbow' | 'rare' | 'everyone';

export interface Reward {
  coins: number;
  metal: number;
  /** A rare egg goes to the nest. */
  egg: boolean;
}

export interface Collection {
  id: CollectionId;
  emoji: string;
  reward: Reward;
  /** How many are in the Dinopedia already, and how many are needed. */
  progress: (pedia: Dinopedia) => { have: number; need: number };
}

const found = (pedia: Dinopedia, s: Species) => (pedia[s] ?? []).length > 0;

const allOf = (list: readonly Species[]) => (pedia: Dinopedia) => ({
  have: list.filter((s) => found(pedia, s)).length,
  need: list.length,
});

const PREDATORS = ALL_SPECIES.filter((s) => SPECIES[s].predator);
const SEA = ALL_SPECIES.filter((s) => SPECIES[s].water);
const FLYERS = ALL_SPECIES.filter((s) => SPECIES[s].flies);
const RARE = ALL_SPECIES.filter((s) => SPECIES[s].rare);
/** Everybody who lived next to the dinosaurs without being one. */
const NEIGHBOURS = ALL_SPECIES.filter((s) => SPECIES[s].kin !== 'dino');

export const COLLECTIONS: Collection[] = [
  {
    id: 'flyers',
    emoji: '🦅',
    reward: { coins: 60, metal: 0, egg: false },
    progress: allOf(FLYERS),
  },
  { id: 'sea', emoji: '🌊', reward: { coins: 60, metal: 6, egg: false }, progress: allOf(SEA) },
  {
    id: 'predators',
    emoji: '🦖',
    reward: { coins: 100, metal: 6, egg: false },
    progress: allOf(PREDATORS),
  },
  {
    id: 'neighbours',
    emoji: '🐾',
    reward: { coins: 120, metal: 8, egg: true },
    progress: allOf(NEIGHBOURS),
  },
  {
    id: 'rainbow',
    emoji: '🌈',
    reward: { coins: 80, metal: 0, egg: true },
    // All six colours of one kind: the best kind counts.
    progress: (pedia) => ({
      have: Math.max(0, ...ALL_SPECIES.map((s) => (pedia[s] ?? []).length)),
      need: DINO_COLORS.length,
    }),
  },
  { id: 'rare', emoji: '💎', reward: { coins: 150, metal: 10, egg: true }, progress: allOf(RARE) },
  {
    id: 'everyone',
    emoji: '🏅',
    reward: { coins: 300, metal: 20, egg: true },
    progress: allOf(ALL_SPECIES),
  },
];

export const isComplete = (c: Collection, pedia: Dinopedia) => {
  const { have, need } = c.progress(pedia);
  return need > 0 && have >= need;
};

/** Gives the rewards of every set that just became full (each only once). */
export function claimCollections(state: GameState): GameState {
  const fresh = COLLECTIONS.filter(
    (c) => !state.collections.includes(c.id) && isComplete(c, state.dinopedia),
  );
  if (fresh.length === 0) return state;
  let next = state;
  for (const c of fresh) {
    next = {
      ...next,
      coins: next.coins + c.reward.coins,
      metal: next.metal + c.reward.metal,
      collections: [...next.collections, c.id],
    };
    if (c.reward.egg) {
      const rng = createRng(next.seed);
      next = { ...addEgg(next, rng, true), seed: rng.seed };
    }
  }
  const news = fresh.map((c) =>
    msg('msg.collection', {
      emoji: c.emoji,
      name: msg(`ui.collection.${c.id}`),
      coins: c.reward.coins,
    }),
  );
  return {
    ...next,
    message: joinMsgs(state.message === next.message ? null : next.message, ...news),
  };
}

const IDS: readonly string[] = COLLECTIONS.map((c) => c.id);

/** A save from before collections has claimed none; unknown ids are dropped. */
export function cleanCollections(value: unknown): CollectionId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is CollectionId => typeof v === 'string' && IDS.includes(v));
}
