import { fin, flipper, joint, type Extra } from '../addons';
import { diplodocus, type CreatureDesc, type V3 } from '../species';
import { extent, type Warp } from '../warp';

import { eyeOf } from './eye';
import { make, paints, type Paint } from './make';

/**
 * The sea reptiles, swimming in the pond: the long-necked plesiosaurs and elasmosaurus, the
 * big-headed pliosaurs (liopleurodon, kronosaurus), the mosasaurs with a fin on the tail, the
 * dolphin-like ichthyosaur and the sea crocodile dakosaurus. All are the diplodocus reshaped: the
 * legs turned out sideways and thinned, each carrying a real flipper — a long flat paddle, swept
 * back and tapering to a point (long and narrow on the plesiosaurs, the hind pair biggest on
 * the pliosaurs, small steering paddles on the mosasaurs and the ichthyosaur). Each family swims
 * its own way (see `Gait.swim.style`).
 */

/** A pair of flippers: how far past the limb's tip they reach, swept back, how broad. */
export interface Paddle {
  reach: number;
  sweep: number;
  chord: number;
}

type Paints = readonly [Paint, Paint, Paint];

interface Swimmer {
  length: number;
  shape?: Warp;
  extras?: (d: CreatureDesc, u: number) => Extra[];
  colors: Paints;
  /** How hard the tail beats when swimming (0.1 a plesiosaur … 0.5 a fish-like one). */
  tail?: number;
  style: 'flap' | 'tail' | 'wave';
  front: Paddle;
  hind: Paddle;
  detail?: number;
}

const merge = (a: Warp, b: Warp = {}): Warp => ({
  len: { ...a.len, ...b.len },
  thick: { ...a.thick, ...b.thick },
  pitch: { ...a.pitch, ...b.pitch },
  roll: { ...a.roll, ...b.roll },
});

/**
 * Flippers: the legs swung out to the sides and flattened (thin up and down, broad front to
 * back), the neck stretched forward, a short tail.
 */
export const PLESIO: Warp = {
  len: { '@neck': 1.1, '@tail': 0.35, '@hind': 0.95, '@front': 1.05, spine: 0.9 },
  thick: {
    // Thin limbs: the flippers are the paddles round them.
    '@hind': [0.32, 0.42, 0.5],
    '@front': [0.32, 0.42, 0.5],
    '@neck': 0.85,
    '@tail': 0.9,
    pelvis: [1.05, 0.78, 1],
    spine: [1.08, 0.75, 1],
    chest: [1.05, 0.78, 1],
  },
  pitch: { neck1: -0.62, head: 0.35 },
  roll: { hip: 1.3, shoulder: 1.25, knee: 0.15, elbow: 0.15 },
};

/** A long body with a long tail: mosasaurs, the sea crocodile. */
const MOSA: Warp = merge(PLESIO, {
  len: {
    '@neck': 0.25,
    '@tail': 1.25,
    head: 0.9,
    '@head': 1.7,
    spine: 1.3,
    chest: 1.2,
    '@hind': 0.7,
    '@front': 0.75,
  },
  thick: {
    '@head': [1.3, 1.1, 2.2],
    '@neck': 1.15,
    '@tail': [0.75, 1.15, 1],
    pelvis: [0.95, 0.8, 1],
    spine: [0.95, 0.8, 1],
    chest: [0.95, 0.82, 1],
  },
  pitch: { neck1: -0.75, head: 0.6 },
});

/** Both pairs of flippers on a reshaped body, at the body's height, a little thick. */
export function seaFlippers(b: CreatureDesc, front: Paddle, hind: Paddle): Extra[] {
  const body = extent(b).length;
  const y = joint(b, 'pelvis')[1];
  const half = body * 0.009;
  return [
    flipper(b, ['shoulderL', 'elbowL', 'wristL', 'handL', 'handTipL'], { ...front, y, half }),
    flipper(b, ['hipL', 'kneeL', 'ankleL', 'footL', 'toeL'], { ...hind, y, half }),
  ];
}

/** The swimmer's description: flippers that row, the tail's beat. */
function swimmer(id: string, plan: Warp, s: Swimmer): () => CreatureDesc {
  return () => {
    const d = make({
      id,
      base: diplodocus(),
      length: s.length,
      shape: merge(plan, s.shape),
      extras: (b) => [...seaFlippers(b, s.front, s.hind), ...(s.extras?.(b, eyeOf(b) * 1.6) ?? [])],
      colors: paints(...s.colors),
      ...(s.detail ? { detail: s.detail } : {}),
    });
    return {
      ...d,
      water: true,
      gait: {
        ...d.gait,
        swim: {
          paddles: [
            ['shoulderL', 'shoulderR'],
            ['hipL', 'hipR'],
          ],
          tail: s.tail ?? 0.15,
          style: s.style,
        },
      },
    };
  };
}

