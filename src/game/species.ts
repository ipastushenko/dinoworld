import type { DinoColor, Species } from '@/game/types';
import type { Biome } from '@/game/world3d/noise';

export type Diet = 'plants' | 'meat' | 'fish';

/** What a dinosaur does on the farm (see farm/jobs.ts). */
/**
 * What kind of animal it is: most are dinosaurs, but pterosaurs, sea reptiles and the other
 * neighbours of the dinosaurs only lived at the same time.
 */
export type Kin = 'dino' | 'ptero' | 'sea' | 'croc' | 'mammal' | 'amphibian' | 'lizard' | 'turtle';

export type Role =
  'fruit' | 'mail' | 'eggs' | 'plow' | 'guard' | 'star' | 'music' | 'fish' | 'dig' | 'nanny';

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
  /** Lives in water only (sea reptiles): swims, never walks out; on the farm it needs a pool. */
  water: boolean;
  /** Wades into water after fish (spinosaurus, baryonyx). */
  wades: boolean;
  /** Walks in a group. */
  herd: boolean;
  role: Role;
  /** Where it lives: biome and how common it is there. */
  live: readonly (readonly [Biome, number])[];
  /** How far from home (metres) it starts to appear. */
  from: number;
  /** The legendary one: lives nowhere in the wild, only the Dark Town's last cage holds it. */
  legend: boolean;
  /** Dinosaur or one of its neighbours. */
  kin: Kin;
}

type Optional = 'water' | 'wades' | 'herd' | 'flies' | 'legend' | 'kin';
type Spec = Omit<SpeciesInfo, Optional> & Partial<Pick<SpeciesInfo, Optional>>;

const spec = (s: Spec): SpeciesInfo => ({
  flies: false,
  water: false,
  wades: false,
  herd: !s.predator,
  legend: false,
  kin: s.flies ? 'ptero' : s.water ? 'sea' : 'dino',
  ...s,
});

