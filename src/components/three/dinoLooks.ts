import type { Species } from '@/game/types';

export interface Palette {
  main: string;
  light: string;
  accent: string;
}

/** How the body stands: on two legs, on four, in the air or in the water. */
export type Stance = 'biped' | 'quad' | 'flyer' | 'swimmer';

/** The shape of the head. */
export type Head = 'big' | 'slim' | 'long' | 'duck' | 'beak' | 'dome' | 'small' | 'box';

/** Extra parts a body can have. */
export type Feature =
  | 'horns'
  | 'noseHorn'
  | 'browHorns'
  | 'frill'
  | 'smallFrill'
  | 'spikeFrill'
  | 'sail'
  | 'crest'
  | 'doubleCrest'
  | 'tubeCrest'
  | 'fanCrest'
  | 'plates'
  | 'thagomizer'
  | 'club'
  | 'armor'
  | 'shoulderSpikes'
  | 'claws'
  | 'thumbs'
  | 'tinyArms'
  | 'feathers'
  | 'tailFin'
  | 'dorsalFin'
  | 'tailVane'
  /** A turtle's shell over the back. */
  | 'shell'
  /** Round ears of a little furry animal. */
  | 'ears'
  /** Eyes up on top of the head, like a crocodile's or a frog's. */
  | 'eyeBumps';

/**
 * A body plan from a few numbers: one builder draws every species (and, later, the lab's
 * hybrids, which take the body of one look and the features of another).
 */
export interface Look {
  stance: Stance;
  palette: Palette;
  /** Body radius and length (metres for size 1). */
  r: number;
  len: number;
  /** Leg length (how high the hips are). */
  hip: number;
  /** Neck length: 0 short … 2 long like a sauropod. */
  neck: number;
  head: Head;
  /** Tail length. */
  tail: number;
  features: readonly Feature[];
}

const look = (l: Partial<Look> & Pick<Look, 'stance' | 'palette'>): Look => ({
  r: 0.38,
  len: 0.8,
  hip: 1,
  neck: 0,
  head: 'slim',
  tail: 1.5,
  features: [],
  ...l,
});

const pal = (main: string, light: string, accent: string): Palette => ({ main, light, accent });

/**
 * A lab kind: the body (stance, size, neck, legs) of one look with the head, crests, horns,
 * plates and tail decorations of the other. Its colours: the body's, with the other's accent.
 */
export function mixLook(body: Look, parts: Look): Look {
  return {
    ...body,
    head: parts.head,
    features: parts.features,
    palette: { main: body.palette.main, light: body.palette.light, accent: parts.palette.main },
  };
}

