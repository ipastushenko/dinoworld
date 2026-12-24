import type { FarmKind } from '@/game/farm/catalog';
import type { FarmBuilding } from '@/game/farm/layout';
import type { FieldPuzzle, Poachers } from '@/game/poachers';
import type { ActivePuzzle } from '@/game/puzzles';
import type { Quest } from '@/game/quests';
import type { Msg } from '@/i18n/msg';

export type Species =
  | 'trex'
  | 'longneck'
  | 'raptor'
  | 'triceratops'
  | 'ptero'
  | 'ankylo'
  | 'spino'
  | 'iguanodon'
  | 'gallimimus'
  | 'maiasaura'
  | 'stegosaurus'
  | 'allosaurus'
  | 'microraptor'
  | 'pachy'
  | 'deinonychus'
  | 'troodon'
  | 'quetzal'
  | 'rhampho'
  | 'styraco'
  | 'plesio'
  | 'mosa'
  | 'ichthyo'
  | 'protocera'
  | 'oviraptor'
  | 'carno'
  | 'argentino'
  | 'paraso'
  | 'baryonyx'
  | 'edmonto'
  | 'diplodocus'
  | 'compy'
  | 'dilopho'
  | 'cryolopho'
  | 'leaellyna'
  | 'edmontonia'
  | 'therizino'
  | 'giganoto';
export type Screen = 'forest' | 'city';
export type CityTab = 'farm' | 'quests' | 'nest' | 'shop' | 'work' | 'pedia';
export type DinoColor = 'normal' | 'gold' | 'white' | 'striped' | 'spotted' | 'black';

export interface Egg {
  id: number;
  species: Species;
  stepsLeft: number;
  rare: boolean;
  /** Eggs laid on the farm may hold a rare colour. */
  color: DinoColor;
}

/** A dinosaur in our nest; it is grown up once it has eaten MEALS_TO_GROW meals. */
export interface Dino {
  id: number;
  species: Species;
  meals: number;
  color: DinoColor;
  /** The pen it lives in (a farm building id), or null while it waits for one. */
  pen: number | null;
  /** 1 just fed … 0 very hungry. */
  fullness: number;
  /** Seconds of work towards the next thing its job brings. */
  work: number;
  /** How many times its job brought something (the farm shows a little "+🥕"). */
  made: number;
}

export interface FarmState {
  buildings: FarmBuilding[];
  nextId: number;
  /** The most stars the farm ever had (stars never go away, so built things stay open). */
  stars: number;
  /** Seconds the farm has lived. */
  clock: number;
  /** Visitors who came, ever. */
  visitors: number;
  /** Seconds towards the next visitor. */
  visitAt: number;
}

/** Things the player has done, counted for the quests. */
export interface Tally {
  caught: Partial<Record<Species, number>>;
  grown: number;
  hatched: number;
  built: Partial<Record<FarmKind, number>>;
  puzzles: number;
  /** Poachers' camps freed. */
  freed: number;
}

export interface Upgrades {
  /** 🎯 Darts fly further. */
  range: boolean;
  /** 🌫️ F throws a sleep cloud. */
  cloud: boolean;
  /** 🪤 T sets a net trap. */
  net: boolean;
}

/** Species and colours the player has had: caught, hatched or bred. */
export type Dinopedia = Partial<Record<Species, DinoColor[]>>;

export interface GameState {
  seed: number;
  /** Seed of the 3D world; never changes during a game. */
  worldSeed: number;
  /** Walking distance in steps (one step = STEP_METERS of walking). */
  steps: number;
  eggs: Egg[];
  dinos: Dino[];
  /** 🍖 Meat and fish: food for meat and fish eaters. */
  food: number;
  /** 🥕 Vegetables and berries: food for plant eaters. */
  veg: number;
  feasts: number;
  coins: number;
  darts: number;
  nets: number;
  upgrades: Upgrades;
  dinopedia: Dinopedia;
  planks: number;
  metal: number;
  farm: FarmState;
  tally: Tally;
  quests: Quest[];
  /** The farm dinosaur the hero rides, or null. */
  riding: number | null;
  cityTab: CityTab;
  puzzle: ActivePuzzle | null;
  poachers: Poachers;
  /** A lock or a power puzzle out in the world (the forest waits while it is open). */
  field: FieldPuzzle | null;
  screen: Screen;
  message: Msg | null;
  nextId: number;
}
