import { crest, fin, joint, knobs, type Extra } from '../addons';
import { diplodocus, type CreatureDesc, type V3 } from '../species';
import type { Warp } from '../warp';

import { eyeOf } from './eye';
import { make, paints, type Paint } from './make';
import { PLESIO, seaFlippers } from './sea';

/**
 * The dinosaurs' neighbours: giant crocodiles (deinosuchus, sarcosuchus) and little pug-nosed
 * simosuchus, the sea turtles archelon and protostega, small furry mammals (repenomamus,
 * didelphodon, beaver-like castorocauda), the huge frog beelzebufo, the big salamanders
 * koolasuchus and metoposaurus, and the monitor lizards estesia and palaeosaniwa. They crawl low
 * with their legs out to the sides; the crocodiles, the salamanders and the beaver also swim.
 */

type Paints = readonly [Paint, Paint, Paint];

interface Neighbour {
  length: number;
  shape?: Warp;
  extras?: (d: CreatureDesc, u: number) => Extra[];
  colors: Paints;
  /** Swims as well as walks (the tail's beat), or lives in the water only. */
  swims?: number;
  water?: boolean;
  smooth?: boolean;
  detail?: number;
  toothless?: boolean;
}

const merge = (a: Warp, b: Warp = {}): Warp => ({
  len: { ...a.len, ...b.len },
  thick: { ...a.thick, ...b.thick },
  pitch: { ...a.pitch, ...b.pitch },
  roll: { ...a.roll, ...b.roll },
});

/** Crawling low: a short neck, a long tail, short legs out to the sides and bent down. */
const CRAWL: Warp = {
  len: {
    '@neck': 0.22,
    head: 0.9,
    '@head': 1.6,
    '@tail': 0.95,
    '@hind': 0.5,
    '@front': 0.5,
    spine: 1.1,
    chest: 1.05,
  },
  thick: {
    '@head': [1.2, 0.8, 2.3],
    '@neck': 1.1,
    '@tail': [0.8, 0.75, 1],
    pelvis: [1.15, 0.62, 1],
    spine: [1.2, 0.6, 1],
    chest: [1.15, 0.62, 1],
    '@hind': 0.8,
    '@front': 0.8,
  },
  pitch: { neck1: -0.75, head: 0.6 },
  roll: { hip: 0.9, shoulder: 0.9, knee: -0.95, elbow: -0.95 },
};

/** A small round furry body on legs under it, a short neck, a round head. */
const FURRY: Warp = merge(CRAWL, {
  len: { '@hind': 0.55, '@front': 0.55, '@head': 1.4, '@tail': 0.6 },
  thick: {
    '@head': [1.6, 1.5, 1.3],
    pelvis: [1, 0.95, 1],
    spine: [1, 0.9, 1],
    chest: [1, 0.92, 1],
    '@tail': [0.55, 0.55, 1],
  },
  roll: { hip: 0.35, shoulder: 0.35, knee: -0.35, elbow: -0.35 },
});

function neighbour(id: string, plan: Warp, n: Neighbour): () => CreatureDesc {
  return () => {
    const d = make({
      id,
      base: diplodocus(),
      length: n.length,
      shape: merge(plan, n.shape),
      extras: (s) => n.extras?.(s, eyeOf(s) * 1.6) ?? [],
      colors: paints(...n.colors),
      ...(n.smooth ? { smooth: true } : {}),
      ...(n.detail ? { detail: n.detail } : {}),
    });
    const out: CreatureDesc = {
      ...d,
      ...(n.toothless ? { teeth: [] } : {}),
      ...(n.water ? { water: true } : {}),
    };
    if (n.swims === undefined) return out;
    return {
      ...out,
      gait: {
        ...out.gait,
        swim: {
          paddles: [
            ['shoulderL', 'shoulderR'],
            ['hipL', 'hipR'],
          ],
          tail: n.swims,
        },
      },
    };
  };
}

/** Round ears on top of the head (the mammals). */
const ears = (d: CreatureDesc, u: number, size = 1): Extra =>
  crest(
    d,
    'head',
    [
      [0.9 * u, 1.3 * u, -0.2 * u, 0.45 * u * size],
      [1.1 * u, 1.8 * u, -0.4 * u, 0.35 * u * size],
    ],
    true,
  );

