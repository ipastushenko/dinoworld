/**
 * The three dinosaurs of the jungle showcase, each described in code: a skeleton (joints in the
 * resting pose, facing +z, standing on y = 0) and a body made of soft parts around the bones.
 * The body is baked into a smooth mesh by scripts/bake-creatures.ts (sdf.ts, surfaceNets.ts);
 * the joints become the bones the motion engine moves (motion.ts).
 *
 * Sizes follow the game's species: the T-rex ~12 m long, the diplodocus ~25 m, the pterodactyl
 * ~2.1 m across the wings. Proportions are cartoon: a bigger head and eyes, strong legs.
 */

export type V3 = readonly [number, number, number];
export type SpeciesId = 'trex' | 'diplodocus' | 'ptero';
/** A baked body: a species, or the young of one (the same animal, smaller). */
export type BodyId = SpeciesId | 'diplodocus-young' | 'trex-young';
export const SPECIES_IDS: readonly SpeciesId[] = ['trex', 'diplodocus', 'ptero'];
export const BODY_IDS: readonly BodyId[] = [...SPECIES_IDS, 'diplodocus-young', 'trex-young'];

export interface Joint {
  name: string;
  parent: string | null;
  at: V3;
}

/** A point of a tube: where, how thick, and which bone carries the skin there. */
export interface TubePoint {
  at: V3;
  r: number;
  bone: string;
}

/** Skin regions, for the skin's colouring. */
export const REGION = { skin: 0, mouth: 1, membrane: 2, crest: 3 } as const;

export type Shape =
  /** Round cones through the points, blended softly into the rest of the body. */
  | { kind: 'tube'; pts: TubePoint[]; blend: number; scale?: V3; region?: number }
  /** A thin sheet over a triangle (wing membranes). */
  | {
      kind: 'sheet';
      tri: readonly [TubePoint, TubePoint, TubePoint];
      half: number;
      blend: number;
      region?: number;
    }
  /** A flat box cut out of the body (the mouth's slit), tilted by pitch around x. */
  | { kind: 'cut'; at: V3; half: V3; pitch: number; blend: number };

export interface TeethRow {
  bone: string;
  /** The height of the lip line, and the side: +1 teeth hang down from above, -1 stand up. */
  y: number;
  dir: 1 | -1;
  z0: number;
  z1: number;
  count: number;
  length: number;
  radius: number;
}

export interface Claw {
  bone: string;
  from: V3;
  to: V3;
  r: number;
}

export interface Eye {
  bone: string;
  at: V3;
  r: number;
  /** Where the eye looks at rest (outward and forward). */
  dir: V3;
}

/** The shapes of the footprints' atlas; 'boot' is the explorer's. */
export type PrintKind = 'trex' | 'diploHind' | 'diploFront' | 'pteroFoot' | 'pteroHand' | 'boot';

export interface Leg {
  hip: string;
  knee: string;
  ankle: string;
  foot: string;
  /** The end of the foot (toe tip), a joint without its own skin. */
  toe: string;
  /** When in the step cycle the leg lifts (0..1). */
  phase: number;
  /** Which way the knee bends: +1 forward (hind legs), -1 back. */
  bend: 1 | -1;
  print: PrintKind;
  printSize: number;
  /**
   * Where the foot stands when it is not where the bind pose has it (a pterodactyl's hand: its
   * arm is spread as a wing in the bind pose). foot: from the pelvis, y its height over the
   * ground; ankle and toe: offsets from the foot, in the body's frame.
   */
  stand?: { foot: V3; ankle: V3; toe: V3 };
  /** A joint (the wing finger) folded back along the arm while this limb walks. */
  fold?: string;
}

/** Flapping wings: the bones that turn, left then right. */
export interface Wings {
  shoulders: [string, string];
  elbows: [string, string];
  fingers: [string, string];
  /** The legs, tucked back in flight. */
  hips: [string, string];
  knees: [string, string];
}

export interface Gait {
  legs: Leg[];
  /** Metres per step cycle at walking speed; the walking speed (m/s). */
  stride: number;
  speed: number;
  /** The part of the cycle a foot stays on the ground. */
  duty: number;
  lift: number;
  bob: number;
  sway: number;
  spine: string[];
  neck: string[];
  head: string;
  jaw: string;
  jawOpen: number;
  brows: string[];
  tail: string[];
  /** How far the body sinks when crouching (before a roar or a jump). */
  crouch: number;
  /** Heavy steps shake the ground (dust, splashes). */
  heavy: boolean;
  /** How much the tail swishes standing (a long whip swishes more); 0.06 if not given. */
  swish?: number;
  /** Fliers: the wing bones. */
  wings?: Wings;
  /**
   * Swimmers: the flipper bones (left, right), front pair first; in the water (an air pose
   * below the surface). How they swim (`style`): 'flap' — the flippers beat up and down like
   * wings, turning their edge on the way back (plesiosaurs, pliosaurs); 'tail' — the tail beats
   * and the flippers only steer (the ichthyosaur); 'wave' — the whole body waves from the chest
   * to the tail's fin (mosasaurs, the sea crocodile).
   */
  swim?: { paddles: [string, string][]; tail: number; style?: 'flap' | 'tail' | 'wave' };
}

export interface Coloring {
  back: string;
  belly: string;
  pattern: string;
  /** 0 none, 1 stripes, 2 spots, 3 blotches. */
  kind: number;
  /** Pattern size in metres. */
  size: number;
  /** A colour for the head (pterodactyl) or a second accent. */
  accent: string;
  iris: string;
}