/** A fin on the tail's end: a tall crescent (ichthyosaur) or a fin hanging down (mosasaur). */
function tailFin(d: CreatureDesc, u: number, up: number, down: number): Extra {
  const tail = d.gait.tail;
  const bone = tail[tail.length - 1] ?? 'tail7';
  const t = joint(d, bone);
  const k = joint(d, tail[tail.length - 3] ?? bone);
  const back = Math.max(1, Math.abs(t[2] - k[2]));
  const rel = (p: V3): V3 => [p[0] - t[0], p[1] - t[1], p[2] - t[2]];
  const out: Extra = { shapes: [], claws: [] };
  for (const [h, sign] of [
    [up, 1],
    [down, -1],
  ] as const) {
    if (h <= 0) continue;
    out.shapes.push(
      ...fin(
        d,
        bone,
        rel([t[0], t[1], t[2] + back * 0.5]),
        rel([t[0], t[1], t[2] - back * 0.25]),
        rel([t[0], t[1] + sign * h * u, t[2] - back * 0.55]),
        0.12 * u,
      ).shapes,
    );
  }
  return out;
}

const pc = (
  back: string,
  belly: string,
  pattern: string,
  kind: number,
  size: number,
  accent: string,
  iris = '#d0a030',
): Paint => [back, belly, pattern, kind, size, accent, iris];

