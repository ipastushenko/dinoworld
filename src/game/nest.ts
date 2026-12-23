import { pick, type Rng } from '@/game/rng';
import {
  BUSH_RARE_CHANCE,
  COMMON_SPECIES,
  HATCH_STEPS,
  MEALS_TO_GROW,
  RARE_SPECIES,
  SPECIES,
} from '@/game/species';
import type { Dino, DinoColor, Dinopedia, Egg, GameState, Species } from '@/game/types';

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
      });
    else remaining.push({ ...egg, stepsLeft });
  }
  return { eggs: remaining, hatched };
}

function growMessage(dino: Dino): string {
  const info = SPECIES[dino.species];
  return `Ура! ${info.emoji} ${info.name} вырос!`;
}

export function feedDino(state: GameState, dinoId: number): GameState {
  const dino = state.dinos.find((d) => d.id === dinoId);
  if (!dino) return state;
  const info = SPECIES[dino.species];
  if (isAdult(dino)) return { ...state, message: `${info.emoji} уже взрослый и сытый!` };
  const kind = info.diet === 'plants' ? 'veg' : 'food';
  if (state[kind] < 1) {
    return {
      ...state,
      message:
        kind === 'veg'
          ? 'Нет 🥕! Собери ягоды 🍓 в лесу, морковку на грядке или купи в магазине.'
          : 'Нет 🍖! Найди мясо в лесу, налови рыбы или купи в магазине.',
    };
  }
  const fed = { ...dino, meals: dino.meals + 1, fullness: 1 };
  return {
    ...state,
    [kind]: state[kind] - 1,
    dinos: state.dinos.map((d) => (d.id === dinoId ? fed : d)),
    message: isAdult(fed) ? growMessage(fed) : `Ням-ням! ${info.emoji} съел вкусняшку.`,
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
/** Remembers a species and colour in the Dinopedia. */
export function recordDino(pedia: Dinopedia, species: Species, color: DinoColor): Dinopedia {
  const known = pedia[species] ?? [];
  return known.includes(color) ? pedia : { ...pedia, [species]: [...known, color] };
}

export function addEgg(state: GameState, rng: Rng, rare: boolean): GameState {
  const rareInside = rng.next() < BUSH_RARE_CHANCE || rare;
  const species = pick(rng, rareInside ? RARE_SPECIES : COMMON_SPECIES) ?? 'trex';
  return {
    ...state,
    eggs: [
      ...state.eggs,
      { id: state.nextId, species, stepsLeft: HATCH_STEPS, rare, color: 'normal' },
    ],
    nextId: state.nextId + 1,
  };
}
