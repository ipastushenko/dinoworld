/**
 * Puzzles at the mystery places: the old stones tell a riddle by day and show a dinosaur in
 * the stars at night, the giant bones are a skeleton to put together, the old nests hide the
 * egg that is not like the others, and the lost expedition's camp keeps a stash. Each one is
 * done once.
 */
import { addEgg } from '@/game/nest';
import type { PuzzleBoard } from '@/game/puzzles';
import { newBones } from '@/game/puzzles/bones';
import { newOddEgg } from '@/game/puzzles/oddEgg';
import { newRiddle } from '@/game/puzzles/riddle';
import { newStars, STAR_SPECIES } from '@/game/puzzles/stars';
import { randomInt, type Rng } from '@/game/rng';
import { ALL_SPECIES, LEGEND, SPECIES } from '@/game/species';
import type { GameState, Species } from '@/game/types';
import { speciesFrom } from '@/game/world3d/biomeMap';
import { placeKey, type MysteryKind } from '@/game/world3d/mystery';
import { msg } from '@/i18n/msg';

/** E at a mystery place. */
export interface PlaceVisit {
  /** The site's id (see mystery.ts). */
  id: string;
  kind: MysteryKind;
  night: boolean;
}

export const RIDDLE_COINS = 8;
export const BONES_COINS = 10;
export const BONES_METAL = 2;
export const STASH_PLANKS = 3;

/** Big skeletons the giant bones can belong to. */
const BONES_SPECIES: readonly Species[] = [
  'trex',
  'longneck',
  'triceratops',
  'stegosaurus',
  'spino',
  'ankylo',
  'allosaurus',
  'iguanodon',
];

/** A number from the place's id: the same place always holds the same thing. */
function hashOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

const fromHash = <T>(list: readonly T[], id: string, fallback: T): T =>
  list[hashOf(id) % list.length] ?? fallback;

/** Kinds that live in the wild (the stones only tell about those). */
const WILD = ALL_SPECIES.filter((s) => s !== LEGEND && SPECIES[s].live.length > 0);

/** The riddle's answer: the nearest kind not in the Dinopedia yet, or any wild kind. */
export function riddleKind(state: GameState, rng: Rng): Species {
  const fresh = WILD.filter((s) => (state.dinopedia[s] ?? []).length === 0).sort(
    (a, b) => speciesFrom(state.worldSeed, a) - speciesFrom(state.worldSeed, b),
  );
  return fresh[0] ?? WILD[randomInt(rng, WILD.length)] ?? 'longneck';
}

export const bonesKind = (id: string) => fromHash(BONES_SPECIES, id, 'trex');
export const starsKind = (id: string) => fromHash(STAR_SPECIES, id, 'longneck');

/** E at a mystery place: its puzzle opens; the camp gives its stash. */
export function visitPlace(state: GameState, place: PlaceVisit, rng: Rng): GameState {
  const key = placeKey(place.id, place.kind, place.night);
  if (state.solvedPlaces[key]) {
    const night =
      place.kind === 'stones' &&
      !place.night &&
      !state.solvedPlaces[placeKey(place.id, 'stones', true)];
    return { ...state, message: msg(night ? 'msg.solved.night' : 'msg.solved.done') };
  }
  const open = (board: PuzzleBoard, text: Parameters<typeof msg>[0]): GameState => ({
    ...state,
    field: {
      goal: { kind: 'place', id: key },
      puzzle: { difficulty: 'easy', board, moves: 0, solved: false },
    },
    message: msg(text),
  });
  switch (place.kind) {
    case 'camp': {
      const metal = 2 + randomInt(rng, 3);
      return {
        ...state,
        metal: state.metal + metal,
        planks: state.planks + STASH_PLANKS,
        solvedPlaces: { ...state.solvedPlaces, [key]: true },
        message: msg('msg.solved.stash', { metal, planks: STASH_PLANKS }),
      };
    }
    case 'stones':
      return place.night
        ? open(newStars(starsKind(place.id), 3, rng), 'msg.open.stars')
        : open(newRiddle(riddleKind(state, rng), WILD, rng), 'msg.open.riddle');
    case 'bones':
      return open(newBones(bonesKind(place.id), 3, rng), 'msg.open.bones');
    case 'nest':
      return open(newOddEgg(Math.floor(rng.next() * 2 ** 31)), 'msg.open.nest');
  }
}

/** The puzzle of a place is solved: its reward. */
export function placeSolved(
  state: GameState,
  key: string,
  board: PuzzleBoard,
  rng: Rng,
): GameState {
  const done = { ...state, solvedPlaces: { ...state.solvedPlaces, [key]: true as const } };
  switch (board.kind) {
    case 'riddle': {
      const fresh = (state.dinopedia[board.answer] ?? []).length === 0;
      return {
        ...done,
        coins: done.coins + RIDDLE_COINS,
        hint: fresh ? board.answer : state.hint,
        message: msg(fresh ? 'msg.solved.riddle' : 'msg.solved.riddleKnown', {
          species: board.answer,
          coins: RIDDLE_COINS,
        }),
      };
    }
    case 'stars':
      return {
        ...addEgg(done, rng, true),
        message: msg('msg.solved.stars', { species: board.species }),
      };
    case 'bones':
      return {
        ...done,
        coins: done.coins + BONES_COINS,
        metal: done.metal + BONES_METAL,
        skeletons: { ...done.skeletons, [board.species]: true },
        message: msg('msg.solved.bones', {
          species: board.species,
          coins: BONES_COINS,
          metal: BONES_METAL,
        }),
      };
    default:
      return { ...addEgg(done, rng, false), message: msg('msg.solved.nest') };
  }
}