export const LOOKS: Record<Species, Look> = {
  trex: look({
    stance: 'biped',
    palette: pal('#6f8f3a', '#c9c48a', '#4c6a28'),
    head: 'big',
    tail: 1.6,
    features: ['tinyArms'],
  }),
  raptor: look({
    stance: 'biped',
    palette: pal('#c07a3a', '#ecd2a8', '#7a3f1c'),
    r: 0.26,
    len: 0.7,
    hip: 0.85,
    head: 'slim',
    features: ['crest'],
  }),
  spino: look({
    stance: 'biped',
    palette: pal('#3f7a72', '#b8d4c4', '#c4543a'),
    head: 'long',
    tail: 1.6,
    features: ['sail'],
  }),
  longneck: look({
    stance: 'quad',
    palette: pal('#7f9fba', '#d7e2ea', '#5a7690'),
    r: 0.55,
    len: 1,
    hip: 1.2,
    neck: 1.9,
    head: 'small',
    tail: 2.4,
  }),
  triceratops: look({
    stance: 'quad',
    palette: pal('#b8865a', '#efdcb8', '#8a4a2a'),
    r: 0.48,
    len: 0.8,
    hip: 0.75,
    head: 'box',
    tail: 1.1,
    features: ['frill', 'horns'],
  }),
  ankylo: look({
    stance: 'quad',
    palette: pal('#8a8058', '#d8cfa8', '#5a5038'),
    r: 0.5,
    len: 0.8,
    hip: 0.55,
    head: 'box',
    tail: 1.2,
    features: ['armor', 'club'],
  }),
  ptero: look({
    stance: 'flyer',
    palette: pal('#b35f5a', '#f0c8b8', '#e8b040'),
    r: 0.16,
    head: 'beak',
    features: ['crest'],
  }),

  iguanodon: look({
    stance: 'biped',
    palette: pal('#7a9a5a', '#d8e0b0', '#4f6a38'),
    r: 0.4,
    len: 0.9,
    hip: 1,
    neck: 0.2,
    head: 'duck',
    features: ['thumbs'],
  }),
  gallimimus: look({
    stance: 'biped',
    palette: pal('#c8a070', '#f4e4c8', '#8a6040'),
    r: 0.24,
    len: 0.6,
    hip: 1.1,
    neck: 0.7,
    head: 'beak',
    tail: 1.3,
    features: ['feathers'],
  }),
  maiasaura: look({
    stance: 'quad',
    palette: pal('#9a7a5a', '#e8d8b8', '#6a4a30'),
    r: 0.45,
    len: 1,
    hip: 0.9,
    neck: 0.4,
    head: 'duck',
    tail: 1.4,
    features: ['crest'],
  }),
  stegosaurus: look({
    stance: 'quad',
    palette: pal('#8a9a4a', '#dce0a8', '#c0502a'),
    r: 0.5,
    len: 1,
    hip: 0.8,
    head: 'small',
    tail: 1.5,
    features: ['plates', 'thagomizer'],
  }),
  allosaurus: look({
    stance: 'biped',
    palette: pal('#a0684a', '#e8c8a8', '#6a3a28'),
    r: 0.34,
    len: 0.85,
    head: 'big',
    features: ['browHorns'],
  }),
  microraptor: look({
    stance: 'flyer',
    palette: pal('#2a3a6a', '#6a8ac0', '#40c0e0'),
    r: 0.12,
    head: 'slim',
    features: ['feathers', 'tailVane'],
  }),
  pachy: look({
    stance: 'biped',
    palette: pal('#8a6a4a', '#e0c8a8', '#c05a3a'),
    r: 0.34,
    len: 0.7,
    hip: 0.9,
    head: 'dome',
    tail: 1.3,
  }),
  deinonychus: look({
    stance: 'biped',
    palette: pal('#5a6a7a', '#c8d0d8', '#d04030'),
    r: 0.3,
    len: 0.75,
    hip: 0.95,
    head: 'slim',
    features: ['feathers', 'claws'],
  }),
  troodon: look({
    stance: 'biped',
    palette: pal('#9aa07a', '#e8ecd0', '#5a6040'),
    r: 0.22,
    len: 0.55,
    hip: 0.8,
    neck: 0.3,
    head: 'slim',
    tail: 1.2,
    features: ['feathers'],
  }),
  quetzal: look({
    stance: 'flyer',
    palette: pal('#d8d0c0', '#fffaf0', '#e05a3a'),
    r: 0.18,
    neck: 0.6,
    head: 'beak',
    features: ['crest'],
  }),
  rhampho: look({
    stance: 'flyer',
    palette: pal('#5a7a4a', '#c8dcb0', '#e0a030'),
    r: 0.13,
    head: 'beak',
    features: ['tailVane'],
  }),
  styraco: look({
    stance: 'quad',
    palette: pal('#a08060', '#e8d4b8', '#5a4030'),
    r: 0.46,
    len: 0.8,
    hip: 0.72,
    head: 'box',
    tail: 1.1,
    features: ['spikeFrill', 'noseHorn'],
  }),
  plesio: look({
    stance: 'swimmer',
    palette: pal('#4a7a9a', '#c8e0ea', '#2a4a6a'),
    r: 0.42,
    len: 0.9,
    neck: 1.6,
    head: 'small',
    tail: 0.9,
  }),
  mosa: look({
    stance: 'swimmer',
    palette: pal('#3a5a6a', '#b8d0d8', '#1a3040'),
    r: 0.45,
    len: 1.6,
    neck: 0.2,
    head: 'long',
    tail: 1.6,
    features: ['tailFin'],
  }),
  ichthyo: look({
    stance: 'swimmer',
    palette: pal('#5a8aba', '#e0eef8', '#2a5a8a'),
    r: 0.38,
    len: 0.9,
    head: 'beak',
    tail: 0.9,
    features: ['dorsalFin', 'tailFin'],
  }),
  protocera: look({
    stance: 'quad',
    palette: pal('#c8a878', '#f4e8cc', '#8a6a40'),
    r: 0.36,
    len: 0.6,
    hip: 0.55,
    head: 'beak',
    tail: 0.9,
    features: ['smallFrill'],
  }),
  oviraptor: look({
    stance: 'biped',
    palette: pal('#4a5a8a', '#c8d0ea', '#e0a020'),
    r: 0.25,
    len: 0.55,
    hip: 0.85,
    neck: 0.4,
    head: 'beak',
    tail: 1.1,
    features: ['crest', 'feathers'],
  }),
  carno: look({
    stance: 'biped',
    palette: pal('#b0503a', '#ecc8b0', '#5a2418'),
    r: 0.33,
    len: 0.85,
    hip: 1.05,
    head: 'box',
    features: ['browHorns', 'tinyArms'],
  }),
  argentino: look({
    stance: 'quad',
    palette: pal('#8a8a7a', '#dcdccc', '#5a5a4a'),
    r: 0.6,
    len: 1.2,
    hip: 1.25,
    neck: 2,
    head: 'small',
    tail: 2.6,
  }),
  paraso: look({
    stance: 'quad',
    palette: pal('#6a8a5a', '#d8e4c0', '#d06a30'),
    r: 0.44,
    len: 0.95,
    hip: 0.9,
    neck: 0.4,
    head: 'duck',
    tail: 1.4,
    features: ['tubeCrest'],
  }),
  baryonyx: look({
    stance: 'biped',
    palette: pal('#5a7a5a', '#c8dcc0', '#3a5038'),
    r: 0.33,
    len: 0.85,
    head: 'long',
    features: ['claws'],
  }),
  edmonto: look({
    stance: 'quad',
    palette: pal('#7a8a9a', '#dce4ea', '#4a5a6a'),
    r: 0.48,
    len: 1.05,
    hip: 0.95,
    neck: 0.4,
    head: 'duck',
    tail: 1.5,
  }),
  diplodocus: look({
    stance: 'quad',
    palette: pal('#9a8a6a', '#e8e0c8', '#6a5a3a'),
    r: 0.5,
    len: 1.1,
    hip: 1.1,
    neck: 2,
    head: 'small',
    tail: 3,
  }),
  compy: look({
    stance: 'biped',
    palette: pal('#7aa04a', '#e0ecc0', '#4a6a2a'),
    r: 0.2,
    len: 0.5,
    hip: 0.7,
    neck: 0.3,
    head: 'slim',
    tail: 1.2,
  }),
  dilopho: look({
    stance: 'biped',
    palette: pal('#9aa040', '#ecf0b8', '#d03a3a'),
    r: 0.3,
    len: 0.8,
    hip: 1,
    head: 'slim',
    features: ['doubleCrest'],
  }),
  cryolopho: look({
    stance: 'biped',
    palette: pal('#6a7a9a', '#e0e8f4', '#e0b030'),
    r: 0.33,
    len: 0.85,
    head: 'big',
    features: ['fanCrest'],
  }),
  leaellyna: look({
    stance: 'biped',
    palette: pal('#a0b0c0', '#f4f8fc', '#5a7090'),
    r: 0.2,
    len: 0.5,
    hip: 0.75,
    head: 'beak',
    tail: 1.4,
  }),
  edmontonia: look({
    stance: 'quad',
    palette: pal('#7a6a5a', '#d8ccc0', '#4a3a30'),
    r: 0.5,
    len: 0.8,
    hip: 0.55,
    head: 'box',
    tail: 1,
    features: ['armor', 'shoulderSpikes'],
  }),
  therizino: look({
    stance: 'biped',
    palette: pal('#8a6a8a', '#e8d8e8', '#f0e0a0'),
    r: 0.42,
    len: 0.8,
    hip: 1,
    neck: 0.7,
    head: 'beak',
    tail: 1.1,
    features: ['claws', 'feathers'],
  }),
  giganoto: look({
    stance: 'biped',
    palette: pal('#7a4a3a', '#dcb8a8', '#3a2018'),
    r: 0.4,
    len: 0.9,
    hip: 1.05,
    head: 'big',
    tail: 1.7,
    features: ['browHorns', 'tinyArms'],
  }),
  // The legend: the biggest hunter, dark as night with a golden crest and armour.
  // Neighbours of the dinosaurs (not dinosaurs themselves).
  deinosuchus: look({
    stance: 'quad',
    palette: pal('#4f5e3a', '#c8c49a', '#2f3a22'),
    r: 0.3,
    len: 1.6,
    hip: 0.42,
    head: 'long',
    tail: 1.9,
    features: ['armor', 'eyeBumps'],
  }),
  archelon: look({
    stance: 'swimmer',
    palette: pal('#6a8a7a', '#d8e4d0', '#4a5a3a'),
    r: 0.5,
    len: 0.7,
    neck: 0.3,
    head: 'beak',
    tail: 0.3,
    features: ['shell'],
  }),
  repenomamus: look({
    stance: 'quad',
    palette: pal('#7a5a3a', '#d8c0a0', '#4a3422'),
    r: 0.26,
    len: 0.55,
    hip: 0.3,
    head: 'small',
    tail: 0.6,
    features: ['ears'],
  }),
  koolasuchus: look({
    stance: 'quad',
    palette: pal('#5a6a6a', '#d0dcd8', '#3a4648'),
    r: 0.34,
    len: 1.2,
    hip: 0.38,
    head: 'box',
    tail: 1.2,
    features: ['eyeBumps'],
  }),
  beelzebufo: look({
    stance: 'quad',
    palette: pal('#7a8a3a', '#e8e4b0', '#c05a2a'),
    r: 0.45,
    len: 0.25,
    hip: 0.32,
    head: 'box',
    tail: 0.05,
    features: ['eyeBumps'],
  }),
  estesia: look({
    stance: 'quad',
    palette: pal('#b07a40', '#f0d8b0', '#3a2a1a'),
    r: 0.2,
    len: 0.9,
    hip: 0.32,
    head: 'slim',
    tail: 1.3,
  }),
  tyrannotitan: look({
    stance: 'biped',
    palette: pal('#3a2a4a', '#c8a8d8', '#f0c040'),
    r: 0.46,
    len: 0.95,
    hip: 1.1,
    head: 'big',
    tail: 1.8,
    features: ['crest', 'browHorns', 'tinyArms', 'plates'],
  }),
};