export interface CreatureDesc {
  /** The species (or body) name; the baked file is src/assets/creatures/<id>.bin. */
  id: string;
  /** The head in the accent colour (a pterodactyl's bright head). */
  headAccent?: boolean;
  /** Lives in the water only: it swims and never stands on land. */
  water?: boolean;
  /** Grid cell of the baked body (m); the far mesh uses twice that. */
  cell: number;
  /** Typical radius and thickness of the body (m), to scale curvature and thinness. */
  curvRef: number;
  thickRef: number;
  /** Skin scales: big on the back, small on the belly (m). */
  scaleBig: number;
  scaleSmall: number;
  joints: Joint[];
  shapes: Shape[];
  eyes: Eye[];
  teeth: TeethRow[];
  claws: Claw[];
  gait: Gait;
  /** By biome: 1 jungle/swamp, 2 dry lands, 3 rocks/volcano, 4 pine forest, 5 snow. */
  colorings: readonly [Coloring, Coloring, Coloring, ...Coloring[]];
}

// ---------- helpers: mirror the left side to the right ----------

const flipName = (n: string) => (n.endsWith('L') ? `${n.slice(0, -1)}R` : n);
const flip = (v: V3): V3 => [-v[0], v[1], v[2]];

export function mirrorJoints(js: Joint[]): Joint[] {
  const out = [...js];
  for (const j of js) {
    if (!j.name.endsWith('L')) continue;
    out.push({ name: flipName(j.name), parent: j.parent && flipName(j.parent), at: flip(j.at) });
  }
  return out;
}

export const mirrorPoint = (p: TubePoint): TubePoint => ({
  at: flip(p.at),
  r: p.r,
  bone: flipName(p.bone),
});

export function mirrorShapes(shapes: Shape[]): Shape[] {
  const out = [...shapes];
  for (const s of shapes) {
    if (s.kind === 'tube' && s.pts.some((p) => p.bone.endsWith('L'))) {
      out.push({ ...s, pts: s.pts.map(mirrorPoint) });
    } else if (s.kind === 'sheet') {
      out.push({
        ...s,
        tri: [mirrorPoint(s.tri[0]), mirrorPoint(s.tri[1]), mirrorPoint(s.tri[2])],
      });
    }
  }
  return out;
}

export const mirrorClaws = (cs: Claw[]): Claw[] => [
  ...cs,
  ...cs.map((c) => ({ bone: flipName(c.bone), from: flip(c.from), to: flip(c.to), r: c.r })),
];

export const mirrorEyes = (es: Eye[]): Eye[] => [
  ...es,
  ...es.map((e) => ({ bone: flipName(e.bone), at: flip(e.at), r: e.r, dir: flip(e.dir) })),
];

export const p = (x: number, y: number, z: number, r: number, bone: string): TubePoint => ({
  at: [x, y, z],
  r,
  bone,
});

/** Three toes fanned forward from a foot, with a claw on each. */
export function toes(
  bone: string,
  base: V3,
  len: number,
  r: number,
  spread: number,
  claw: number,
): { shapes: Shape[]; claws: Claw[] } {
  const shapes: Shape[] = [];
  const claws: Claw[] = [];
  for (const a of [-spread, 0, spread]) {
    const l = a === 0 ? len : len * 0.8;
    const tip: V3 = [base[0] + Math.sin(a) * l, base[1] - r * 0.35, base[2] + Math.cos(a) * l];
    shapes.push({
      kind: 'tube',
      pts: [
        { at: base, r: r * 1.15, bone },
        { at: tip, r: r * 0.75, bone },
      ],
      blend: r * 0.6,
    });
    claws.push({
      bone,
      from: [tip[0], tip[1], tip[2]],
      to: [tip[0] + Math.sin(a) * claw, tip[1] - r * 0.5, tip[2] + Math.cos(a) * claw],
      r: r * 0.6,
    });
  }
  return { shapes, claws };
}

// ---------- T-rex: big head, strong legs, short body; scaly, a little scary, never mean ----------