export const SPECIES: Record<Species, SpeciesInfo> = {
  // The first seven.
  trex: spec({
    emoji: '🦖',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.7,
    dartsToSleep: 3,
    runSpeed: 7.5,
    role: 'star',
    live: [
      ['forest', 1],
      ['pine', 2],
      ['rocky', 2],
    ],
    from: 250,
  }),
  longneck: spec({
    emoji: '🦕',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 2.1,
    dartsToSleep: 4,
    runSpeed: 5,
    role: 'fruit',
    live: [
      ['meadow', 4],
      ['forest', 1],
      ['lake', 1],
    ],
    from: 0,
  }),
  raptor: spec({
    emoji: '🐉',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 0.85,
    dartsToSleep: 2,
    runSpeed: 8.5,
    herd: true,
    role: 'eggs',
    live: [
      ['meadow', 1],
      ['forest', 3],
      ['pine', 3],
    ],
    from: 130,
  }),
  triceratops: spec({
    emoji: '🦏',
    rare: true,
    diet: 'plants',
    predator: false,
    size: 1.3,
    dartsToSleep: 3,
    runSpeed: 6,
    role: 'plow',
    live: [
      ['meadow', 3],
      ['forest', 2],
    ],
    from: 60,
  }),
  ptero: spec({
    emoji: '🦅',
    rare: true,
    diet: 'fish',
    predator: false,
    size: 0.9,
    dartsToSleep: 2,
    runSpeed: 7,
    flies: true,
    role: 'mail',
    live: [
      ['meadow', 1],
      ['rocky', 3],
      ['lake', 3],
      ['volcano', 1],
    ],
    from: 150,
  }),
  ankylo: spec({
    emoji: '🐢',
    rare: true,
    diet: 'plants',
    predator: false,
    size: 1.1,
    dartsToSleep: 3,
    runSpeed: 3.5,
    role: 'guard',
    live: [
      ['forest', 2],
      ['pine', 2],
      ['rocky', 2],
    ],
    from: 150,
  }),
  spino: spec({
    emoji: '🐊',
    rare: true,
    diet: 'fish',
    predator: true,
    size: 1.8,
    dartsToSleep: 4,
    runSpeed: 7,
    wades: true,
    role: 'star',
    live: [['lake', 3]],
    from: 300,
  }),

  // Meadows.
  iguanodon: spec({
    emoji: '🦎',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.5,
    dartsToSleep: 3,
    runSpeed: 5.5,
    role: 'fruit',
    live: [
      ['meadow', 3],
      ['forest', 1],
    ],
    from: 40,
  }),
  gallimimus: spec({
    emoji: '🦤',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.2,
    dartsToSleep: 2,
    runSpeed: 9.5,
    role: 'mail',
    live: [
      ['meadow', 3],
      ['desert', 2],
    ],
    from: 90,
  }),
  maiasaura: spec({
    emoji: '🦆',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.4,
    dartsToSleep: 3,
    runSpeed: 5,
    role: 'nanny',
    live: [
      ['meadow', 2],
      ['swamp', 2],
    ],
    from: 60,
  }),

  // Forests.
  stegosaurus: spec({
    emoji: '🐲',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.6,
    dartsToSleep: 4,
    runSpeed: 4,
    role: 'guard',
    live: [
      ['forest', 3],
      ['jungle', 2],
    ],
    from: 120,
  }),
  allosaurus: spec({
    emoji: '🦖',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.5,
    dartsToSleep: 3,
    runSpeed: 7.5,
    role: 'star',
    live: [
      ['forest', 2],
      ['pine', 1],
      ['desert', 1],
    ],
    from: 200,
  }),
  microraptor: spec({
    emoji: '🐦',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.6,
    dartsToSleep: 1,
    runSpeed: 7,
    flies: true,
    role: 'mail',
    live: [
      ['forest', 2],
      ['jungle', 2],
    ],
    from: 100,
  }),

  // Pine woods.
  pachy: spec({
    emoji: '🪖',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.1,
    dartsToSleep: 2,
    runSpeed: 6,
    role: 'dig',
    live: [
      ['pine', 3],
      ['snow', 2],
      ['meadow', 1],
    ],
    from: 120,
  }),
  deinonychus: spec({
    emoji: '🦖',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.1,
    dartsToSleep: 2,
    runSpeed: 8.5,
    herd: true,
    role: 'eggs',
    live: [
      ['pine', 2],
      ['forest', 1],
      ['snow', 1],
    ],
    from: 160,
  }),
  troodon: spec({
    emoji: '🦎',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.8,
    dartsToSleep: 1,
    runSpeed: 8,
    role: 'eggs',
    live: [
      ['pine', 2],
      ['snow', 2],
    ],
    from: 140,
  }),

  // Rocks.
  quetzal: spec({
    emoji: '🦅',
    rare: true,
    diet: 'fish',
    predator: false,
    size: 2.2,
    dartsToSleep: 4,
    runSpeed: 8,
    flies: true,
    role: 'mail',
    live: [
      ['rocky', 2],
      ['desert', 1],
    ],
    from: 350,
  }),
  rhampho: spec({
    emoji: '🦇',
    rare: false,
    diet: 'fish',
    predator: false,
    size: 0.6,
    dartsToSleep: 1,
    runSpeed: 7,
    flies: true,
    role: 'fish',
    live: [
      ['lake', 2],
      ['rocky', 1],
      ['swamp', 1],
    ],
    from: 100,
  }),
  styraco: spec({
    emoji: '🦏',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.3,
    dartsToSleep: 3,
    runSpeed: 5.5,
    role: 'plow',
    live: [
      ['rocky', 2],
      ['meadow', 1],
      ['desert', 1],
    ],
    from: 140,
  }),

  // Lakes: sea reptiles live in the water.
  plesio: spec({
    emoji: '🦕',
    rare: false,
    diet: 'fish',
    predator: false,
    size: 1.6,
    dartsToSleep: 3,
    runSpeed: 4.5,
    water: true,
    role: 'fish',
    live: [['lake', 3]],
    from: 120,
  }),
  mosa: spec({
    emoji: '🐊',
    rare: true,
    diet: 'fish',
    predator: true,
    size: 2.2,
    dartsToSleep: 5,
    runSpeed: 5.5,
    water: true,
    role: 'star',
    live: [['lake', 2]],
    from: 380,
  }),
  ichthyo: spec({
    emoji: '🐬',
    rare: false,
    diet: 'fish',
    predator: false,
    size: 1.2,
    dartsToSleep: 2,
    runSpeed: 6,
    water: true,
    role: 'fish',
    live: [['lake', 3]],
    from: 160,
  }),

  // Deserts.
  protocera: spec({
    emoji: '🐗',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 0.9,
    dartsToSleep: 2,
    runSpeed: 5,
    role: 'plow',
    live: [['desert', 3]],
    from: 180,
  }),
  oviraptor: spec({
    emoji: '🐓',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.9,
    dartsToSleep: 2,
    runSpeed: 8,
    role: 'eggs',
    live: [
      ['desert', 2],
      ['forest', 1],
    ],
    from: 160,
  }),
  carno: spec({
    emoji: '🐂',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.5,
    dartsToSleep: 3,
    runSpeed: 8.5,
    role: 'star',
    live: [
      ['desert', 2],
      ['meadow', 1],
    ],
    from: 220,
  }),
  argentino: spec({
    emoji: '🦕',
    rare: true,
    diet: 'plants',
    predator: false,
    size: 3,
    dartsToSleep: 6,
    runSpeed: 4,
    role: 'fruit',
    live: [
      ['desert', 1],
      ['meadow', 1],
    ],
    from: 420,
  }),

  // Swamps.
  paraso: spec({
    emoji: '🎺',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.5,
    dartsToSleep: 3,
    runSpeed: 5.5,
    role: 'music',
    live: [
      ['swamp', 3],
      ['forest', 1],
    ],
    from: 160,
  }),
  baryonyx: spec({
    emoji: '🐊',
    rare: false,
    diet: 'fish',
    predator: true,
    size: 1.4,
    dartsToSleep: 3,
    runSpeed: 7,
    wades: true,
    role: 'fish',
    live: [
      ['swamp', 3],
      ['lake', 1],
    ],
    from: 200,
  }),
  edmonto: spec({
    emoji: '🦆',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.7,
    dartsToSleep: 4,
    runSpeed: 5,
    role: 'fruit',
    live: [
      ['swamp', 2],
      ['snow', 1],
      ['meadow', 1],
    ],
    from: 150,
  }),

  // Jungles.
  diplodocus: spec({
    emoji: '🦕',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 2.4,
    dartsToSleep: 5,
    runSpeed: 4.5,
    role: 'fruit',
    live: [
      ['jungle', 3],
      ['forest', 1],
    ],
    from: 200,
  }),
  compy: spec({
    emoji: '🦎',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.45,
    dartsToSleep: 1,
    runSpeed: 8,
    role: 'eggs',
    live: [
      ['jungle', 3],
      ['forest', 1],
    ],
    from: 120,
  }),
  dilopho: spec({
    emoji: '🦖',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.2,
    dartsToSleep: 3,
    runSpeed: 8,
    role: 'guard',
    live: [
      ['jungle', 2],
      ['swamp', 1],
    ],
    from: 200,
  }),

  // Snow.
  cryolopho: spec({
    emoji: '🦖',
    rare: false,
    diet: 'meat',
    predator: true,
    size: 1.4,
    dartsToSleep: 3,
    runSpeed: 7.5,
    role: 'guard',
    live: [
      ['snow', 3],
      ['pine', 1],
    ],
    from: 250,
  }),
  leaellyna: spec({
    emoji: '🦎',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 0.7,
    dartsToSleep: 1,
    runSpeed: 7.5,
    role: 'nanny',
    live: [['snow', 3]],
    from: 200,
  }),
  edmontonia: spec({
    emoji: '🐢',
    rare: false,
    diet: 'plants',
    predator: false,
    size: 1.2,
    dartsToSleep: 4,
    runSpeed: 3.5,
    role: 'guard',
    live: [
      ['snow', 1],
      ['pine', 1],
      ['forest', 1],
    ],
    from: 170,
  }),

  // Volcanoes.
  therizino: spec({
    emoji: '🦥',
    rare: true,
    diet: 'plants',
    predator: false,
    size: 1.9,
    dartsToSleep: 4,
    runSpeed: 5,
    role: 'dig',
    live: [
      ['volcano', 2],
      ['jungle', 1],
      ['forest', 1],
    ],
    from: 300,
  }),
  giganoto: spec({
    emoji: '🦖',
    rare: true,
    diet: 'meat',
    predator: true,
    size: 2.1,
    dartsToSleep: 5,
    runSpeed: 8,
    role: 'star',
    live: [
      ['volcano', 3],
      ['desert', 1],
    ],
    from: 450,
  }),
  // Neighbours of the dinosaurs: they lived at the same time, but they are not dinosaurs.
  deinosuchus: spec({
    emoji: '🐊',
    rare: true,
    diet: 'meat',
    predator: true,
    size: 1.7,
    dartsToSleep: 4,
    runSpeed: 6,
    wades: true,
    role: 'fish',
    kin: 'croc',
    live: [
      ['swamp', 2],
      ['lake', 1],
    ],
    from: 260,
  }),
  archelon: spec({
    emoji: '🐢',
    rare: true,
    diet: 'fish',
    predator: false,
    size: 1.5,
    dartsToSleep: 3,
    runSpeed: 3.5,
    water: true,
    role: 'nanny',
    kin: 'turtle',
    live: [['lake', 2]],
    from: 200,
  }),
  repenomamus: spec({
    emoji: '🦡',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.6,
    dartsToSleep: 1,
    runSpeed: 7,
    role: 'dig',
    kin: 'mammal',
    live: [
      ['forest', 2],
      ['pine', 2],
    ],
    from: 70,
  }),
  koolasuchus: spec({
    emoji: '🦎',
    rare: true,
    diet: 'fish',
    predator: false,
    size: 1.3,
    dartsToSleep: 3,
    runSpeed: 3,
    role: 'fish',
    kin: 'amphibian',
    live: [['snow', 2]],
    from: 300,
  }),
  beelzebufo: spec({
    emoji: '🐸',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.7,
    dartsToSleep: 1,
    runSpeed: 5,
    herd: false,
    role: 'music',
    kin: 'amphibian',
    live: [
      ['jungle', 2],
      ['swamp', 2],
    ],
    from: 120,
  }),
  estesia: spec({
    emoji: '🦎',
    rare: false,
    diet: 'meat',
    predator: false,
    size: 0.8,
    dartsToSleep: 2,
    runSpeed: 7.5,
    herd: false,
    role: 'guard',
    kin: 'lizard',
    live: [['desert', 2]],
    from: 150,
  }),

  // The legend: freed from the poachers' tower at the very end.
  tyrannotitan: spec({
    emoji: '🐲',
    rare: true,
    diet: 'meat',
    predator: true,
    size: 2.4,
    dartsToSleep: 6,
    runSpeed: 8,
    role: 'guard',
    live: [],
    from: 0,
    legend: true,
  }),
};

