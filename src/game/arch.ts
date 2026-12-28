/**
 * Archaeology: a few dig sites are open at a time, each in its own land. A dig is a puzzle
 * (puzzles/dig.ts); what comes out whole goes to the collection, what the shovel broke is
 * lost. A finished site closes and a new one opens in another land. The game helps: new sites
 * hold bones of skeletons already started more often, and a kind's bones lie where it lives.
 */
import {
  ALL_BONES,
  boneOf,
  bonesLand,
  findKind,
  findMsg,
  OTHER_FINDS,
  type FindId,
} from '@/game/finds';
import { createMuseum, GOLD_BRUSH_STRENGTH, WIDE_BRUSH_STRENGTH, type Museum } from '@/game/museum';
import { digResult, isOut, newDig, type DigPuzzle, type DigTier } from '@/game/puzzles/dig';
import { createRng, randomInt, type Rng } from '@/game/rng';
import type { GameState, Species } from '@/game/types';
import type { DigSpot } from '@/game/world3d/digSpots';
import type { Biome } from '@/game/world3d/noise';
import { msg } from '@/i18n/msg';

export interface DigSite {
  id: number;
  /** The spot's id (see digSpots.ts). */
  spot: string;
  x: number;
  z: number;
  biome: Biome;
  tier: DigTier;
  finds: FindId[];
  seed: number;
  /** A dig left half done: it goes on from here. */
  board?: DigPuzzle;
}

export interface Arch {
  sites: DigSite[];
  nextId: number;
  /** Digs finished. */
  digs: number;
  /** Finds in the collection. */
  found: Partial<Record<FindId, true>>;
  /** Finds the shovel broke. */
  broken: number;
  /** The last finished site's land and the last spots used, so new ones go elsewhere. */
  lastBiome: Biome | null;
  recent: string[];
  /** The shovel and the brush (they wait in the old museum). */
  tools: boolean;
  /** Looks with the magnifier each dig (0 until it is earned). */
  lens: number;
  /** One more open site (the finds bag). */
  bag: boolean;
  /** Better tools: rewards and the shop (see museum.ts). */
  goldBrush: boolean;
  wideBrush: boolean;
  strongShovel: boolean;
  /** Night digs are lit. */
  lantern: boolean;
  museum: Museum;
}

export const createArch = (): Arch => ({
  sites: [],
  nextId: 1,
  digs: 0,
  found: {},
  broken: 0,
  lastBiome: null,
  recent: [],
  tools: false,
  lens: 0,
  bag: false,
  goldBrush: false,
  wideBrush: false,
  strongShovel: false,
  lantern: false,
  museum: createMuseum(),
});

/** How many sites are open at once. */
export const sitesWanted = (a: Arch) => (a.bag ? 5 : 4);

/** How far from home each difficulty lies (metres). */
export const TIER_BAND: Record<DigTier, readonly [number, number]> = {
  1: [90, 600],
  2: [350, 1150],
  3: [750, 1900],
};

/** Bones of each kind in the collection. */
function boneCounts(a: Arch): Map<Species, number> {
  const counts = new Map<Species, number>();
  for (const id of Object.keys(a.found) as FindId[]) {
    const bone = boneOf(id);
    if (bone) counts.set(bone.species, (counts.get(bone.species) ?? 0) + 1);
  }
  return counts;
}

/** Bones of a kind in the collection. */
export const bonesOf = (a: Arch, species: Species) => boneCounts(a).get(species) ?? 0;

/** Kinds with some bones but not all five. */
export const startedSkeletons = (a: Arch): Species[] =>
  [...boneCounts(a)].filter(([, n]) => n > 0 && n < 5).map(([s]) => s);

function pickWeighted<T>(rng: Rng, list: readonly (readonly [T, number])[]): T | null {
  const total = list.reduce((n, [, w]) => n + w, 0);
  if (total <= 0) return null;
  let x = rng.next() * total;
  for (const [v, w] of list) {
    x -= w;
    if (x < 0) return v;
  }
  return list[list.length - 1]?.[0] ?? null;
}

