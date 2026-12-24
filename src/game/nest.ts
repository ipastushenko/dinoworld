import { hybridOf } from '@/game/lab';
import { pick, type Rng } from '@/game/rng';
import {
  BUSH_RARE_CHANCE,
  COMMON_SPECIES,
  HATCH_STEPS,
  MEALS_TO_GROW,
  RARE_SPECIES,
  SPECIES,
  WILD_RARE_COLORS,
} from '@/game/species';
import type { Dino, DinoColor, Dinopedia, Egg, GameState, Species } from '@/game/types';
import { msg, type Msg } from '@/i18n/msg';

export function isAdult(dino: Dino): boolean {
  return dino.meals >= MEALS_TO_GROW;
}

export function adultDinos(dinos: readonly Dino[]): Dino[] {
  return dinos.filter(isAdult);
}

/** One hero step: every egg gets closer to hatching; ready eggs become babies. */
export function tickEggs(eggs: readonly Egg[]): { eggs: Egg[]; hatched: Dino[] } {
  const remaining: Egg[] = [];
  const hatched: Dino[] = [];
  for (const egg of eggs) {
    const stepsLeft = egg.stepsLeft - 1;
    if (stepsLeft <= 0)
      hatched.push({
        id: egg.id,
        species: egg.species,
        meals: 0,
        color: egg.color,
        pen: null,
        fullness: 1,
        work: 0,
        made: 0,
        ...(egg.hybrid ? { hybrid: egg.hybrid } : {}),
      });
    else remaining.push({ ...egg, stepsLeft });
  }
  return { eggs: remaining, hatched };
}

const growMessage = (dino: Dino): Msg => msg('msg.grown', { species: dino.species });

export function feedDino(state: GameState, dinoId: number): GameState {
  const dino = state.dinos.find((d) => d.id === dinoId);
  if (!dino) return state;
  const info = SPECIES[dino.species];
  if (isAdult(dino)) return { ...state, message: msg('msg.feed.adult', { species: dino.species }) };
  const kind = info.diet === 'plants' ? 'veg' : 'food';
  if (state[kind] < 1) {
    return {
      ...state,
      message: msg(kind === 'veg' ? 'msg.feed.noVeg' : 'msg.feed.noFood'),
    };
  }
  const fed = { ...dino, meals: dino.meals + 1, fullness: 1 };
  return {
    ...state,
    [kind]: state[kind] - 1,
    dinos: state.dinos.map((d) => (d.id === dinoId ? fed : d)),
    message: isAdult(fed) ? growMessage(fed) : msg('msg.feed.yum', { species: dino.species }),
  };
}

/** A big feast grows a baby up at once. */
export function feastDino(state: GameState, dinoId: number): GameState {
  const dino = state.dinos.find((d) => d.id === dinoId);
  if (!dino || isAdult(dino) || state.feasts < 1) return state;
  const fed = { ...dino, meals: MEALS_TO_GROW };
  return {
    ...state,
    feasts: state.feasts - 1,
    dinos: state.dinos.map((d) => (d.id === dinoId ? fed : d)),
    message: growMessage(fed),
  };
}

/** Adds an egg to the nest. A rare egg always holds a rare dinosaur; bush eggs sometimes do. */
/** The message for a hatched baby (a lab egg says the new kind's name). */
export function hatchNote(
  state: Pick<GameState, 'lab'>,
  baby: Dino,
  key: 'msg.hatched' | 'msg.incubator.hatched',
): Msg {
  const hybrid = hybridOf(state, baby);
  return hybrid
    ? msg('msg.lab.hatched', { name: hybrid.name })
    : msg(key, { species: baby.species });
}

/** Records hatched babies in the Dinopedia (lab kinds have their own page). */
export const recordHatched = (pedia: Dinopedia, babies: readonly Dino[]): Dinopedia =>
  babies.reduce((p, d) => (d.hybrid ? p : recordDino(p, d.species, d.color)), pedia);

/** Remembers a species and colour in the Dinopedia. */
export function recordDino(pedia: Dinopedia, species: Species, color: DinoColor): Dinopedia {
  const known = pedia[species] ?? [];
  return known.includes(color) ? pedia : { ...pedia, [species]: [...known, color] };
}

/** Colours a rare egg may hatch in. */
export const RARE_COLORS = WILD_RARE_COLORS;

export function addEgg(state: GameState, rng: Rng, rare: boolean): GameState {
  const rareInside = rng.next() < BUSH_RARE_CHANCE || rare;
  const species = pick(rng, rareInside ? RARE_SPECIES : COMMON_SPECIES) ?? 'trex';
  // A rare egg (glowing or from the shop) always hatches a rare colour.
  const color: DinoColor = rare ? (pick(rng, RARE_COLORS) ?? 'gold') : 'normal';
  return {
    ...state,
    eggs: [...state.eggs, { id: state.nextId, species, stepsLeft: HATCH_STEPS, rare, color }],
    nextId: state.nextId + 1,
  };
}