export function trex(): CreatureDesc {
  // The head is drawn at its real size and then grown around the head joint: a cartoon head.
  const K = 1.22;
  const hs = (x: number, y: number, z: number): V3 => [
    x * K,
    3.95 + (y - 3.95) * K,
    3.45 + (z - 3.45) * K,
  ];
  const hp = (x: number, y: number, z: number, r: number, bone: string): TubePoint => ({
    at: hs(x, y, z),
    r: r * K,
    bone,
  });
  const hy = (y: number) => 3.95 + (y - 3.95) * K;
  const hz = (z: number) => 3.45 + (z - 3.45) * K;
  const joints = mirrorJoints([
    { name: 'pelvis', parent: null, at: [0, 3.0, 0] },
    { name: 'spine', parent: 'pelvis', at: [0, 3.15, 1.1] },
    { name: 'chest', parent: 'spine', at: [0, 3.25, 2.1] },
    { name: 'neck', parent: 'chest', at: [0, 3.55, 2.9] },
    { name: 'head', parent: 'neck', at: [0, 3.95, 3.45] },
    { name: 'jaw', parent: 'head', at: hs(0, 3.7, 3.55) },
    { name: 'browL', parent: 'head', at: hs(0.36, 4.56, 4.0) },
    { name: 'tail1', parent: 'pelvis', at: [0, 3.0, -1.0] },
    { name: 'tail2', parent: 'tail1', at: [0, 2.95, -2.0] },
    { name: 'tail3', parent: 'tail2', at: [0, 2.82, -3.0] },
    { name: 'tail4', parent: 'tail3', at: [0, 2.64, -4.0] },
    { name: 'tail5', parent: 'tail4', at: [0, 2.46, -4.95] },
    { name: 'tailTip', parent: 'tail5', at: [0, 2.32, -5.8] },
    { name: 'hipL', parent: 'pelvis', at: [0.62, 2.85, 0.1] },
    { name: 'kneeL', parent: 'hipL', at: [0.78, 1.75, 0.75] },
    { name: 'ankleL', parent: 'kneeL', at: [0.74, 0.72, -0.15] },
    { name: 'footL', parent: 'ankleL', at: [0.74, 0.2, 0.3] },
    { name: 'toeL', parent: 'footL', at: [0.74, 0.12, 1.0] },
    { name: 'shoulderL', parent: 'chest', at: [0.55, 2.75, 2.4] },
    { name: 'elbowL', parent: 'shoulderL', at: [0.74, 2.42, 2.78] },
    { name: 'handL', parent: 'elbowL', at: [0.68, 2.27, 3.2] },
  ]);
  const foot = toes('footL', [0.74, 0.19, 0.32], 0.72, 0.16, 0.4, 0.24);
  const shapes = mirrorShapes([
    {
      kind: 'tube',
      scale: [0.82, 1, 1],
      blend: 0.25,
      pts: [
        p(0, 2.32, -5.8, 0.09, 'tail5'),
        p(0, 2.46, -4.95, 0.2, 'tail5'),
        p(0, 2.64, -4.0, 0.33, 'tail4'),
        p(0, 2.82, -3.0, 0.48, 'tail3'),
        p(0, 2.95, -2.0, 0.66, 'tail2'),
        p(0, 3.0, -1.0, 0.9, 'tail1'),
        p(0, 2.95, 0.0, 1.14, 'pelvis'),
        p(0, 2.82, 1.1, 1.28, 'spine'),
        p(0, 3.0, 2.1, 1.1, 'chest'),
        p(0, 3.45, 2.9, 0.78, 'neck'),
        p(0, 3.85, 3.4, 0.68, 'head'),
      ],
    },
    // The head: deep and round at the back, a blunt snout; the jaw below, a slit between.
    {
      kind: 'tube',
      scale: [0.86, 1, 1],
      blend: 0.2,
      pts: [
        hp(0, 4.1, 3.5, 0.78, 'head'),
        hp(0, 4.04, 4.3, 0.66, 'head'),
        hp(0, 3.88, 5.15, 0.42, 'head'),
      ],
    },
    {
      kind: 'tube',
      scale: [0.86, 0.9, 1],
      blend: 0.2,
      pts: [
        hp(0, 3.52, 3.55, 0.56, 'jaw'),
        hp(0, 3.45, 4.4, 0.42, 'jaw'),
        hp(0, 3.45, 5.05, 0.3, 'jaw'),
      ],
    },
    {
      kind: 'cut',
      at: hs(0, 3.69, 4.85),
      half: [1.2, 0.08 * K, 0.95 * K],
      pitch: -0.06,
      blend: 0.05,
    },
    // Brow ridges over the eyes (they move: surprise, anger).
    {
      kind: 'tube',
      blend: 0.08,
      region: REGION.crest,
      pts: [hp(0.3, 4.58, 3.78, 0.13, 'browL'), hp(0.4, 4.56, 4.2, 0.11, 'browL')],
    },
    // Legs: a mighty thigh, a shin, the long foot bone, toes.
    {
      kind: 'tube',
      blend: 0.3,
      pts: [
        p(0.62, 2.9, 0.0, 0.82, 'hipL'),
        p(0.74, 2.25, 0.45, 0.66, 'hipL'),
        p(0.8, 1.75, 0.75, 0.44, 'kneeL'),
        p(0.77, 1.2, 0.3, 0.35, 'kneeL'),
        p(0.74, 0.72, -0.15, 0.27, 'ankleL'),
        p(0.74, 0.27, 0.3, 0.25, 'footL'),
      ],
    },
    ...foot.shapes,
    // Little arms (short, but sturdy, cartoon-style), a small palm and two fingers spread
    // well apart, so they read as fingers and not as one flat blade.
    {
      kind: 'tube',
      blend: 0.1,
      pts: [
        p(0.52, 2.78, 2.38, 0.2, 'shoulderL'),
        p(0.74, 2.42, 2.78, 0.15, 'elbowL'),
        p(0.68, 2.27, 3.2, 0.13, 'handL'),
      ],
    },
    {
      kind: 'tube',
      blend: 0.05,
      pts: [p(0.68, 2.27, 3.2, 0.12, 'handL'), p(0.69, 2.2, 3.33, 0.11, 'handL')],
    },
    {
      kind: 'tube',
      blend: 0.025,
      pts: [p(0.76, 2.19, 3.36, 0.075, 'handL'), p(0.81, 2.1, 3.54, 0.06, 'handL')],
    },
    {
      kind: 'tube',
      blend: 0.025,
      pts: [p(0.61, 2.19, 3.36, 0.075, 'handL'), p(0.56, 2.1, 3.54, 0.06, 'handL')],
    },
  ]);
  return {
    id: 'trex',
    cell: 0.055,
    curvRef: 0.5,
    thickRef: 1.2,
    scaleBig: 0.16,
    scaleSmall: 0.07,
    joints,
    shapes,
    eyes: mirrorEyes([{ bone: 'head', at: hs(0.4, 4.34, 4.0), r: 0.3, dir: [0.75, 0.1, 0.65] }]),
    teeth: [
      {
        bone: 'head',
        y: hy(3.77),
        dir: 1,
        z0: hz(4.05),
        z1: hz(5.1),
        count: 7,
        length: 0.14 * K,
        radius: 0.05 * K,
      },
      {
        bone: 'jaw',
        y: hy(3.61),
        dir: -1,
        z0: hz(4.1),
        z1: hz(4.95),
        count: 6,
        length: 0.1 * K,
        radius: 0.04 * K,
      },
    ],
    claws: mirrorClaws([
      ...foot.claws,
      { bone: 'handL', from: [0.81, 2.1, 3.54], to: [0.83, 1.99, 3.67], r: 0.05 },
      { bone: 'handL', from: [0.56, 2.1, 3.54], to: [0.54, 1.99, 3.67], r: 0.05 },
    ]),
    gait: {
      legs: [
        {
          hip: 'hipL',
          knee: 'kneeL',
          ankle: 'ankleL',
          foot: 'footL',
          toe: 'toeL',
          phase: 0,
          bend: 1,
          print: 'trex',
          printSize: 0.85,
        },
        {
          hip: 'hipR',
          knee: 'kneeR',
          ankle: 'ankleR',
          foot: 'footR',
          toe: 'toeR',
          phase: 0.5,
          bend: 1,
          print: 'trex',
          printSize: 0.85,
        },
      ],
      stride: 4.2,
      speed: 2.2,
      duty: 0.62,
      lift: 0.45,
      bob: 0.12,
      sway: 0.14,
      spine: ['pelvis', 'spine', 'chest'],
      neck: ['neck'],
      head: 'head',
      jaw: 'jaw',
      jawOpen: 0.75,
      brows: ['browL', 'browR'],
      tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'],
      crouch: 0.45,
      heavy: true,
    },
    colorings: [
      {
        back: '#3f7a3a',
        belly: '#d2cf9e',
        pattern: '#5a3d22',
        kind: 1,
        size: 0.9,
        accent: '#2f5a2a',
        iris: '#e0a030',
      },
      {
        back: '#b08a55',
        belly: '#ecdcb4',
        pattern: '#7a5530',
        kind: 2,
        size: 0.55,
        accent: '#86643a',
        iris: '#d98c24',
      },
      {
        back: '#4a4d52',
        belly: '#bdb7aa',
        pattern: '#d9782e',
        kind: 1,
        size: 0.75,
        accent: '#d9782e',
        iris: '#f0b030',
      },
      {
        back: '#2f4a40',
        belly: '#b6b89c',
        pattern: '#1d2c26',
        kind: 1,
        size: 0.8,
        accent: '#8a4a2a',
        iris: '#e0a030',
      },
      {
        back: '#d6dade',
        belly: '#f4f4f2',
        pattern: '#7c8894',
        kind: 1,
        size: 0.8,
        accent: '#5a6a7c',
        iris: '#4a8ad0',
      },
    ],
  };
}