function chooseTier(a: Arch, rng: Rng): DigTier {
  const opened = a.digs + a.sites.length;
  if (opened < 2) return 1;
  const hasFar = a.sites.some((s) => s.tier === 3);
  if (!hasFar && opened >= 3) return 3;
  return (
    pickWeighted<DigTier>(rng, [
      [1, 0.3],
      [2, 0.45],
      [3, 0.25],
    ]) ?? 2
  );
}

/** What lies in a new site: bones of kinds living in its land, and other finds. */
export function chooseFinds(
  a: Arch,
  biome: Biome,
  tier: DigTier,
  state: Pick<GameState, 'dinopedia'>,
  rng: Rng,
): FindId[] {
  const taken = new Set<FindId>(a.sites.flatMap((s) => s.finds));
  const started = new Set(startedSkeletons(a));
  const finds: FindId[] = [];
  for (let k = 0; k < tier; k++) {
    const bones = ALL_BONES.flatMap((b): (readonly [FindId, number])[] => {
      const bone = boneOf(b);
      if (!bone || a.found[b] || taken.has(b) || !bonesLand(bone.species).includes(biome))
        return [];
      const known = (state.dinopedia[bone.species] ?? []).length > 0;
      return [[b, started.has(bone.species) ? 6 : known ? 1.5 : 1]];
    });
    const others = OTHER_FINDS.flatMap((f): (readonly [FindId, number])[] => {
      if (a.found[f] || taken.has(f)) return [];
      const kind = findKind(f);
      if (kind === 'amber' && tier < 3) return [];
      return [[f, kind === 'amber' ? 3 : kind === 'item' ? 0.8 : 1]];
    });
    const wantBone = bones.length > 0 && (others.length === 0 || rng.next() < 0.68);
    const id = pickWeighted(rng, wantBone ? bones : others);
    if (!id) break;
    finds.push(id);
    taken.add(id);
  }
  return finds;
}

/** Lands where some started skeleton's missing bones lie. */
function helpfulLands(a: Arch): Set<Biome> {
  const lands = new Set<Biome>();
  for (const s of startedSkeletons(a)) for (const b of bonesLand(s)) lands.add(b);
  return lands;
}

/** A new site, or null when no spot fits. */
export function newSite(
  a: Arch,
  spots: readonly DigSpot[],
  state: Pick<GameState, 'dinopedia'>,
  rng: Rng,
): DigSite | null {
  const tier = chooseTier(a, rng);
  const used = new Set([...a.sites.map((s) => s.spot), ...a.recent]);
  const busyLands = new Set<Biome>(a.sites.map((s) => s.biome));
  if (a.lastBiome) busyLands.add(a.lastBiome);
  for (const widen of [1, 1.5, 3]) {
    const [near, far] = TIER_BAND[tier];
    const inBand = spots.filter(
      (s) => !used.has(s.id) && s.d >= near / widen && s.d <= far * widen,
    );
    const fresh = inBand.filter((s) => !busyLands.has(s.biome));
    const pool = fresh.length > 0 ? fresh : inBand;
    if (pool.length === 0) continue;
    const helpful = helpfulLands(a);
    const lands = [...new Set(pool.map((s) => s.biome))];
    const biome = pickWeighted(
      rng,
      lands.map((b) => [b, helpful.has(b) ? 4 : 1] as const),
    );
    if (!biome) continue;
    const inLand = pool.filter((s) => s.biome === biome);
    // Giant bones first: a dig there looks like it belongs.
    const atBones = inLand.filter((s) => s.bones);
    const choice = (atBones.length > 0 && rng.next() < 0.7 ? atBones : inLand)[
      randomInt(rng, (atBones.length > 0 ? atBones : inLand).length)
    ];
    const spot = choice ?? inLand[0];
    if (!spot) continue;
    const finds = chooseFinds(a, spot.biome, tier, state, rng);
    if (finds.length === 0) continue;
    return {
      id: a.nextId,
      spot: spot.id,
      x: spot.x,
      z: spot.z,
      biome: spot.biome,
      tier,
      finds,
      seed: Math.floor(rng.next() * 2 ** 31),
    };
  }
  return null;
}

