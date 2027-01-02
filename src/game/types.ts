import type { Arch } from '@/game/arch';
import type { CollectionId } from '@/game/collections';
import type { MapMark, MapSeen } from '@/game/explore';
import type { FarmKind } from '@/game/farm/catalog';
import type { FarmBuilding } from '@/game/farm/layout';
import type { LabState } from '@/game/lab';
import type { Outfit } from '@/game/outfit';
import type { Photo } from '@/game/photos';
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
  | 'giganoto'
  | 'deinosuchus'
  | 'archelon'
  | 'repenomamus'
  | 'koolasuchus'
  | 'beelzebufo'
  | 'estesia'
  | 'tyrannotitan'
  | 'amargasaurus'
  | 'kentrosaurus'
  | 'nigersaurus'
  | 'utahraptor'
  | 'ceratosaurus'
  | 'megalosaurus'
  | 'corythosaurus'
  | 'lambeosaurus'
  | 'chasmosaurus'
  | 'psittacosaurus'
  | 'hypsilophodon'
  | 'yutyrannus'
  | 'suchomimus'
  | 'ouranosaurus'
  | 'sauropelta'
  | 'euoplocephalus'
  | 'brachiosaurus'
  | 'apatosaurus'
  | 'camarasaurus'
  | 'saltasaurus'
  | 'coelophysis'
  | 'herrerasaurus'
  | 'eoraptor'
  | 'dakotaraptor'
  | 'albertosaurus'
  | 'daspletosaurus'
  | 'tarbosaurus'
  | 'majungasaurus'
  | 'concavenator'
  | 'shunosaurus'
  | 'mamenchisaurus'
  | 'centrosaurus'
  | 'pentaceratops'
  | 'einiosaurus'
  | 'minmi'
  | 'gastonia'
  | 'tenontosaurus'
  | 'muttaburrasaurus'
  | 'pteranodon'
  | 'tapejara'
  | 'dsungaripterus'
  | 'tupandactylus'
  | 'nyctosaurus'
  | 'anhanguera'
  | 'elasmosaurus'
  | 'liopleurodon'
  | 'tylosaurus'
  | 'kronosaurus'
  | 'dakosaurus'
  | 'sarcosuchus'
  | 'simosuchus'
  | 'didelphodon'
  | 'castorocauda'
  | 'protostega'
  | 'metoposaurus'
  | 'palaeosaniwa';
export type Screen = 'forest' | 'city';
/** A tent of the research camp, or the lab (opened at the lab on the farm). */
export type CityTab = 'quests' | 'nest' | 'shop' | 'work' | 'pedia' | 'lab';
export type DinoColor =
  | 'normal'
  | 'gold'
  | 'white'
  | 'striped'
  | 'spotted'
  | 'black'
  // Only from the lab:
  | 'rainbow'
  | 'crystal'
  | 'glow';

/** A new kind made in the lab: the body of one species with the head and features of another. */
export interface HybridTag {
  /** Which discovery it is (GameState.lab.hybrids). */
  id: number;
  /** The species that gave the head, crests, horns and plates. */
  parts: Species;
}

export interface Egg {
  id: number;
  species: Species;
  stepsLeft: number;
  rare: boolean;
  /** Eggs laid on the farm may hold a rare colour. */
  color: DinoColor;
  /** An egg from the lab: a new kind (`species` is its body). */
  hybrid?: HybridTag;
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
  /** A new kind from the lab (`species` is its body). */
  hybrid?: HybridTag;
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
  /**
   * Cells the farm has grown on every side (0…FARM_GROW_MAX). Buildings count their cells
   * from the corner of the grown farm, so growing shifts every building's i and j.
   */
  grow: number;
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
  /** Packs of metal bought in the shop (it gets dearer). */
  metal?: number;
  /** Photos: kinds photographed for the first time, at night, and asleep (by kind). */
  photoKinds?: number;
  photoNight?: number;
  photoSleep?: Partial<Record<Species, number>>;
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

/** E at the farm board, or at a dinosaur strolling in its pen. */
export type FarmMenu = { kind: 'board' } | { kind: 'dino'; id: number };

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
  /** ⛏️ Bought in the shop: the veins in the mines can be dug (the axe the explorer has). */
  pickaxe?: boolean;
  farm: FarmState;
  tally: Tally;
  quests: Quest[];
  /** The farm dinosaur the hero rides, or null. */
  riding: number | null;
  cityTab: CityTab;
  puzzle: ActivePuzzle | null;
  /** The lab: studied DNA, the puzzle on the table, the new kinds made. */
  lab: LabState;
  poachers: Poachers;
  /** A lock or a power puzzle out in the world (the forest waits while it is open). */
  field: FieldPuzzle | null;
  /** The farm board or a farm dinosaur's card, open in the forest (the forest waits). */
  farmMenu: FarmMenu | null;
  /** Flasks of lost labs already opened (each holds one rare dinosaur). */
  flasks: Record<string, true>;
  /** Pages of the lost expedition's diary found: page number → the spot it lay in. */
  diary: Record<number, string>;
  /** Tom's maps read: note number → the map it came from. */
  maps: Record<number, string>;
  /** A volcano was seen erupting (its note is in Mira's book). Missing in older saves. */
  volcanoSeen?: true;
  /** Dinopedia sets already completed (their rewards are given). */
  collections: CollectionId[];
  /** What the explorer wears (hats and backpacks from the shop). */
  outfit: Outfit;
  /** Kinds just seen for the first time, waiting to be shown on the big "new kind!" card. */
  newKinds: NewKind[];
  /** Mystery places whose puzzle (or stash) is done; stones have a day and a night one. */
  solvedPlaces: Record<string, true>;
  /** Skeletons put together at the giant bones (a 🦴 mark in the Dinopedia). */
  skeletons: Partial<Record<Species, true>>;
  /** Archaeology: the open dig sites and the finds collected (see arch.ts). */
  arch: Arch;
  /** A kind the stones told about: a 🎯 sign on the compass until it is in the Dinopedia. */
  hint: Species | null;
  /** The herd some studied tracks lead to: a 🎯 on the compass until one of that kind is caught. */
  track: { species: Species; x: number; z: number } | null;
  /** The farm dinosaur that walks along with the hero (see buddy.ts). */
  buddy: number | null;
  /** The big map: explored 40 m cells (hex bits) of the block around home, what was seen on
   * the way, own marks. */
  explored: string;
  /** Explored blocks further away, by "i,j" (the valley has no end; see explore.ts). */
  exploredFar: Record<string, string>;
  mapSeen: Record<string, MapSeen>;
  marks: MapMark[];
  /** What the photos in the album show (the pictures are in the browser's storage). */
  photos: Photo[];
  /** Kinds photographed (a "seen" card in the Dinopedia before they are caught). */
  seen: Partial<Record<Species, true>>;
  /** What the buddy sniffed out last: a 🐾 on the compass until the hero gets there. */
  sniff: { x: number; z: number; what: 'crate' | 'page' | 'place' } | null;
  screen: Screen;
  message: Msg | null;
  nextId: number;
}

/** A kind new to the Dinopedia (or a new lab kind, by its number in the lab). */
export type NewKind = { species: Species; color: DinoColor } | { hybrid: number };
