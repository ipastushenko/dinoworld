import { ITEM, type FarmKind } from '@/game/farm/catalog';
import { happiness } from '@/game/farm/farm';
import { isAdult } from '@/game/nest';
import { ALBUM_SIZE } from '@/game/photos';
import { FOREST_CAMPS } from '@/game/poachers';
import { pick, randomInt, type Rng } from '@/game/rng';
import { ALL_SPECIES, SPECIES } from '@/game/species';
import type { GameState, Species, Tally } from '@/game/types';
import { msg, type Msg } from '@/i18n/msg';

export type QuestKind =
  | 'catch'
  | 'veg'
  | 'food'
  | 'grow'
  | 'hatch'
  | 'build'
  | 'puzzle'
  | 'visitors'
  | 'happy'
  | 'free'
  /** Photos: of kinds never photographed, of anyone at night, of a sleeping one. */
  | 'photoKinds'
  | 'photoNight'
  | 'photoSleep';

export interface Reward {
  coins: number;
  planks: number;
  metal: number;
  darts: number;
}

export interface Quest {
  id: number;
  kind: QuestKind;
  /** Who asks. */
  from: PersonId;
  species: Species | null;
  building: FarmKind | null;
  amount: number;
  /** The counter when the quest was given: only what happens after counts. */
  start: number;
  reward: Reward;
}

export const QUEST_COUNT = 3;
export const HAPPY_QUEST_SCORE = 70;
/** Dinosaurs a beginner can catch; the big ones come once the farm has two stars. */
const EASY_CATCH: readonly Species[] = ALL_SPECIES.filter(
  (s) => !SPECIES[s].rare && SPECIES[s].from <= 160 && !SPECIES[s].water,
);
const HARD_CATCH: readonly Species[] = ALL_SPECIES.filter(
  (s) => (SPECIES[s].rare || SPECIES[s].predator) && SPECIES[s].from <= 320,
);

export type PersonId = 'zoya' | 'petr' | 'masha' | 'lev' | 'ivan' | 'nina' | 'vanya' | 'misha';

/** The people in town who give quests (their names are in the dictionaries). */
export const PEOPLE: Record<PersonId, { emoji: string }> = {
  zoya: { emoji: '👵' },
  petr: { emoji: '👨‍🌾' },
  masha: { emoji: '👧' },
  lev: { emoji: '👨‍🔬' },
  ivan: { emoji: '👮' },
  nina: { emoji: '👩‍🍳' },
  vanya: { emoji: '🧒' },
  misha: { emoji: '👴' },
};
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

export const emptyTally = (): Tally => ({
  caught: {},
  grown: 0,
  hatched: 0,
  built: {},
  puzzles: 0,
  freed: 0,
});

const housedHappy = (state: GameState) =>
  state.dinos.filter(
    (d) => d.pen !== null && happiness(d, state.farm, state.dinos).score >= HAPPY_QUEST_SCORE,
  ).length;

/** The number the quest watches, as it is now. */
function counter(state: GameState, q: Pick<Quest, 'kind' | 'species' | 'building'>): number {
  const t = state.tally;
  switch (q.kind) {
    case 'catch':
      return q.species ? (t.caught[q.species] ?? 0) : 0;
    case 'veg':
      return state.veg;
    case 'food':
      return state.food;
    case 'grow':
      return t.grown;
    case 'hatch':
      return t.hatched;
    case 'build':
      return q.building ? (t.built[q.building] ?? 0) : 0;
    case 'puzzle':
      return t.puzzles;
    case 'visitors':
      return state.farm.visitors;
    case 'happy':
      return housedHappy(state);
    case 'free':
      return t.freed;
    case 'photoKinds':
      return t.photoKinds ?? 0;
    case 'photoNight':
      return t.photoNight ?? 0;
    case 'photoSleep':
      return q.species ? (t.photoSleep?.[q.species] ?? 0) : 0;
  }
}

/** Deliveries and "how many are happy" count what you have now, the rest what you did since. */
const countsNow = (kind: QuestKind) => kind === 'veg' || kind === 'food' || kind === 'happy';

export function questProgress(state: GameState, q: Quest): number {
  const now = counter(state, q);
  return Math.min(q.amount, Math.max(0, countsNow(q.kind) ? now : now - q.start));
}

export const questDone = (state: GameState, q: Quest) => questProgress(state, q) >= q.amount;