// ---------- Diplodocus: a long neck up to the crowns, a whip tail, columns for legs ----------

export function diplodocus(): CreatureDesc {
  // The head is drawn at its old place and size, then moved to the end of the arched neck
  // and grown: a cartoon head with big eyes.
  const K = 1.45;
  const O: V3 = [0, 7.8, 8.85];
  const H: V3 = [0, 7.55, 8.75];
  const hs = (x: number, y: number, z: number): V3 => [
    x * K,
    H[1] + (y - O[1]) * K,
    H[2] + (z - O[2]) * K,
  ];
  const hp = (x: number, y: number, z: number, r: number, bone: string): TubePoint => ({
    at: hs(x, y, z),
    r: r * K,
    bone,
  });
  const hy = (y: number) => H[1] + (y - O[1]) * K;
  const hz = (z: number) => H[2] + (z - O[2]) * K;
  const joints = mirrorJoints([
    { name: 'pelvis', parent: null, at: [0, 4.2, 0] },
    { name: 'spine', parent: 'pelvis', at: [0, 4.45, 1.6] },
    { name: 'chest', parent: 'spine', at: [0, 4.3, 3.2] },
    { name: 'neck1', parent: 'chest', at: [0, 4.75, 4.45] },
    { name: 'neck2', parent: 'neck1', at: [0, 5.75, 5.55] },
    { name: 'neck3', parent: 'neck2', at: [0, 6.7, 6.6] },
    { name: 'neck4', parent: 'neck3', at: [0, 7.35, 7.7] },
    { name: 'head', parent: 'neck4', at: H },
    { name: 'jaw', parent: 'head', at: hs(0, 7.62, 8.95) },
    { name: 'browL', parent: 'head', at: hs(0.2, 8.1, 9.2) },
    { name: 'tail1', parent: 'pelvis', at: [0, 4.1, -1.4] },
    { name: 'tail2', parent: 'tail1', at: [0, 3.9, -3.2] },
    { name: 'tail3', parent: 'tail2', at: [0, 3.5, -5.0] },
    { name: 'tail4', parent: 'tail3', at: [0, 3.0, -6.9] },
    { name: 'tail5', parent: 'tail4', at: [0, 2.5, -8.8] },
    { name: 'tail6', parent: 'tail5', at: [0, 2.0, -10.6] },
    { name: 'tail7', parent: 'tail6', at: [0, 1.6, -12.4] },
    { name: 'tailTip', parent: 'tail7', at: [0, 1.3, -14.3] },
    { name: 'hipL', parent: 'pelvis', at: [0.78, 3.9, 0] },
    { name: 'kneeL', parent: 'hipL', at: [0.82, 2.4, 0.25] },
    { name: 'ankleL', parent: 'kneeL', at: [0.82, 0.85, -0.05] },
    { name: 'footL', parent: 'ankleL', at: [0.82, 0.25, 0.15] },
    { name: 'toeL', parent: 'footL', at: [0.82, 0.15, 0.75] },
    { name: 'shoulderL', parent: 'chest', at: [0.72, 3.7, 3.2] },
    { name: 'elbowL', parent: 'shoulderL', at: [0.77, 2.3, 3.0] },
    { name: 'wristL', parent: 'elbowL', at: [0.77, 0.8, 3.2] },
    { name: 'handL', parent: 'wristL', at: [0.77, 0.25, 3.25] },
    { name: 'handTipL', parent: 'handL', at: [0.77, 0.15, 3.65] },
  ]);
  const shapes = mirrorShapes([
    {
      kind: 'tube',
      scale: [0.84, 1, 1],
      blend: 0.4,
      pts: [
        p(0, 1.3, -14.3, 0.05, 'tail7'),
        p(0, 1.6, -12.4, 0.12, 'tail7'),
        p(0, 2.0, -10.6, 0.2, 'tail6'),
        p(0, 2.5, -8.8, 0.3, 'tail5'),
        p(0, 3.0, -6.9, 0.45, 'tail4'),
        p(0, 3.5, -5.0, 0.66, 'tail3'),
        p(0, 3.9, -3.2, 0.98, 'tail2'),
        p(0, 4.1, -1.4, 1.3, 'tail1'),
        p(0, 4.1, 0, 1.55, 'pelvis'),
        p(0, 3.95, 1.6, 1.72, 'spine'),
        p(0, 4.0, 3.0, 1.5, 'chest'),
        p(0, 4.65, 4.35, 1.0, 'neck1'),
        p(0, 5.75, 5.55, 0.74, 'neck2'),
        p(0, 6.7, 6.6, 0.6, 'neck3'),
        p(0, 7.35, 7.7, 0.52, 'neck4'),
        p(0, 7.55, 8.75, 0.48, 'head'),
      ],
    },
    // A round, heavy belly under the spine.
    {
      kind: 'tube',
      scale: [0.92, 0.85, 1],
      blend: 0.7,
      pts: [
        p(0, 3.55, -0.2, 1.3, 'pelvis'),
        p(0, 3.4, 1.5, 1.55, 'spine'),
        p(0, 3.6, 2.9, 1.3, 'chest'),
      ],
    },
    {
      kind: 'tube',
      scale: [0.88, 0.92, 1],
      blend: 0.15,
      pts: [
        hp(0, 7.95, 8.85, 0.46, 'head'),
        hp(0, 7.82, 9.55, 0.36, 'head'),
        hp(0, 7.7, 9.98, 0.27, 'head'),
      ],
    },
    {
      kind: 'tube',
      scale: [0.88, 0.85, 1],
      blend: 0.12,
      pts: [hp(0, 7.5, 8.95, 0.32, 'jaw'), hp(0, 7.45, 9.9, 0.22, 'jaw')],
    },
    {
      kind: 'cut',
      at: hs(0, 7.6, 9.85),
      // A thin slit: a wider one read as a pink grin at every distance.
      half: [1.0, 0.032 * K, 0.55 * K],
      pitch: -0.05,
      blend: 0.04,
    },
    {
      kind: 'tube',
      blend: 0.06,
      region: REGION.crest,
      pts: [hp(0.17, 8.12, 9.05, 0.1, 'browL'), hp(0.22, 8.09, 9.38, 0.09, 'browL')],
    },
    // Hind legs: columns with round, elephant-like feet.
    {
      kind: 'tube',
      blend: 0.4,
      pts: [
        p(0.78, 3.9, 0, 1.0, 'hipL'),
        p(0.82, 3.1, 0.15, 0.8, 'hipL'),
        p(0.82, 2.4, 0.25, 0.66, 'kneeL'),
        p(0.82, 1.6, 0.1, 0.56, 'kneeL'),
        p(0.82, 0.85, -0.05, 0.52, 'ankleL'),
        p(0.82, 0.45, 0.1, 0.5, 'footL'),
      ],
    },
    // Round, flat elephant feet.
    {
      kind: 'tube',
      scale: [1, 0.55, 1],
      blend: 0.25,
      pts: [p(0.82, 0.36, 0.1, 0.64, 'footL'), p(0.82, 0.34, 0.42, 0.56, 'footL')],
    },
    {
      kind: 'tube',
      blend: 0.35,
      pts: [
        p(0.72, 3.7, 3.2, 0.82, 'shoulderL'),
        p(0.77, 2.3, 3.0, 0.58, 'elbowL'),
        p(0.77, 1.5, 3.1, 0.5, 'elbowL'),
        p(0.77, 0.8, 3.2, 0.46, 'wristL'),
        p(0.77, 0.45, 3.28, 0.44, 'handL'),
      ],
    },
    {
      kind: 'tube',
      scale: [1, 0.55, 1],
      blend: 0.22,
      pts: [p(0.77, 0.33, 3.25, 0.56, 'handL'), p(0.77, 0.32, 3.45, 0.5, 'handL')],
    },
  ]);
  const claws: Claw[] = [];
  for (const dx of [-0.2, 0, 0.2]) {
    claws.push({
      bone: 'footL',
      from: [0.82 + dx * 1.25, 0.2, 0.93],
      to: [0.82 + dx * 1.5, 0.08, 1.12],
      r: 0.08,
    });
  }
  claws.push({ bone: 'handL', from: [0.56, 0.28, 3.85], to: [0.5, 0.16, 4.02], r: 0.08 });
  return {
    id: 'diplodocus',
    cell: 0.08,
    curvRef: 0.7,
    thickRef: 1.8,
    scaleBig: 0.2,
    scaleSmall: 0.09,
    joints,
    shapes,
    eyes: mirrorEyes([{ bone: 'head', at: hs(0.3, 8.0, 9.25), r: 0.27, dir: [0.8, 0.1, 0.6] }]),
    teeth: [
      {
        bone: 'head',
        y: hy(7.68),
        dir: 1,
        z0: hz(9.65),
        z1: hz(10.05),
        count: 4,
        length: 0.09 * K,
        radius: 0.035 * K,
      },
      {
        bone: 'jaw',
        y: hy(7.52),
        dir: -1,
        z0: hz(9.65),
        z1: hz(10.0),
        count: 3,
        length: 0.07 * K,
        radius: 0.03 * K,
      },
    ],
    claws: mirrorClaws(claws),
    gait: {
      legs: [
        {
          hip: 'hipL',
          knee: 'kneeL',
          ankle: 'ankleL',
          foot: 'footL',
          toe: 'toeL',
          phase: 0,
          bend: 1,
          print: 'diploHind',
          printSize: 1.05,
        },
        {
          hip: 'shoulderL',
          knee: 'elbowL',
          ankle: 'wristL',
          foot: 'handL',
          toe: 'handTipL',
          phase: 0.25,
          bend: -1,
          print: 'diploFront',
          printSize: 0.8,
        },
        {
          hip: 'hipR',
          knee: 'kneeR',
          ankle: 'ankleR',
          foot: 'footR',
          toe: 'toeR',
          phase: 0.5,
          bend: 1,
          print: 'diploHind',
          printSize: 1.05,
        },
        {
          hip: 'shoulderR',
          knee: 'elbowR',
          ankle: 'wristR',
          foot: 'handR',
          toe: 'handTipR',
          phase: 0.75,
          bend: -1,
          print: 'diploFront',
          printSize: 0.8,
        },
      ],
      stride: 4.0,
      speed: 1.4,
      duty: 0.72,
      lift: 0.4,
      bob: 0.08,
      sway: 0.08,
      spine: ['pelvis', 'spine', 'chest'],
      neck: ['neck1', 'neck2', 'neck3', 'neck4'],
      head: 'head',
      jaw: 'jaw',
      jawOpen: 0.5,
      brows: ['browL', 'browR'],
      tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7'],
      crouch: 0.3,
      heavy: true,
      swish: 0.1,
    },
    colorings: [
      {
        back: '#77805a',
        belly: '#d0cfae',
        pattern: '#4f5a3a',
        kind: 2,
        size: 1.1,
        accent: '#8a9466',
        iris: '#8a6a30',
      },
      {
        back: '#9a5f3c',
        belly: '#e0c8a4',
        pattern: '#6e3f25',
        kind: 1,
        size: 1.4,
        accent: '#b57650',
        iris: '#7a5020',
      },
      {
        back: '#5d6f86',
        belly: '#c8d0d8',
        pattern: '#3f4c5e',
        kind: 3,
        size: 1.6,
        accent: '#7488a0',
        iris: '#a07a30',
      },
      {
        back: '#4a5a50',
        belly: '#c0c4b0',
        pattern: '#2e3a33',
        kind: 3,
        size: 1.4,
        accent: '#6a7a6a',
        iris: '#8a6a30',
      },
      {
        back: '#c6cad0',
        belly: '#f0f0ec',
        pattern: '#8a92a2',
        kind: 3,
        size: 1.5,
        accent: '#a8b0bc',
        iris: '#6a7a90',
      },
    ],
  };
}

