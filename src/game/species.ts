import type { DinoColor, Species } from '@/game/types';

export type Diet = 'plants' | 'meat' | 'fish';

export interface SpeciesInfo {
  emoji: string;
  /** Rare species are found further away and hatch from rare eggs. */
  rare: boolean;
  diet: Diet;
  /** Predators chase the hero; everybody else runs away. */
  predator: boolean;
  /** Size of the model (1 = about as tall as the hero). */
  size: number;
  /** Darts needed to put a grown-up to sleep (a baby always needs one). */
  dartsToSleep: number;
  /** Running speed in metres per second when fleeing or chasing. */
  runSpeed: number;
  /** Flies above the ground. */
  flies: boolean;
}

export const SPECIES: Record<Species, SpeciesInfo> = {
  trex: {
    emoji: '🦖',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.7,
    dartsToSleep: 3,
    runSpeed: 7.5,
    flies: false,
  },
  longneck: {
    emoji: '🦕',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 2.1,
    dartsToSleep: 4,
    runSpeed: 5,
    flies: false,
  },
  raptor: {
    emoji: '🐉',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 0.85,
    dartsToSleep: 2,
    runSpeed: 8.5,
    flies: false,
  },
  triceratops: {
    emoji: '🦏',
    rare: true,
    diet: 'plants',
    predator: false,
    size: 1.3,
    dartsToSleep: 3,
    runSpeed: 6,
    flies: false,
  },
  ptero: {
    emoji: '🦅',
    rare: true,
    diet: 'fish',
    predator: false,
    size: 0.9,
    dartsToSleep: 2,
    runSpeed: 7,
    flies: true,
  },
  ankylo: {
    emoji: '🐢',
    rare: true,
    diet: 'plants',
    predator: false,
    size: 1.1,
    dartsToSleep: 3,
    runSpeed: 3.5,
    flies: false,
  },
  spino: {
    emoji: '🐊',
    rare: true,
    diet: 'fish',
    predator: true,
    size: 1.8,
    dartsToSleep: 4,
    runSpeed: 7,
    flies: false,
  },
};

export const DINO_COLORS = ['normal', 'gold', 'white', 'striped'] as const;
export const COLOR_INFO: Record<DinoColor, { emoji: string }> = {
  normal: { emoji: '' },
  gold: { emoji: '✨' },
  white: { emoji: '❄️' },
  striped: { emoji: '🦓' },
};

/** Darts that put this dinosaur to sleep. */
export const dartsToSleep = (species: Species, baby: boolean) =>
  baby ? 1 : SPECIES[species].dartsToSleep;

export const ALL_SPECIES = Object.keys(SPECIES) as Species[];
export const COMMON_SPECIES = ALL_SPECIES.filter((s) => !SPECIES[s].rare);
export const RARE_SPECIES = ALL_SPECIES.filter((s) => SPECIES[s].rare);
/** Chance that an egg found in a bush holds a rare dinosaur. */
export const BUSH_RARE_CHANCE = 0.2;

/** Hero steps an egg needs to hatch. */
export const HATCH_STEPS = 15;
/** Meals a baby needs to grow up. */
export const MEALS_TO_GROW = 3;