/** A turtle's shell: a wide low dome over the back, with a ridge down the middle. */
function shell(d: CreatureDesc, u: number): Extra {
  const p = joint(d, 'pelvis');
  const c = joint(d, 'chest');
  const len = Math.abs(c[2] - p[2]);
  const top = Math.max(p[1], c[1]);
  const at = (z: number, y: number): V3 => [0, top + y, z];
  return {
    shapes: [
      {
        kind: 'tube',
        blend: len * 0.2,
        scale: [1.6, 0.55, 1],
        region: 3,
        pts: [
          { at: at(p[2] - len * 0.55, 0), r: len * 0.35, bone: 'pelvis' },
          { at: at((p[2] + c[2]) / 2, len * 0.15), r: len * 0.62, bone: 'spine' },
          { at: at(c[2] + len * 0.35, 0.02 * len), r: len * 0.42, bone: 'chest' },
        ],
      },
    ],
    claws: knobs(d, p[2] - len * 0.4, c[2] + len * 0.2, 7, [0], 0.4 * u, true).claws,
  };
}

const pc = (
  back: string,
  belly: string,
  pattern: string,
  kind: number,
  size: number,
  accent: string,
  iris = '#c8a030',
): Paint => [back, belly, pattern, kind, size, accent, iris];

/** Crocodile armour: rows of knobs down the back and tail. */
const scutes = (d: CreatureDesc, u: number) => {
  const tail = d.gait.tail;
  return knobs(
    d,
    joint(d, tail[4] ?? 'tail5')[2],
    joint(d, 'chest')[2],
    16,
    [0.45 * u, -0.45 * u, 1.1 * u, -1.1 * u],
    0.3 * u,
  );
};