export const SEA: Record<string, () => CreatureDesc> = {
  plesio: swimmer('plesio', PLESIO, {
    style: 'flap',
    front: { reach: 1.45, sweep: 0.3, chord: 0.36 },
    hind: { reach: 1.4, sweep: 0.4, chord: 0.36 },
    length: 4.5,
    colors: [
      pc('#3e5a6a', '#d8e2e2', '#24343e', 2, 0.35, '#5a8a9a'),
      pc('#6a6a5a', '#e6e4d6', '#3e3e32', 2, 0.32, '#8a8a72'),
      pc('#3a4048', '#cfd4d8', '#20242a', 2, 0.32, '#5a6a7a'),
    ],
  }),
  elasmosaurus: swimmer('elasmosaurus', PLESIO, {
    style: 'flap',
    front: { reach: 1.5, sweep: 0.3, chord: 0.34 },
    hind: { reach: 1.4, sweep: 0.4, chord: 0.34 },
    length: 12,
    shape: { len: { '@neck': 2.1 }, thick: { '@neck': 0.75 } },
    colors: [
      pc('#2e4a5e', '#d4e0e4', '#1a2a36', 1, 0.8, '#4a7a8e'),
      pc('#5e6a5e', '#e2e6dc', '#363e36', 1, 0.75, '#7a8a7a'),
      pc('#363c46', '#ccd2d8', '#1c2026', 1, 0.75, '#4e5e70'),
    ],
  }),
  liopleurodon: swimmer('liopleurodon', PLESIO, {
    style: 'flap',
    front: { reach: 1.25, sweep: 0.3, chord: 0.38 },
    hind: { reach: 1.6, sweep: 0.4, chord: 0.41 },
    length: 7,
    shape: {
      len: { '@neck': 0.2, head: 0.9, '@head': 2.4, '@hind': 1.1, '@front': 1.1 },
      thick: { '@head': [1.6, 1.4, 2.4], '@neck': 1.3 },
      pitch: { neck1: -0.75, head: 0.6 },
    },
    tail: 0.12,
    colors: [
      pc('#3a4a5a', '#d6dcdc', '#22303c', 3, 0.6, '#6a5a8a'),
      pc('#5a5448', '#e2dccc', '#363226', 3, 0.55, '#8a7a5a'),
      pc('#34383e', '#c8ccd0', '#1c1e22', 3, 0.55, '#5a4a6a'),
    ],
  }),
  kronosaurus: swimmer('kronosaurus', PLESIO, {
    style: 'flap',
    front: { reach: 1.25, sweep: 0.3, chord: 0.38 },
    hind: { reach: 1.6, sweep: 0.4, chord: 0.41 },
    length: 10,
    shape: {
      len: { '@neck': 0.2, head: 0.9, '@head': 2.6, '@hind': 1.1, '@front': 1.1 },
      thick: { '@head': [1.5, 1.35, 2.8], '@neck': 1.3, spine: [1.12, 0.8, 1] },
      pitch: { neck1: -0.75, head: 0.6 },
    },
    tail: 0.12,
    colors: [
      pc('#2e3e4a', '#d0d8dc', '#1a242e', 1, 0.8, '#3e6a7a'),
      pc('#5a4e40', '#e0d6c4', '#382e22', 1, 0.75, '#7a6a4a'),
      pc('#2e3238', '#c4c8cc', '#181a1e', 1, 0.75, '#3e4e5e'),
    ],
  }),
  mosa: swimmer('mosa', MOSA, {
    style: 'wave',
    front: { reach: 0.95, sweep: 0.3, chord: 0.51 },
    hind: { reach: 0.85, sweep: 0.4, chord: 0.51 },
    detail: 1.04,
    length: 13,
    tail: 0.4,
    extras: (d, u) => [tailFin(d, u, 1.2, 3.2)],
    colors: [
      pc('#2e4a40', '#d4dcd2', '#1a2c26', 2, 0.6, '#3e7a6a'),
      pc('#5e5a40', '#e2dcc6', '#3a3624', 2, 0.55, '#7a7a4a'),
      pc('#30363c', '#c8ccd0', '#1a1e22', 2, 0.55, '#3e5e6e'),
    ],
  }),
  tylosaurus: swimmer('tylosaurus', MOSA, {
    style: 'wave',
    front: { reach: 0.95, sweep: 0.3, chord: 0.51 },
    hind: { reach: 0.85, sweep: 0.4, chord: 0.51 },
    detail: 1.06,
    length: 12,
    tail: 0.4,
    shape: { thick: { '@head': [1.2, 1.05, 2.5] } },
    extras: (d, u) => [tailFin(d, u, 1, 2.8)],
    colors: [
      pc('#3a3e4e', '#d6d8e0', '#22242e', 1, 0.6, '#5a5a8a'),
      pc('#605848', '#e4dcc8', '#3a3426', 1, 0.55, '#8a7a5a'),
      pc('#34363c', '#cacccf', '#1c1e22', 1, 0.55, '#4a4a6a'),
    ],
  }),
  ichthyo: swimmer('ichthyo', MOSA, {
    style: 'tail',
    front: { reach: 1.15, sweep: 0.3, chord: 0.44 },
    hind: { reach: 0.7, sweep: 0.4, chord: 0.44 },
    length: 4,
    tail: 0.6,
    shape: {
      len: { '@tail': 0.85, spine: 1, chest: 1, '@hind': 0.45, '@front': 0.75 },
      thick: {
        '@head': [0.85, 0.9, 2.6],
        pelvis: [0.92, 1.1, 1],
        spine: [0.95, 1.15, 1],
        chest: [0.95, 1.12, 1],
        '@tail': [0.6, 0.85, 1],
      },
    },
    extras: (d, u) => [
      tailFin(d, u, 3, 3),
      // A dorsal fin, like a dolphin's.
      fin(
        d,
        'spine',
        [0, 1.6 * u, 1.4 * u],
        [0, 1.6 * u, -1.4 * u],
        [0, 4.4 * u, -1.6 * u],
        0.14 * u,
      ),
    ],
    colors: [
      pc('#3a5a7a', '#e2eaf0', '#22384c', 0, 0.3, '#5a8ab0'),
      pc('#6a6a6a', '#eceae6', '#404040', 0, 0.3, '#8a8a8a'),
      pc('#3a4250', '#d6dce2', '#20262e', 0, 0.3, '#5a6a80'),
    ],
  }),
  dakosaurus: swimmer('dakosaurus', MOSA, {
    style: 'wave',
    front: { reach: 0.8, sweep: 0.3, chord: 0.48 },
    hind: { reach: 0.9, sweep: 0.4, chord: 0.48 },
    length: 5,
    tail: 0.35,
    shape: { thick: { '@head': [1.2, 1.2, 1.9] }, len: { '@hind': 0.8, '@front': 0.7 } },
    extras: (d, u) => [tailFin(d, u, 0.8, 2.2)],
    colors: [
      pc('#4a5a3e', '#d8d8c0', '#2c3624', 3, 0.35, '#6a7a4a'),
      pc('#7a6a4a', '#e8dcc0', '#4a3e2a', 3, 0.32, '#9a8a5a'),
      pc('#40444a', '#cccdcc', '#24262a', 3, 0.32, '#5a6060'),
    ],
  }),
};
