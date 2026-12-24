import { newPuzzle, puzzleMove, type ActivePuzzle } from '@/game/puzzles';
import { pick, type Rng } from '@/game/rng';
import { HATCH_STEPS, SPECIES } from '@/game/species';
import type { Dino, DinoColor, Egg, GameState, Species } from '@/game/types';
import { msg } from '@/i18n/msg';

/** A new kind the child made: the body of one species, the head and features of another. */
export interface Hybrid {
  id: number;
  /** The name the child gave it (in whatever language it was typed). */
  name: string;
  body: Species;
  parts: Species;
}

export interface LabState {
  /** Species whose DNA puzzle was solved. */
  studied: Species[];
  /** The DNA puzzle on the table, and whose DNA it is. */
  study: { species: Species; puzzle: ActivePuzzle } | null;
  hybrids: Hybrid[];
}

export const createLab = (): LabState => ({ studied: [], study: null, hybrids: [] });

/** Colours that only the lab makes. */
export const LAB_COLORS = ['rainbow', 'crystal', 'glow'] as const satisfies readonly DinoColor[];
/** Chance that a lab egg comes out in a lab colour. */
export const LAB_COLOR_CHANCE = 0.4;
/** What one cross costs. */
export const CROSS_COINS = 25;
export const MAX_NAME = 24;

export const hasLab = (state: GameState) => state.farm.buildings.some((b) => b.kind === 'lab');

/** Species found in the valley (in the Dinopedia) whose DNA is not studied yet. */
export function studyable(state: GameState): Species[] {
  return (Object.keys(state.dinopedia) as Species[]).filter(
    (s) => (state.dinopedia[s] ?? []).length > 0 && !state.lab.studied.includes(s),
  );
}

/** Puts a species' DNA puzzle on the table (rare kinds have a longer ladder). */
export function startStudy(state: GameState, species: Species, rng: Rng): GameState {
  if (!hasLab(state) || !studyable(state).includes(species)) return state;
  const puzzle = newPuzzle('dna', SPECIES[species].rare ? 'hard' : 'easy', rng);
  return { ...state, lab: { ...state.lab, study: { species, puzzle } } };
}

export function studyMove(state: GameState, index: number): GameState {
  const study = state.lab.study;
  if (!study) return state;
  const puzzle = puzzleMove(study.puzzle, index);
  if (puzzle === study.puzzle) return state;
  if (!puzzle.solved) return { ...state, lab: { ...state.lab, study: { ...study, puzzle } } };
  return {
    ...state,
    lab: {
      ...state.lab,
      study: { ...study, puzzle },
      studied: [...state.lab.studied, study.species],
    },
    message: msg('msg.lab.studied', { species: study.species, moves: puzzle.moves }),
  };
}

export const closeStudy = (state: GameState): GameState => ({
  ...state,
  lab: { ...state.lab, study: null },
});

/** Glues two names: the first half of one and the second half of the other. */
export function gluedName(a: string, b: string): string {
  const first = a.slice(0, Math.ceil(a.length / 2));
  const second = b.slice(Math.floor(b.length / 2));
  const name = (first + second).toLowerCase();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Why a cross cannot be made now (null: it can). */
export function crossProblem(
  state: GameState,
  body: Species,
  parts: Species,
): 'lab' | 'study' | 'same' | 'coins' | 'water' | null {
  if (!hasLab(state)) return 'lab';
  if (!state.lab.studied.includes(body) || !state.lab.studied.includes(parts)) return 'study';
  if (body === parts) return 'same';
  // A sea reptile's head on a land body (or the other way round) would not live.
  if (SPECIES[body].water !== SPECIES[parts].water) return 'water';
  if (state.coins < CROSS_COINS) return 'coins';
  return null;
}

/** Crosses two studied species: an egg of a new kind goes to the nest. */
export function cross(
  state: GameState,
  body: Species,
  parts: Species,
  name: string,
  rng: Rng,
): GameState {
  if (crossProblem(state, body, parts)) return state;
  const known = state.lab.hybrids.find((h) => h.body === body && h.parts === parts);
  const clean = name.trim().slice(0, MAX_NAME);
  const hybrid: Hybrid = known ?? {
    id: state.nextId,
    name: clean || gluedName(body, parts),
    body,
    parts,
  };
  const color: DinoColor =
    rng.next() < LAB_COLOR_CHANCE ? (pick(rng, LAB_COLORS) ?? 'rainbow') : 'normal';
  const egg: Egg = {
    id: state.nextId + 1,
    species: body,
    stepsLeft: HATCH_STEPS,
    rare: true,
    color,
    hybrid: { id: hybrid.id, parts },
  };
  return {
    ...state,
    coins: state.coins - CROSS_COINS,
    nextId: state.nextId + 2,
    eggs: [...state.eggs, egg],
    lab: { ...state.lab, hybrids: known ? state.lab.hybrids : [...state.lab.hybrids, hybrid] },
    message: msg(known ? 'msg.lab.again' : 'msg.lab.new', { name: hybrid.name }),
  };
}

export const hybridOf = (state: Pick<GameState, 'lab'>, d: Pick<Dino, 'hybrid'>) =>
  d.hybrid ? state.lab.hybrids.find((h) => h.id === d.hybrid?.id) : undefined;

/** One key per kind: a species, or a lab discovery. */
export const kindKey = (d: Pick<Dino, 'species' | 'hybrid'>): string =>
  d.hybrid ? `lab${d.hybrid.id}` : d.species;