// ---------- Pterodactyl: small, a long beak with little teeth, skin wings ----------

export function ptero(): CreatureDesc {
  // A cartoon head: drawn at life size around the head joint, then grown.
  const K = 1.3;
  const HJ: V3 = [0, 0.49, 0.29];
  const hs = (x: number, y: number, z: number): V3 => [
    x * K,
    HJ[1] + (y - HJ[1]) * K,
    HJ[2] + (z - HJ[2]) * K,
  ];
  const hp = (x: number, y: number, z: number, r: number, bone: string): TubePoint => ({
    at: hs(x, y, z),
    r: r * K,
    bone,
  });
  const hy = (y: number) => HJ[1] + (y - HJ[1]) * K;
  const hz = (z: number) => HJ[2] + (z - HJ[2]) * K;
  // The wing is spread in the bind pose (its skin is baked flat); on the ground the arm walks
  // on its little hand and the long wing finger folds back.
  const joints = mirrorJoints([
    { name: 'pelvis', parent: null, at: [0, 0.3, 0] },
    { name: 'spine', parent: 'pelvis', at: [0, 0.33, 0.09] },
    { name: 'chest', parent: 'spine', at: [0, 0.35, 0.17] },
    { name: 'neck', parent: 'chest', at: [0, 0.41, 0.235] },
    { name: 'head', parent: 'neck', at: HJ },
    { name: 'jaw', parent: 'head', at: hs(0, 0.475, 0.305) },
    { name: 'browL', parent: 'head', at: hs(0.022, 0.505, 0.305) },
    { name: 'tail1', parent: 'pelvis', at: [0, 0.29, -0.06] },
    { name: 'tailTip', parent: 'tail1', at: [0, 0.28, -0.12] },
    { name: 'hipL', parent: 'pelvis', at: [0.035, 0.28, 0] },
    { name: 'kneeL', parent: 'hipL', at: [0.05, 0.18, 0.04] },
    { name: 'ankleL', parent: 'kneeL', at: [0.05, 0.07, -0.01] },
    { name: 'footL', parent: 'ankleL', at: [0.05, 0.014, 0.01] },
    { name: 'toeL', parent: 'footL', at: [0.05, 0.008, 0.06] },
    { name: 'shoulderL', parent: 'chest', at: [0.04, 0.36, 0.16] },
    { name: 'elbowL', parent: 'shoulderL', at: [0.21, 0.38, 0.15] },
    { name: 'wristL', parent: 'elbowL', at: [0.41, 0.38, 0.14] },
    // The hand comes first among the wrist's children: the walking limb ends there.
    { name: 'handL', parent: 'wristL', at: [0.425, 0.376, 0.165] },
    { name: 'handTipL', parent: 'handL', at: [0.435, 0.372, 0.195] },
    { name: 'fingerL', parent: 'wristL', at: [0.44, 0.38, 0.13] },
    { name: 'fingerTipL', parent: 'fingerL', at: [0.72, 0.36, 0.03] },
  ]);
  const shapes = mirrorShapes([
    {
      kind: 'tube',
      blend: 0.025,
      scale: [0.9, 1, 1],
      pts: [
        p(0, 0.28, -0.12, 0.008, 'tail1'),
        p(0, 0.29, -0.06, 0.02, 'tail1'),
        p(0, 0.3, 0, 0.046, 'pelvis'),
        p(0, 0.33, 0.09, 0.056, 'spine'),
        p(0, 0.35, 0.17, 0.052, 'chest'),
        p(0, 0.41, 0.235, 0.028, 'neck'),
        p(0, 0.48, 0.28, 0.032, 'head'),
      ],
    },
    // The head: round at the back, a long pointed beak; the jaw under it.
    {
      kind: 'tube',
      blend: 0.015,
      scale: [0.8, 1, 1],
      pts: [
        hp(0, 0.495, 0.29, 0.04, 'head'),
        hp(0, 0.485, 0.35, 0.024, 'head'),
        hp(0, 0.475, 0.43, 0.009, 'head'),
      ],
    },
    {
      kind: 'tube',
      blend: 0.012,
      scale: [0.8, 0.8, 1],
      pts: [
        hp(0, 0.466, 0.3, 0.025, 'jaw'),
        hp(0, 0.463, 0.35, 0.016, 'jaw'),
        hp(0, 0.463, 0.415, 0.007, 'jaw'),
      ],
    },
    {
      kind: 'cut',
      at: hs(0, 0.474, 0.4),
      half: [0.1, 0.004 * K, 0.08 * K],
      pitch: 0,
      blend: 0.004,
    },
    // A small crest at the back of the head.
    {
      kind: 'tube',
      blend: 0.012,
      region: REGION.crest,
      pts: [hp(0, 0.51, 0.28, 0.018, 'head'), hp(0, 0.53, 0.235, 0.007, 'head')],
    },
    {
      kind: 'tube',
      blend: 0.008,
      region: REGION.crest,
      pts: [hp(0.02, 0.513, 0.297, 0.008, 'browL'), hp(0.024, 0.511, 0.322, 0.007, 'browL')],
    },
    // The arm and the long wing finger.
    {
      kind: 'tube',
      blend: 0.015,
      pts: [
        p(0.04, 0.36, 0.16, 0.022, 'shoulderL'),
        p(0.21, 0.38, 0.15, 0.015, 'elbowL'),
        p(0.41, 0.38, 0.14, 0.012, 'wristL'),
        p(0.44, 0.38, 0.13, 0.009, 'fingerL'),
        p(0.72, 0.36, 0.03, 0.005, 'fingerL'),
      ],
    },
    // The little hand it walks on.
    {
      kind: 'tube',
      blend: 0.006,
      pts: [p(0.41, 0.38, 0.14, 0.009, 'handL'), p(0.435, 0.372, 0.195, 0.006, 'handL')],
    },
    // The wing: skin from the arm and finger to the leg.
    {
      kind: 'sheet',
      half: 0.0075,
      blend: 0.01,
      region: REGION.membrane,
      tri: [
        p(0.04, 0.35, 0.13, 0, 'spine'),
        p(0.41, 0.38, 0.14, 0, 'wristL'),
        p(0.72, 0.36, 0.03, 0, 'fingerL'),
      ],
    },
    {
      kind: 'sheet',
      half: 0.0075,
      blend: 0.01,
      region: REGION.membrane,
      tri: [
        p(0.04, 0.35, 0.13, 0, 'spine'),
        p(0.72, 0.36, 0.03, 0, 'fingerL'),
        p(0.05, 0.3, -0.03, 0, 'hipL'),
      ],
    },
    {
      kind: 'tube',
      blend: 0.012,
      pts: [
        p(0.035, 0.28, 0, 0.019, 'hipL'),
        p(0.05, 0.18, 0.04, 0.012, 'kneeL'),
        p(0.05, 0.07, -0.01, 0.009, 'ankleL'),
        p(0.05, 0.016, 0.015, 0.008, 'footL'),
        p(0.05, 0.012, 0.05, 0.007, 'footL'),
      ],
    },
  ]);
  const hind = (side: 'L' | 'R', phase: number): Leg => ({
    hip: `hip${side}`,
    knee: `knee${side}`,
    ankle: `ankle${side}`,
    foot: `foot${side}`,
    toe: `toe${side}`,
    phase,
    bend: 1,
    print: 'pteroFoot',
    printSize: 0.07,
  });
  const front = (side: 'L' | 'R', phase: number): Leg => {
    const s = side === 'L' ? 1 : -1;
    return {
      hip: `shoulder${side}`,
      knee: `elbow${side}`,
      ankle: `wrist${side}`,
      foot: `hand${side}`,
      toe: `handTip${side}`,
      phase,
      bend: -1,
      print: 'pteroHand',
      printSize: 0.055,
      stand: {
        foot: [0.11 * s, 0.012, 0.23],
        ankle: [-0.006 * s, 0.03, -0.016],
        toe: [0.008 * s, -0.004, 0.026],
      },
      fold: `finger${side}`,
    };
  };
  return {
    id: 'ptero',
    headAccent: true,
    cell: 0.0065,
    curvRef: 0.03,
    thickRef: 0.06,
    scaleBig: 0.012,
    scaleSmall: 0.006,
    joints,
    shapes,
    eyes: mirrorEyes([{ bone: 'head', at: hs(0.026, 0.5, 0.31), r: 0.016, dir: [0.8, 0.12, 0.6] }]),
    teeth: [
      {
        bone: 'head',
        y: hy(0.479),
        dir: 1,
        z0: hz(0.35),
        z1: hz(0.41),
        count: 4,
        length: 0.006 * K,
        radius: 0.0025 * K,
      },
      {
        bone: 'jaw',
        y: hy(0.469),
        dir: -1,
        z0: hz(0.35),
        z1: hz(0.4),
        count: 3,
        length: 0.005 * K,
        radius: 0.0022 * K,
      },
    ],
    claws: mirrorClaws([
      { bone: 'footL', from: [0.05, 0.012, 0.05], to: [0.05, 0.004, 0.068], r: 0.004 },
      { bone: 'handL', from: [0.435, 0.372, 0.195], to: [0.437, 0.364, 0.212], r: 0.0035 },
    ]),
    gait: {
      legs: [hind('L', 0), front('L', 0.25), hind('R', 0.5), front('R', 0.75)],
      stride: 0.2,
      speed: 0.32,
      duty: 0.65,
      lift: 0.03,
      bob: 0.006,
      sway: 0.05,
      spine: ['pelvis', 'spine', 'chest'],
      neck: ['neck'],
      head: 'head',
      jaw: 'jaw',
      jawOpen: 0.5,
      brows: ['browL', 'browR'],
      tail: ['tail1'],
      crouch: 0.06,
      heavy: false,
      wings: {
        shoulders: ['shoulderL', 'shoulderR'],
        elbows: ['elbowL', 'elbowR'],
        fingers: ['fingerL', 'fingerR'],
        hips: ['hipL', 'hipR'],
        knees: ['kneeL', 'kneeR'],
      },
    },
    // By biome: jungle, dry lands, rocks, pine forest, snow.
    colorings: [
      {
        back: '#3d3a40',
        belly: '#918b97',
        pattern: '#2a282c',
        kind: 0,
        size: 0.05,
        accent: '#f2c22e',
        iris: '#f0c030',
      },
      {
        back: '#a8825e',
        belly: '#ecdfca',
        pattern: '#7a5a3e',
        kind: 0,
        size: 0.05,
        accent: '#e07a2a',
        iris: '#e0b030',
      },
      {
        back: '#9aa0a6',
        belly: '#f4f4f0',
        pattern: '#6f767e',
        kind: 0,
        size: 0.05,
        accent: '#d8dde2',
        iris: '#d09a30',
      },
      {
        back: '#2e3a36',
        belly: '#8a948e',
        pattern: '#1e2624',
        kind: 0,
        size: 0.05,
        accent: '#c0502a',
        iris: '#f0c030',
      },
      {
        back: '#e2e6ea',
        belly: '#ffffff',
        pattern: '#a0a8b2',
        kind: 0,
        size: 0.05,
        accent: '#3a5a7a',
        iris: '#e0b030',
      },
    ],
  };
}