export function questText(q: Quest): Msg {
  const n = q.amount;
  const many = n > 1;
  switch (q.kind) {
    case 'catch':
      return msg(many ? 'quest.catchMany' : 'quest.catch', { species: q.species ?? 'trex', n });
    case 'veg':
      return msg('quest.veg', { n });
    case 'food':
      return msg('quest.food', { n });
    case 'grow':
      return msg(many ? 'quest.growMany' : 'quest.grow', { n });
    case 'hatch':
      return msg(many ? 'quest.hatchMany' : 'quest.hatch', { n });
    case 'build':
      return msg('quest.build', { item: q.building ?? 'penPlants' });
    case 'puzzle':
      return msg('quest.puzzle', { n });
    case 'visitors':
      return msg('quest.visitors', { n });
    case 'happy':
      return msg('quest.happy', { n, score: HAPPY_QUEST_SCORE });
    case 'free':
      return msg('quest.free');
    case 'photoKinds':
      return msg('quest.photoKinds', { n });
    case 'photoNight':
      return msg('quest.photoNight');
    case 'photoSleep':
      return msg('quest.photoSleep', { species: q.species ?? 'longneck' });
  }
}

export function rewardText(r: Reward): Msg {
  const parts = [
    r.coins > 0 ? `🪙${r.coins}` : '',
    r.planks > 0 ? `🪵${r.planks}` : '',
    r.metal > 0 ? `🔩${r.metal}` : '',
    r.darts > 0 ? `💉${r.darts}` : '',
  ].filter(Boolean);
  return msg('join', { parts });
}

const reward = (coins: number, extra: Partial<Reward> = {}): Reward => ({
  coins,
  planks: 0,
  metal: 0,
  darts: 0,
  ...extra,
});

/** What an egg in a reward became: things to build and hunt with. */
export const NO_EGG: Partial<Reward> = { planks: 3, metal: 2, darts: 3 };

/**
 * From the second star on, a quest pays more in planks, metal and darts and less in coins
 * (the family's choice): half the coins, twice the rest, and never less than a little of each.
 */
export function laterReward(r: Reward): Reward {
  return {
    coins: Math.ceil(r.coins / 2),
    planks: Math.max(2, r.planks * 2),
    metal: Math.max(2, r.metal * 2),
    darts: Math.max(3, r.darts * 2),
  };
}

type Draft = Omit<Quest, 'id' | 'from' | 'start'>;

/** The quests that make sense for this farm (a quest should never be impossible). */
function drafts(state: GameState, rng: Rng): Draft[] {
  const stars = state.farm.stars;
  const base = { species: null, building: null };
  const list: Draft[] = [];
  const species = pick(rng, EASY_CATCH) ?? 'longneck';
  list.push({
    ...base,
    kind: 'catch',
    species,
    amount: 1,
    reward: reward(10 + randomInt(rng, 6), { darts: 4, metal: 1 }),
  });
  // Hunting is the heart of the game: catch quests come up more often than the others.
  const other = pick(
    rng,
    EASY_CATCH.filter((s) => s !== species),
  );
  if (other)
    list.push({
      ...base,
      kind: 'catch',
      species: other,
      amount: 1,
      reward: reward(10 + randomInt(rng, 6), { darts: 4, metal: 1 }),
    });
  if (stars >= 1) {
    const pair = pick(rng, EASY_CATCH) ?? 'raptor';
    list.push({
      ...base,
      kind: 'catch',
      species: pair,
      amount: 2,
      reward: reward(20, { darts: 6, metal: 2 }),
    });
  }
  // Photo hunting: no darts needed, only a quiet step. One photo quest at a time, so catching
  // stays the most common.
  if (state.photos.length < ALBUM_SIZE) {
    const unseen = ALL_SPECIES.filter((s) => !state.seen[s]).length;
    const photo: Draft[] = [
      { ...base, kind: 'photoNight', amount: 1, reward: reward(12, { planks: 2 }) },
      {
        ...base,
        kind: 'photoSleep',
        species: pick(rng, EASY_CATCH) ?? 'longneck',
        amount: 1,
        reward: reward(14, { darts: 3 }),
      },
    ];
    if (unseen >= 6)
      photo.push({ ...base, kind: 'photoKinds', amount: 3, reward: reward(15, { darts: 3 }) });
    const one = pick(rng, photo);
    if (one) list.push(one);
  }
  list.push({
    ...base,
    kind: 'veg',
    amount: 4 + randomInt(rng, 4),
    reward: reward(12, { planks: 3 }),
  });
  list.push({
    ...base,
    kind: 'food',
    amount: 3 + randomInt(rng, 3),
    reward: reward(14, { metal: 3 }),
  });
  list.push({
    ...base,
    kind: 'puzzle',
    amount: 1 + randomInt(rng, 2),
    reward: reward(8, { planks: 4, metal: 1 }),
  });
  if (state.dinos.some((d) => !isAdult(d)) || stars >= 1) {
    list.push({ ...base, kind: 'grow', amount: 1, reward: reward(12, { planks: 2 }) });
  }
  const buildable = Object.values(ITEM).filter(
    (i) => i.stars <= stars && i.kind !== 'path' && i.kind !== 'penPlants',
  );
  const item = pick(rng, buildable);
  if (item) {
    list.push({
      ...base,
      kind: 'build',
      building: item.kind,
      amount: 1,
      reward: reward(item.cost.coins + 6, { planks: 2, metal: item.cost.metal > 0 ? 2 : 0 }),
    });
  }
  if (stars >= 1) {
    list.push({
      ...base,
      kind: 'happy',
      amount: Math.min(6, 2 + stars),
      reward: reward(15, { metal: 3 }),
    });
  }
  if (stars >= 1 && FOREST_CAMPS.some((c) => !state.poachers.camps[c]?.freed)) {
    list.push({
      ...base,
      kind: 'free',
      amount: 1,
      reward: reward(20, { ...NO_EGG, metal: 5 }),
    });
  }
  if (stars >= 2) {
    list.push({
      ...base,
      kind: 'visitors',
      amount: 3 + stars * 2,
      reward: reward(10, { ...NO_EGG, metal: 4 }),
    });
    const rare = pick(rng, HARD_CATCH) ?? 'trex';
    list.push({
      ...base,
      kind: 'catch',
      species: rare,
      amount: 1,
      reward: reward(25, NO_EGG),
    });
  }
  return stars >= 2 ? list.map((d) => ({ ...d, reward: laterReward(d.reward) })) : list;
}