/** Opens new sites until there are enough. */
export function fillDigs(state: GameState, spots: readonly DigSpot[]): GameState {
  let a = state.arch;
  if (a.sites.length >= sitesWanted(a)) return state;
  const rng = createRng(state.seed);
  while (a.sites.length < sitesWanted(a)) {
    const site = newSite(a, spots, state, rng);
    if (!site) break;
    a = { ...a, sites: [...a.sites, site], nextId: a.nextId + 1 };
  }
  return a === state.arch ? state : { ...state, arch: a, seed: rng.seed };
}

/** The dig of a site: as it was left, or a new one. */
export function siteBoard(a: Arch, site: DigSite): DigPuzzle {
  const extra = (a.goldBrush ? GOLD_BRUSH_STRENGTH : 0) + (a.wideBrush ? WIDE_BRUSH_STRENGTH : 0);
  return (
    site.board ??
    newDig(site.finds, site.tier, createRng(site.seed), {
      lens: a.lens,
      extra,
      strongShovel: a.strongShovel,
    })
  );
}

/** E at a site: its dig opens (if the tools are there). */
export function openDig(state: GameState, id: number): GameState {
  const site = state.arch.sites.find((s) => s.id === id);
  if (!site) return state;
  if (!state.arch.tools) return { ...state, message: msg('msg.dig.noTools') };
  return {
    ...state,
    field: {
      goal: { kind: 'dig', id },
      puzzle: { difficulty: 'easy', board: siteBoard(state.arch, site), moves: 0, solved: false },
    },
    message: msg(site.board ? 'msg.dig.again' : `msg.dig.open${site.tier}`),
  };
}

/** The dig window closed before the end: the site keeps the dig as it is. */
export function leaveDig(state: GameState): GameState {
  const field = state.field;
  if (field?.goal.kind !== 'dig' || field.puzzle.board.kind !== 'dig') return state;
  const { id } = field.goal;
  const board = field.puzzle.board;
  return {
    ...state,
    arch: {
      ...state.arch,
      sites: state.arch.sites.map((s) => (s.id === id ? { ...s, board } : s)),
    },
  };
}

/**
 * A stroke in a dig that is not over yet: a find that has just come out whole goes to the
 * collection at once (the journal and the museum have it even if the hero walks away), and
 * the message names it and says how many finds are still hidden.
 */
export function digProgress(state: GameState, before: DigPuzzle, after: DigPuzzle): GameState {
  const out = after.finds.filter(
    (f) => isOut(after, f) && !before.finds.some((b) => b.id === f.id && isOut(before, b)),
  );
  if (out.length === 0) return state;
  const found = { ...state.arch.found };
  for (const f of out) found[f.id] = true;
  const left = after.finds.filter((f) => !f.broken && !isOut(after, f)).length;
  const bone = out.some((f) => boneOf(f.id));
  return {
    ...state,
    arch: { ...state.arch, found },
    message: msg(bone ? 'msg.dig.outBone' : 'msg.dig.out', {
      what: out.map((f) => findMsg(f.id)),
      left,
    }),
  };
}

/** The dig is over: whole finds to the collection, the site closes. */
export function digDone(state: GameState, id: number, board: DigPuzzle): GameState {
  const site = state.arch.sites.find((s) => s.id === id);
  if (!site) return state;
  const { found, broken } = digResult(board);
  const a = state.arch;
  const have = { ...a.found };
  for (const f of found) have[f] = true;
  const text =
    found.length > 0 && broken.length > 0
      ? 'msg.dig.foundBroke'
      : found.length > 0
        ? 'msg.dig.found'
        : broken.length > 0
          ? 'msg.dig.broke'
          : 'msg.dig.empty';
  return {
    ...state,
    arch: {
      ...a,
      sites: a.sites.filter((s) => s.id !== id),
      digs: a.digs + 1,
      found: have,
      broken: a.broken + broken.length,
      lastBiome: site.biome,
      recent: [site.spot, ...a.recent].slice(0, 12),
    },
    message: msg(text, { n: found.length, broken: broken.length, finds: found.map(findMsg) }),
  };
}

/** Old saves: a skeleton put together at the giant bones gives its skull to the collection. */
export function archFromSkeletons(skeletons: Partial<Record<Species, true>>): Arch {
  const a = createArch();
  for (const s of Object.keys(skeletons) as Species[]) a.found[`bone:${s}:skull`] = true;
  return a;
}
