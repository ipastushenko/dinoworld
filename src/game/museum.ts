/**
 * The old museum near the farm: halls by groups of animals, each closed by fallen stones
 * until it is repaired (planks, metal and coins, like a farm building). The shovel and the
 * brush wait in the entrance hall. A hall whose every skeleton (or showcase) is complete
 * gives its reward; the first three complete skeletons give the magnifier.
 */
import type { Arch } from '@/game/arch';
import { ALL_BONES, AMBERS, boneId, BONE_PARTS, FOSSILS, ITEMS, type FindId } from '@/game/finds';
import { addEgg } from '@/game/nest';
import { createRng } from '@/game/rng';
import { EVERY_SPECIES, SPECIES } from '@/game/species';
import type { GameState, Species } from '@/game/types';
import { msg } from '@/i18n/msg';

export const HALLS = [
  'entrance',
  'predators',
  'longnecks',
  'horned',
  'duckbills',
  'small',
  'sky',
  'sea',
  'neighbours',
  'fossils',
  'expedition',
] as const;
export type HallId = (typeof HALLS)[number];

/** The five dinosaur halls, each with a big stone picture of one kind over its door. */
export const DINO_HALLS = ['predators', 'longnecks', 'horned', 'duckbills', 'small'] as const;
export const HALL_PICTURE: Partial<Record<HallId, Species>> = {
  predators: 'trex',
  longnecks: 'longneck',
  horned: 'triceratops',
  duckbills: 'paraso',
  small: 'raptor',
  sky: 'ptero',
  sea: 'plesio',
};

export type Reward = 'hat' | 'goldBrush' | 'rareEgg' | 'bag' | 'lantern' | 'medal';
export const HALL_REWARD: Record<Exclude<HallId, 'entrance'>, Reward> = {
  predators: 'hat',
  longnecks: 'goldBrush',
  horned: 'rareEgg',
  duckbills: 'bag',
  small: 'lantern',
  sky: 'medal',
  sea: 'medal',
  neighbours: 'medal',
  fossils: 'medal',
  expedition: 'medal',
};

export interface RepairCost {
  coins: number;
  planks: number;
  metal: number;
}
const cost = (coins: number, planks: number, metal: number): RepairCost => ({
  coins,
  planks,
  metal,
});
export const HALL_COST: Record<Exclude<HallId, 'entrance'>, RepairCost> = {
  predators: cost(20, 8, 2),
  longnecks: cost(30, 10, 4),
  horned: cost(40, 12, 5),
  duckbills: cost(50, 14, 6),
  small: cost(50, 12, 5),
  sky: cost(60, 14, 6),
  sea: cost(70, 16, 8),
  neighbours: cost(60, 14, 6),
  fossils: cost(40, 10, 4),
  expedition: cost(30, 8, 3),
};

/** The magnifier comes with this many complete skeletons. */
export const LENS_SKELETONS = 3;
/** Extra strength a dig gets from the golden brush and the wide brush. */
export const GOLD_BRUSH_STRENGTH = 4;
export const WIDE_BRUSH_STRENGTH = 3;

export interface Museum {
  /** Halls repaired (the entrance is always open). */
  open: HallId[];
  /** Bones put on the skeletons. */
  placed: Partial<Record<FindId, true>>;
  /** Halls whose reward is given. */
  rewarded: HallId[];
  /** The hero walks in the museum (its own scene). */
  inside: boolean;
}

export const createMuseum = (): Museum => ({
  open: ['entrance'],
  placed: {},
  rewarded: [],
  inside: false,
});

/**
 * The dinosaurs' halls, by their body: hunters; long necks; horns, frills, plates and armour;
 * duck-bills and other plant-eaters; small and feathered ones. (Worked out from their looks
 * once; a test checks that every dinosaur is in exactly one hall.)
 */
export const DINO_HALL: Record<(typeof DINO_HALLS)[number], readonly Species[]> = {
  predators: [
    'trex',
    'raptor',
    'spino',
    'allosaurus',
    'carno',
    'baryonyx',
    'dilopho',
    'cryolopho',
    'giganoto',
    'tyrannotitan',
    'ceratosaurus',
    'megalosaurus',
    'suchomimus',
    'herrerasaurus',
    'albertosaurus',
    'daspletosaurus',
    'tarbosaurus',
    'majungasaurus',
    'concavenator',
  ],
  longnecks: [
    'longneck',
    'argentino',
    'diplodocus',
    'amargasaurus',
    'brachiosaurus',
    'apatosaurus',
    'camarasaurus',
    'mamenchisaurus',
  ],
  horned: [
    'triceratops',
    'ankylo',
    'stegosaurus',
    'styraco',
    'protocera',
    'edmontonia',
    'kentrosaurus',
    'chasmosaurus',
    'sauropelta',
    'euoplocephalus',
    'saltasaurus',
    'shunosaurus',
    'centrosaurus',
    'pentaceratops',
    'einiosaurus',
    'gastonia',
  ],
  duckbills: [
    'iguanodon',
    'maiasaura',
    'pachy',
    'paraso',
    'edmonto',
    'nigersaurus',
    'corythosaurus',
    'lambeosaurus',
    'ouranosaurus',
    'tenontosaurus',
    'muttaburrasaurus',
  ],
  small: [
    'gallimimus',
    'deinonychus',
    'troodon',
    'oviraptor',
    'compy',
    'leaellyna',
    'therizino',
    'utahraptor',
    'psittacosaurus',
    'hypsilophodon',
    'yutyrannus',
    'coelophysis',
    'eoraptor',
    'dakotaraptor',
    'minmi',
  ],
};