/** A new quest from a resident, not like the ones on the board already. */
export function newQuest(state: GameState, rng: Rng, board: readonly Quest[], id: number): Quest {
  const same = (d: Draft, q: Quest) =>
    d.kind === q.kind && d.species === q.species && d.building === q.building;
  const options = drafts(state, rng).filter((d) => !board.some((q) => same(d, q)));
  const draft = pick(rng, options) ?? drafts(state, rng)[0];
  if (!draft) throw new Error('no quests');
  const used = new Set(board.map((q) => q.from));
  const from: PersonId =
    pick(
      rng,
      PERSON_IDS.filter((p) => !used.has(p)),
    ) ?? 'zoya';
  return { ...draft, id, from, start: counter(state, draft) };
}

/** Fills the board up to three quests. */
export function fillQuests(state: GameState, rng: Rng): GameState {
  let next = state;
  while (next.quests.length < QUEST_COUNT) {
    const q = newQuest(next, rng, next.quests, next.nextId);
    next = { ...next, quests: [...next.quests, q], nextId: next.nextId + 1 };
  }
  return next;
}

/** Hands a finished quest in, takes the delivery, gives the reward and brings a new quest. */
export function claimQuest(state: GameState, id: number, rng: Rng): GameState {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return state;
  if (!questDone(state, q)) {
    return {
      ...state,
      message: msg('msg.quest.waiting', {
        person: q.from,
        quest: questText(q),
        have: questProgress(state, q),
        need: q.amount,
      }),
    };
  }
  const r = q.reward;
  const next: GameState = {
    ...state,
    veg: q.kind === 'veg' ? state.veg - q.amount : state.veg,
    food: q.kind === 'food' ? state.food - q.amount : state.food,
    coins: state.coins + r.coins,
    planks: state.planks + r.planks,
    metal: state.metal + r.metal,
    darts: state.darts + r.darts,
    quests: state.quests.filter((x) => x.id !== id),
    message: msg('msg.quest.thanks', { person: q.from, reward: rewardText(r) }),
  };
  return fillQuests(next, rng);
}

/** Counts what the player just did, comparing the game before and after an action. */
export function countTally(prev: GameState, next: GameState, caught: Species | null): GameState {
  if (prev === next) return next;
  const t = next.tally;
  let tally: Tally = t;
  if (caught)
    tally = { ...tally, caught: { ...tally.caught, [caught]: (tally.caught[caught] ?? 0) + 1 } };
  const before = new Map(prev.dinos.map((d) => [d.id, d]));
  let grown = 0;
  let hatched = 0;
  for (const d of next.dinos) {
    const old = before.get(d.id);
    if (!old) {
      if (!caught) hatched++;
    } else if (!isAdult(old) && isAdult(d)) grown++;
  }
  if (grown > 0 || hatched > 0)
    tally = { ...tally, grown: tally.grown + grown, hatched: tally.hatched + hatched };
  if (next.farm.buildings.length > prev.farm.buildings.length) {
    const had = new Set(prev.farm.buildings.map((b) => b.id));
    const built = { ...tally.built };
    for (const b of next.farm.buildings)
      if (!had.has(b.id)) built[b.kind] = (built[b.kind] ?? 0) + 1;
    tally = { ...tally, built };
  }
  if (next.puzzle?.solved && !prev.puzzle?.solved) tally = { ...tally, puzzles: tally.puzzles + 1 };
  return tally === t ? next : { ...next, tally };
}