export const DINO_COLORS = ['normal', 'gold', 'white', 'striped', 'spotted', 'black'] as const;
export const COLOR_INFO: Record<DinoColor, { emoji: string }> = {
  normal: { emoji: '' },
  gold: { emoji: '✨' },
  white: { emoji: '❄️' },
  striped: { emoji: '🦓' },
  spotted: { emoji: '🐆' },
  black: { emoji: '🖤' },
  rainbow: { emoji: '🌈' },
  crystal: { emoji: '💎' },
  glow: { emoji: '💡' },
};

/** Rare colours of wild dinosaurs and of rare eggs. */
export const WILD_RARE_COLORS = [
  'gold',
  'white',
  'striped',
  'spotted',
  'black',
] as const satisfies readonly DinoColor[];

/** Darts that put this dinosaur to sleep. */
export const dartsToSleep = (species: Species, baby: boolean) =>
  baby ? 1 : SPECIES[species].dartsToSleep;

/** Every kind, the legend too (for tables keyed by kind). */
export const EVERY_SPECIES = Object.keys(SPECIES) as Species[];
/** The kinds that live in the valley: the Dinopedia list, eggs, quests and cages. */
export const ALL_SPECIES = EVERY_SPECIES.filter((s) => !SPECIES[s].legend);
/** The legendary dinosaur of the finale. */
export const LEGEND: Species = 'tyrannotitan';
export const COMMON_SPECIES = ALL_SPECIES.filter((s) => !SPECIES[s].rare);
export const RARE_SPECIES = ALL_SPECIES.filter((s) => SPECIES[s].rare);
/** Chance that an egg found in a bush holds a rare dinosaur. */
export const BUSH_RARE_CHANCE = 0.2;

/** Hero steps an egg needs to hatch. */
export const HATCH_STEPS = 15;
/** Meals a baby needs to grow up. */
export const MEALS_TO_GROW = 3;