export const NEIGHBOURS: Record<string, () => CreatureDesc> = {
  deinosuchus: neighbour('deinosuchus', CRAWL, {
    length: 11,
    swims: 0.35,
    extras: (d, u) => [scutes(d, u)],
    colors: [
      pc('#3e4a30', '#cfcfa8', '#26301c', 2, 0.6, '#5a6a3a'),
      pc('#6a6040', '#ded6b0', '#40382a', 2, 0.55, '#8a7a4a'),
      pc('#40423e', '#c4c2b6', '#262624', 2, 0.55, '#5a5a4e'),
    ],
  }),
  sarcosuchus: neighbour('sarcosuchus', CRAWL, {
    length: 11,
    swims: 0.35,
    shape: { thick: { '@head': [0.85, 0.7, 3] } },
    extras: (d, u) => [
      scutes(d, u),
      // The bulla: a knob on the tip of the long snout.
      crest(d, 'head', [
        [0, 0.6 * u, 6.4 * u, 0.7 * u],
        [0, 0.6 * u, 7 * u, 0.5 * u],
      ]),
    ],
    colors: [
      pc('#4a4a32', '#d2ceaa', '#2c2c1e', 1, 0.6, '#6a6a42'),
      pc('#7a6a48', '#e2d8b6', '#4a3e2a', 1, 0.55, '#9a8a5a'),
      pc('#464440', '#c8c4b8', '#2a2826', 1, 0.55, '#625e56'),
    ],
  }),
  simosuchus: neighbour('simosuchus', CRAWL, {
    length: 1.2,
    toothless: true,
    shape: {
      thick: { '@head': [1.5, 1.2, 1.1] },
      len: { '@tail': 0.6, '@hind': 0.65, '@front': 0.65 },
    },
    extras: (d, u) => [
      knobs(d, joint(d, 'tail3')[2], joint(d, 'chest')[2], 9, [0.4 * u, -0.4 * u], 0.3 * u),
    ],
    colors: [
      pc('#6a5a3a', '#e2d6b4', '#3e3420', 2, 0.1, '#8a7a4a'),
      pc('#b0905e', '#f0deba', '#6e5434', 2, 0.1, '#c8a46e'),
      pc('#5e5a54', '#d0cabe', '#38342e', 2, 0.1, '#7e7870'),
    ],
  }),
  archelon: neighbour('archelon', PLESIO, {
    length: 4.5,
    water: true,
    swims: 0.08,
    toothless: true,
    shape: {
      len: { '@neck': 0.35, '@tail': 0.18, '@front': 1.5, '@hind': 0.8, spine: 0.8 },
      thick: { '@head': [1.4, 1.4, 1.5], '@neck': 1.15 },
      pitch: { neck1: -0.75, head: 0.55 },
    },
    // A sea turtle's big front flippers, beating like wings; small hind ones steering.
    extras: (d, u) => [
      shell(d, u),
      ...seaFlippers(
        d,
        { reach: 1.3, sweep: 0.3, chord: 0.4 },
        { reach: 0.8, sweep: 0.4, chord: 0.45 },
      ),
    ],
    colors: [
      pc('#4a5a4e', '#d8dcc8', '#2c3a30', 3, 0.5, '#3e5a4a'),
      pc('#6a6450', '#e4dec8', '#403c2e', 3, 0.45, '#5a5440'),
      pc('#44484c', '#cacccc', '#282a2e', 3, 0.45, '#3a3e44'),
    ],
  }),
  protostega: neighbour('protostega', PLESIO, {
    length: 3,
    water: true,
    swims: 0.08,
    toothless: true,
    shape: {
      len: { '@neck': 0.35, '@tail': 0.18, '@front': 1.4, '@hind': 0.8, spine: 0.8 },
      thick: { '@head': [1.3, 1.3, 1.5], '@neck': 1.1 },
      pitch: { neck1: -0.75, head: 0.55 },
    },
    // A sea turtle's big front flippers, beating like wings; small hind ones steering.
    extras: (d, u) => [
      shell(d, u),
      ...seaFlippers(
        d,
        { reach: 1.3, sweep: 0.3, chord: 0.4 },
        { reach: 0.8, sweep: 0.4, chord: 0.45 },
      ),
    ],
    colors: [
      pc('#5a6a4a', '#e0e2cc', '#36422c', 2, 0.3, '#4a6040'),
      pc('#7a6e52', '#e8e0ca', '#4a4230', 2, 0.28, '#6a5e44'),
      pc('#4c5054', '#d0d2d2', '#2c2e32', 2, 0.28, '#40444a'),
    ],
  }),
  repenomamus: neighbour('repenomamus', FURRY, {
    length: 1,
    smooth: true,
    extras: (d, u) => [ears(d, u)],
    colors: [
      pc('#5a4634', '#c8b49a', '#3a2c20', 1, 0.08, '#2a2018', '#2a1a10'),
      pc('#9a7a56', '#e2d0b4', '#6a5236', 1, 0.08, '#4a3826', '#2a1a10'),
      pc('#5e5650', '#cac2b8', '#3a3430', 1, 0.08, '#2e2a26', '#2a1a10'),
    ],
  }),
  didelphodon: neighbour('didelphodon', FURRY, {
    length: 0.8,
    smooth: true,
    shape: { len: { '@tail': 0.9 }, thick: { '@head': [1.4, 1.35, 1.6] } },
    extras: (d, u) => [ears(d, u, 0.8)],
    colors: [
      pc('#7a7a78', '#e6e4de', '#4a4a48', 0, 0.06, '#e0d6d0', '#1a1410'),
      pc('#a8927a', '#efe4d6', '#6a5a48', 0, 0.06, '#e8dccc', '#1a1410'),
      pc('#6a6866', '#dcdad6', '#40403e', 0, 0.06, '#d8d4d0', '#1a1410'),
    ],
  }),
  castorocauda: neighbour('castorocauda', FURRY, {
    length: 0.45,
    smooth: true,
    swims: 0.3,
    shape: { thick: { '@tail': [1.6, 0.35, 1] }, len: { '@tail': 0.5 } },
    extras: (d, u) => [ears(d, u, 0.6)],
    colors: [
      pc('#5a3e2a', '#b89878', '#3a281a', 0, 0.04, '#2a1e14', '#1a1008'),
      pc('#8a6a4a', '#d8c0a0', '#5a4430', 0, 0.04, '#3a2c1e', '#1a1008'),
      pc('#4e4640', '#bab0a6', '#2e2a26', 0, 0.04, '#2a2622', '#1a1008'),
    ],
  }),
  koolasuchus: neighbour('koolasuchus', CRAWL, {
    length: 4.5,
    smooth: true,
    toothless: true,
    swims: 0.45,
    shape: { thick: { '@head': [1.8, 0.65, 1.5], '@tail': [0.55, 0.95, 1] } },
    extras: (d, u) => [
      // A fin along the tail, like a newt's.
      fin(
        d,
        d.gait.tail[1] ?? 'tail2',
        [0, 0.4 * u, 1 * u],
        [0, 1.6 * u, -1.5 * u],
        [0, 0.4 * u, -8 * u],
        0.15 * u,
      ),
    ],
    colors: [
      pc('#4a5a3e', '#d8d8b0', '#2e3a26', 2, 0.25, '#e0a03a'),
      pc('#7a6e4a', '#e6dcb6', '#4a4230', 2, 0.24, '#e8b03a'),
      pc('#44484a', '#cacaca', '#2a2c2e', 2, 0.24, '#e0a83a'),
    ],
  }),
  beelzebufo: neighbour('beelzebufo', FURRY, {
    length: 0.45,
    smooth: true,
    toothless: true,
    shape: {
      len: { '@tail': 0.05, '@neck': 0.1, '@head': 1.1, '@hind': 0.75, '@front': 0.6 },
      thick: {
        '@head': [2.6, 1.6, 1.4],
        pelvis: [1.4, 1.1, 1],
        spine: [1.5, 1.1, 1],
        chest: [1.5, 1.05, 1],
        '@hind': 1.1,
      },
      roll: { hip: 0.8, knee: -0.7 },
    },
    extras: (d, u) => [
      // Horny bumps over the eyes.
      crest(d, 'head', [[0.9 * u, 1.4 * u, 0.6 * u, 0.5 * u]], true),
    ],
    colors: [
      pc('#6a7a3a', '#e6e2b4', '#3e4a22', 2, 0.04, '#c8a040', '#e8c040'),
      pc('#b09a5a', '#f2e6c0', '#6e5e34', 2, 0.04, '#d8a840', '#e8c040'),
      pc('#5a5e54', '#d6d6cc', '#363a32', 2, 0.04, '#c0a040', '#e8c040'),
    ],
  }),
  metoposaurus: neighbour('metoposaurus', CRAWL, {
    length: 2.5,
    smooth: true,
    toothless: true,
    swims: 0.45,
    shape: { thick: { '@head': [2, 0.6, 1.6] }, len: { '@tail': 0.75 } },
    colors: [
      pc('#5a5a3e', '#dcd8b4', '#363622', 3, 0.2, '#8a8a5a'),
      pc('#8a7a52', '#ebdfbe', '#544a32', 3, 0.19, '#aa9a6a'),
      pc('#4a4c4c', '#cecece', '#2c2e2e', 3, 0.19, '#6a6c6c'),
    ],
  }),
  estesia: neighbour('estesia', CRAWL, {
    length: 2.5,
    shape: {
      thick: { '@head': [0.95, 0.75, 1.7], '@tail': [0.65, 0.7, 1] },
      len: { '@neck': 0.45, '@tail': 1.15 },
    },
    colors: [
      pc('#5a5232', '#ddd2a6', '#362e1c', 2, 0.12, '#7a6a3a', '#e0b030'),
      pc('#a8884e', '#f0dcb0', '#6a5230', 2, 0.11, '#c09a5a', '#e0b030'),
      pc('#504e4a', '#cac4ba', '#302e2c', 2, 0.11, '#6e6a62', '#e0b030'),
    ],
  }),
  palaeosaniwa: neighbour('palaeosaniwa', CRAWL, {
    length: 3,
    shape: {
      thick: { '@head': [0.95, 0.75, 1.8], '@tail': [0.65, 0.7, 1] },
      len: { '@neck': 0.5, '@tail': 1.2 },
    },
    colors: [
      pc('#3e4a30', '#d2d4ac', '#24301c', 1, 0.15, '#5a6a3a', '#e0b030'),
      pc('#8a7a4a', '#ebdeb4', '#56482c', 1, 0.14, '#a89a62', '#e0b030'),
      pc('#424440', '#c6c6be', '#262826', 1, 0.14, '#5e605a', '#e0b030'),
    ],
  }),
};