/** The hall a kind's skeleton stands in. */
export function hallOf(species: Species): HallId {
  const s = SPECIES[species];
  if (s.kin === 'ptero') return 'sky';
  if (s.kin === 'sea') return 'sea';
  if (s.kin !== 'dino') return 'neighbours';
  return DINO_HALLS.find((h) => DINO_HALL[h].includes(species)) ?? 'duckbills';
}

/** The kinds whose skeletons stand in a hall. */
export const kindsIn = (hall: HallId): Species[] => EVERY_SPECIES.filter((s) => hallOf(s) === hall);

/** What lies in the showcases of a hall (fossils and amber; the expedition's things). */
export function showcaseOf(hall: HallId): FindId[] {
  if (hall === 'fossils')
    return [
      ...FOSSILS.map((f) => `fossil:${f}` as const),
      ...AMBERS.map((a) => `amber:${a}` as const),
    ];
  if (hall === 'expedition') return ITEMS.map((i) => `item:${i}` as const);
  return [];
}

/** All five bones of a kind are on its skeleton. */
export const skeletonDone = (m: Museum, species: Species) =>
  BONE_PARTS.every((p) => m.placed[boneId(species, p)]);

export const doneSkeletons = (m: Museum): Species[] =>
  EVERY_SPECIES.filter((s) => skeletonDone(m, s));

/** The whole skeletons as a set (for the Dinopedia's 🦴 line). */
export const wholeSkeletons = (m: Museum): Partial<Record<Species, true>> =>
  Object.fromEntries(doneSkeletons(m).map((s) => [s, true as const]));

/** Every skeleton of the hall stands whole, or every showcase is full. */
export function hallComplete(a: Arch, hall: HallId): boolean {
  if (hall === 'entrance') return false;
  const show = showcaseOf(hall);
  if (show.length > 0) return show.every((f) => a.found[f]);
  return kindsIn(hall).every((s) => skeletonDone(a.museum, s));
}

/** Bones found but not yet on a skeleton. */
export const bonesToPlace = (a: Arch): FindId[] =>
  ALL_BONES.filter((b) => a.found[b] && !a.museum.placed[b]);

/** Repairs a hall, if it can be paid for. */
export function repairHall(state: GameState, hall: HallId): GameState {
  if (hall === 'entrance' || state.arch.museum.open.includes(hall)) return state;
  const c = HALL_COST[hall];
  if (state.coins < c.coins || state.planks < c.planks || state.metal < c.metal)
    return { ...state, message: msg('msg.museum.noPay', { ...c }) };
  const museum = { ...state.arch.museum, open: [...state.arch.museum.open, hall] };
  return giveRewards({
    ...state,
    coins: state.coins - c.coins,
    planks: state.planks - c.planks,
    metal: state.metal - c.metal,
    arch: { ...state.arch, museum },
    message: msg('msg.museum.repaired', { hall: msg(`museum.hall.${hall}`) }),
  });
}

/** The shovel and the brush from the table in the entrance hall. */
export function takeTools(state: GameState): GameState {
  if (state.arch.tools) return state;
  return { ...state, arch: { ...state.arch, tools: true }, message: msg('msg.museum.tools') };
}

/**
 * Rewards that are due: the magnifier for three whole skeletons, and each complete (and
 * repaired) hall's own gift. Called after anything that can complete them.
 */
export function giveRewards(state: GameState): GameState {
  let s = state;
  let a = s.arch;
  if (a.lens === 0 && doneSkeletons(a.museum).length >= LENS_SKELETONS) {
    a = { ...a, lens: 1 };
    s = { ...s, arch: a, message: msg('msg.museum.lens') };
  }
  for (const hall of HALLS) {
    if (hall === 'entrance' || a.museum.rewarded.includes(hall)) continue;
    if (!a.museum.open.includes(hall) || !hallComplete(a, hall)) continue;
    const reward = HALL_REWARD[hall];
    a = { ...a, museum: { ...a.museum, rewarded: [...a.museum.rewarded, hall] } };
    if (reward === 'goldBrush') a = { ...a, goldBrush: true };
    if (reward === 'bag') a = { ...a, bag: true };
    if (reward === 'lantern') a = { ...a, lantern: true };
    s = { ...s, arch: a };
    if (reward === 'hat' && !s.outfit.owned.includes('hat:digger'))
      s = {
        ...s,
        outfit: { ...s.outfit, owned: [...s.outfit.owned, 'hat:digger'], hat: 'digger' },
      };
    if (reward === 'rareEgg') {
      const rng = createRng(s.seed);
      s = { ...addEgg(s, rng, true), seed: rng.seed };
    }
    s = {
      ...s,
      message: msg('msg.museum.reward', {
        hall: msg(`museum.hall.${hall}`),
        what: msg(`museum.reward.${reward}`),
      }),
    };
  }
  return s;
}

/** A bone put on its skeleton (from the collection). */
export function placeBone(state: GameState, id: FindId): GameState {
  const a = state.arch;
  if (!a.found[id] || a.museum.placed[id] || !id.startsWith('bone:')) return state;
  const museum = { ...a.museum, placed: { ...a.museum.placed, [id]: true as const } };
  return giveRewards({ ...state, arch: { ...a, museum } });
}

/** Walking in and out of the museum. */
export const enterMuseum = (state: GameState): GameState => ({
  ...state,
  arch: { ...state.arch, museum: { ...state.arch.museum, inside: true } },
});
export const leaveMuseum = (state: GameState): GameState => ({
  ...state,
  arch: { ...state.arch, museum: { ...state.arch.museum, inside: false } },
});