/** The same animal k times bigger: every length grows, angles and timings stay. */
export function grown(d: CreatureDesc, k: number): CreatureDesc {
  const v = (a: V3): V3 => [a[0] * k, a[1] * k, a[2] * k];
  const pt = (q: TubePoint): TubePoint => ({ ...q, at: v(q.at), r: q.r * k });
  const g = d.gait;
  return {
    ...d,
    cell: d.cell * k,
    curvRef: d.curvRef * k,
    thickRef: d.thickRef * k,
    scaleBig: d.scaleBig * k,
    scaleSmall: d.scaleSmall * k,
    joints: d.joints.map((j) => ({ ...j, at: v(j.at) })),
    shapes: d.shapes.map((sh): Shape => {
      if (sh.kind === 'tube') return { ...sh, pts: sh.pts.map(pt), blend: sh.blend * k };
      if (sh.kind === 'sheet') {
        return {
          ...sh,
          tri: [pt(sh.tri[0]), pt(sh.tri[1]), pt(sh.tri[2])],
          half: sh.half * k,
          blend: sh.blend * k,
        };
      }
      return { ...sh, at: v(sh.at), half: v(sh.half), blend: sh.blend * k };
    }),
    eyes: d.eyes.map((e) => ({ ...e, at: v(e.at), r: e.r * k })),
    teeth: d.teeth.map((t) => ({
      ...t,
      y: t.y * k,
      z0: t.z0 * k,
      z1: t.z1 * k,
      length: t.length * k,
      radius: t.radius * k,
    })),
    claws: d.claws.map((c) => ({ ...c, from: v(c.from), to: v(c.to), r: c.r * k })),
    gait: {
      ...g,
      legs: g.legs.map((l) => ({
        ...l,
        printSize: l.printSize * k,
        ...(l.stand
          ? { stand: { foot: v(l.stand.foot), ankle: v(l.stand.ankle), toe: v(l.stand.toe) } }
          : {}),
      })),
      stride: g.stride * k,
      speed: g.speed * k,
      lift: g.lift * k,
      bob: g.bob * k,
      crouch: g.crouch * k,
    },
    colorings: d.colorings.map((c) => ({
      ...c,
      size: c.size * k,
    })) as unknown as CreatureDesc['colorings'],
  };
}

/**
 * Every animal is drawn half as big again as the real one (the family's choice, 2027-01-02:
 * "many dinosaurs look small"). The catalog's real lengths are grown by this too.
 */
export const SIZE = 1.5;

export const SPECIES: Record<SpeciesId, CreatureDesc> = {
  trex: grown(trex(), SIZE),
  diplodocus: grown(diplodocus(), SIZE),
  // Half as big again as first drawn (the family's choice): easier to see on the arch and in
  // the sky; then grown like every animal.
  ptero: grown(ptero(), 1.5 * SIZE),
};

/**
 * Every baked body: the species, and the young living in the jungle with their families — a
 * long-neck calf a little over half grown (~14 m), a T-rex youngster (~7 m).
 */
export const BODIES: Record<BodyId, CreatureDesc> = {
  ...SPECIES,
  'diplodocus-young': grown(SPECIES.diplodocus, 0.55),
  'trex-young': grown(SPECIES.trex, 0.6),
};

/** A short fingerprint of what the baked body depends on: a stale bake is easy to spot. */
export function bakeHash(d: CreatureDesc): number {
  const s = JSON.stringify([d.cell, d.curvRef, d.thickRef, d.joints, d.shapes, d.teeth, d.claws]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const jointIndex = (d: CreatureDesc, name: string): number => {
  const i = d.joints.findIndex((j) => j.name === name);
  if (i < 0) throw new Error(`${d.id}: no joint ${name}`);
  return i;
};
