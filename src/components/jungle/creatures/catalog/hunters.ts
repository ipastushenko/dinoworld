import {
  backAt,
  crest,
  feathers,
  fin,
  horn,
  joint,
  knobs,
  sail,
  spikes,
  type Extra,
} from '../addons';
import { trex, type CreatureDesc, type V3 } from '../species';
import type { Warp } from '../warp';

import { eyeOf } from './eye';
import { make, paints, type Paint } from './make';

/**
 * The meat-eaters: big hunters grown from the T-rex (allosaurus, giganotosaurus, carnotaurus…),
 * the fish-eaters with crocodile snouts and sails (spinosaurus, baryonyx, suchomimus), and the
 * small fast ones (raptors, troodon, compsognathus…) with long legs, long tails, bigger arms and
 * feathers. Each is the T-rex reshaped, then given its own horns, crests or sail.
 */

type Paints = readonly [Paint, Paint, Paint];

interface Hunter {
  length: number;
  /** Changes to the plan's shape (merged over it). */
  shape?: Warp;
  extras?: (d: CreatureDesc, u: number) => Extra[];
  colors: Paints;
  toothless?: boolean;
  detail?: number;
}

const merge = (a: Warp, b: Warp = {}): Warp => ({
  len: { ...a.len, ...b.len },
  thick: { ...a.thick, ...b.thick },
  pitch: { ...a.pitch, ...b.pitch },
});

/** A big hunter: the T-rex's body a little longer and leaner, a longer neck. */
const BIG: Warp = {
  len: { neck: 1.2, '@front': 1.2, '@tail': 1.1 },
  thick: {
    pelvis: [0.88, 0.95, 1],
    spine: [0.86, 0.93, 1],
    chest: [0.86, 0.93, 1],
    '@tail': [0.88, 0.92, 1],
    '@front': 1.1,
  },
};

/** A small hunter: long legs and tail, a slim body, a smaller head, long grasping arms. */
const SMALL: Warp = {
  len: { neck: 1.7, '@front': 2.3, '@tail': 1.45, '@hind': 1.22, spine: 1.05 },
  thick: {
    '@head': [0.62, 0.66, 0.8],
    neck: [0.6, 0.62, 1],
    pelvis: [0.62, 0.66, 1],
    spine: [0.6, 0.62, 1],
    chest: [0.62, 0.64, 1],
    '@tail': [0.6, 0.6, 1],
    '@hind': [0.62, 0.66, 0.85],
    '@front': 0.95,
  },
  pitch: { neck: 0.35, head: -0.25 },
};

/** A fish-eater: a long, narrow crocodile snout, a long body. */
const FISH: Warp = {
  len: { neck: 1.5, '@front': 1.8, '@tail': 1.2, spine: 1.15 },
  thick: {
    '@head': [0.58, 0.6, 1.75],
    neck: [0.75, 0.78, 1],
    pelvis: [0.85, 0.92, 1],
    spine: [0.82, 0.9, 1],
    chest: [0.82, 0.9, 1],
    '@tail': [0.82, 0.9, 1],
    '@front': 1.3,
  },
  pitch: { neck: 0.2, head: -0.1 },
};

function hunter(id: string, plan: Warp, h: Hunter): () => CreatureDesc {
  return () => {
    const d = make({
      id,
      base: trex(),
      length: h.length,
      shape: merge(plan, h.shape),
      // Ornaments are measured in eyes; the cartoon eye is small, so a little more than one.
      extras: (s) => h.extras?.(s, eyeOf(s) * 1.8) ?? [],
      colors: paints(...h.colors),
      ...(h.detail ? { detail: h.detail } : {}),
    });
    return h.toothless ? { ...d, teeth: [] } : d;
  };
}

// ---------- ornaments shared by several ----------

/** Little horns over the eyes (allosaurs, tyrannosaurs). */
const browHorns = (d: CreatureDesc, u: number, len = 0.8, up = 1): Extra =>
  horn(d, 'browL', [-0.1 * u, 0.15 * u, 0.4 * u], [0.25, up, 0.45], len * u, 0.32 * u, true);

/** A low ridge of bumps along the snout. */
const snoutRidge = (d: CreatureDesc, u: number, h = 1): Extra =>
  crest(d, 'head', [
    [0, 1.15 * u * h, 1 * u, 0.2 * u],
    [0, 1.05 * u * h, 2.6 * u, 0.18 * u],
    [0, 0.75 * u * h, 4 * u, 0.12 * u],
  ]);

/** A coat of feathers: on the arms (a little wing), a fan at the tail's end, a tuft on the head. */
function featherCoat(d: CreatureDesc, u: number, k = 1, head = true): Extra[] {
  const arm = Math.hypot(
    ...(joint(d, 'handL').map((v, i) => v - (joint(d, 'elbowL')[i] ?? 0)) as [
      number,
      number,
      number,
    ]),
  );
  const tail = d.gait.tail;
  const last = tail[tail.length - 1] ?? 'tail5';
  const out = [
    feathers(
      d,
      'elbowL',
      [0, 0, 0],
      [0, -0.05 * arm, arm * 0.9],
      6,
      arm * 1.1 * k,
      [0.4, -0.6, -0.7],
      true,
    ),
    feathers(d, last, [0, 0, 0.3 * u], [0, 0, -1.4 * u], 7, 2.2 * u * k, [0.6, 0.1, -1], true),
  ];
  if (head)
    out.push(
      feathers(
        d,
        'head',
        [0, 1.1 * u, -0.6 * u],
        [0, 0.9 * u, -2 * u],
        4,
        1.5 * u * k,
        [0, 1, -0.7],
      ),
    );
  return out;
}

/** A raptor's big sickle claw, held up on the second toe. */
function sickle(d: CreatureDesc, u: number): Extra {
  const out: Extra = { shapes: [], claws: [] };
  for (const s of ['L', 'R'] as const) {
    const f = joint(d, `foot${s}`);
    const sx = s === 'L' ? 1 : -1;
    const from: V3 = [f[0] - sx * 0.15 * u, f[1] + 0.4 * u, f[2] + 0.5 * u];
    out.claws.push({
      bone: `foot${s}`,
      from,
      to: [from[0], from[1] + 0.9 * u, from[2] + 0.6 * u],
      r: 0.22 * u,
    });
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
  iris = '#e0a030',
): Paint => [back, belly, pattern, kind, size, accent, iris];

// ---------- the big hunters ----------

export const HUNTERS: Record<string, () => CreatureDesc> = {
  giganoto: hunter('giganoto', BIG, {
    length: 12.5,
    shape: { thick: { '@head': [0.82, 0.9, 1.2] } },
    extras: (d, u) => [browHorns(d, u, 0.6), snoutRidge(d, u)],
    colors: [
      pc('#6a4a3a', '#dccbb0', '#3a2418', 2, 0.9, '#9a3a2a'),
      pc('#b08060', '#f0dcc0', '#6e4228', 2, 0.8, '#b8562e'),
      pc('#56504c', '#c6beb2', '#2c2826', 2, 0.8, '#b04a2e'),
    ],
  }),
  tyrannotitan: hunter('tyrannotitan', BIG, {
    length: 12.2,
    shape: { thick: { '@head': [0.84, 0.92, 1.15], spine: [0.92, 0.98, 1] } },
    extras: (d, u) => [browHorns(d, u, 0.5), snoutRidge(d, u, 0.9)],
    colors: [
      pc('#3e5a3a', '#d6d2a8', '#24361f', 1, 1.1, '#7a8a3a'),
      pc('#a8784a', '#ecd8b0', '#5e3e22', 1, 1, '#8a5a2a'),
      pc('#4a4448', '#c4bcb4', '#7a2a24', 1, 0.9, '#7a2a24'),
    ],
  }),
  carno: hunter('carno', BIG, {
    length: 8,
    shape: {
      len: { '@front': 0.55, '@hind': 1.12 },
      thick: { '@head': [0.95, 1.05, 0.72], '@front': 0.8, neck: [0.95, 1, 1] },
    },
    extras: (d, u) => [
      // Bull horns: thick, short, out to the sides over the eyes.
      horn(d, 'browL', [0.1 * u, 0.1 * u, -0.1 * u], [1, 0.6, -0.1], 2.4 * u, 0.7 * u, true),
      knobs(d, joint(d, 'tail2')[2], joint(d, 'chest')[2], 9, [0.35, -0.35], 0.18 * u),
    ],
    colors: [
      pc('#8a2e22', '#e4c8a6', '#3a1410', 1, 0.6, '#2a1a14'),
      pc('#c0603a', '#f0d6b0', '#6a2c18', 1, 0.55, '#4a2414'),
      pc('#5a3a36', '#c8b6a8', '#e07a3a', 1, 0.5, '#e07a3a'),
    ],
  }),
  majungasaurus: hunter('majungasaurus', BIG, {
    length: 7,
    shape: {
      len: { '@front': 0.55, neck: 0.9 },
      thick: { '@head': [0.92, 1.05, 0.78], '@front': 0.8, neck: [1, 1.05, 1] },
    },
    extras: (d, u) => [
      // One knob of a horn on top of the head.
      horn(d, 'head', [0, 1.1 * u, 0.6 * u], [0, 1, 0.3], 1.6 * u, 0.75 * u),
      knobs(d, joint(d, 'pelvis')[2], joint(d, 'neck')[2], 8, [0], 0.16 * u),
    ],
    colors: [
      pc('#7a6a3a', '#dcd2a6', '#3e341a', 2, 0.5, '#b83a2a'),
      pc('#c49a5a', '#f2e0b8', '#7a5a2a', 2, 0.45, '#c0502a'),
      pc('#606060', '#cac4b8', '#303030', 2, 0.45, '#c0502a'),
    ],
  }),
  albertosaurus: hunter('albertosaurus', BIG, {
    length: 9,
    shape: { len: { '@hind': 1.08 }, thick: { '@head': [0.85, 0.9, 1.05] } },
    extras: (d, u) => [browHorns(d, u, 0.55)],
    colors: [
      pc('#4a6a3e', '#d8d4a6', '#2a3a20', 1, 0.7, '#8a5a30'),
      pc('#b4885a', '#f0dcb4', '#7a5432', 1, 0.6, '#9a5a30'),
      pc('#525458', '#c8c2b6', '#2a2a2e', 1, 0.6, '#a04a30'),
    ],
  }),
  daspletosaurus: hunter('daspletosaurus', BIG, {
    length: 9,
    shape: {
      len: { neck: 0.95, '@front': 0.85 },
      thick: { '@head': [1.02, 1.04, 1], spine: [1, 1, 1], pelvis: [0.98, 1, 1] },
    },
    extras: (d, u) => [browHorns(d, u, 0.7), snoutRidge(d, u, 0.95)],
    colors: [
      pc('#5a3e2a', '#dcc8a0', '#2e1e12', 3, 1, '#8a2a20'),
      pc('#a8743e', '#eed6a8', '#6a4420', 3, 0.9, '#a03a22'),
      pc('#3e3e44', '#c0b8ae', '#8a3a28', 3, 0.9, '#8a3a28'),
    ],
  }),
  tarbosaurus: hunter('tarbosaurus', BIG, {
    length: 10,
    shape: {
      len: { '@front': 0.75 },
      thick: { '@head': [0.88, 1, 1.08], spine: [0.95, 1, 1], pelvis: [0.95, 1, 1] },
    },
    extras: (d, u) => [browHorns(d, u, 0.45)],
    colors: [
      pc('#6a5a3a', '#e0d4ac', '#3a301a', 1, 0.9, '#7a6a3a'),
      pc('#caa064', '#f4e4bc', '#8a6430', 1, 0.8, '#a0703a'),
      pc('#5a5a5a', '#ccc6ba', '#2c2c2c', 1, 0.8, '#904a2a'),
    ],
  }),
  yutyrannus: hunter('yutyrannus', BIG, {
    length: 9,
    shape: { len: { '@front': 1.4 }, thick: { '@head': [0.82, 0.9, 1.1] } },
    extras: (d, u) => [
      crest(d, 'head', [
        [0, 1.3 * u, 0.4 * u, 0.3 * u],
        [0, 1.6 * u, 2 * u, 0.25 * u],
        [0, 1.2 * u, 3.6 * u, 0.15 * u],
      ]),
      ...featherCoat(d, u, 1.1),
      // A shaggy mane down the neck and back.
      spikes(d, joint(d, 'pelvis')[2], joint(d, 'neck')[2], 10, () => 1.2 * u, {
        dir: [0, 1, -0.9],
        r: 0.4 * u,
      }),
    ],
    colors: [
      pc('#7a6a5a', '#e8e0d0', '#4a3a2a', 1, 0.8, '#c8b8a0'),
      pc('#c8a070', '#f6ead4', '#8a6438', 1, 0.7, '#e8d0a8'),
      pc('#8a8a90', '#eceae4', '#4a4a52', 1, 0.7, '#f0f0f0'),
    ],
  }),
  ceratosaurus: hunter('ceratosaurus', BIG, {
    length: 6.5,
    shape: { len: { '@tail': 1.25 }, thick: { '@head': [0.85, 0.95, 1.08] } },
    extras: (d, u) => [
      horn(d, 'head', [0, 1 * u, 3.4 * u], [0, 1, 0.15], 1.5 * u, 0.32 * u),
      browHorns(d, u, 0.8, 1.2),
      knobs(d, joint(d, 'tail4')[2], joint(d, 'neck')[2], 16, [0], 0.2 * u),
    ],
    colors: [
      pc('#3a4a2e', '#cfcfa0', '#c87a2a', 1, 0.5, '#c87a2a'),
      pc('#a07448', '#ecd6ac', '#5a3a1e', 1, 0.45, '#d0602a'),
      pc('#3c3c40', '#bcb6ac', '#e0a03a', 1, 0.45, '#e0a03a'),
    ],
  }),
  megalosaurus: hunter('megalosaurus', BIG, {
    length: 8,
    shape: { len: { '@front': 1.5 }, thick: { '@head': [0.82, 0.86, 1.15], '@front': 1.25 } },
    extras: (d, u) => [snoutRidge(d, u, 0.8)],
    colors: [
      pc('#5e5232', '#dcd0a4', '#2e2818', 2, 0.7, '#6e5e32'),
      pc('#b8905c', '#f0dcb4', '#6e5030', 2, 0.6, '#8a6a3a'),
      pc('#4e4e52', '#c4beb2', '#26262a', 2, 0.6, '#7a4a32'),
    ],
  }),
  concavenator: hunter('concavenator', BIG, {
    length: 6,
    shape: { len: { '@front': 1.5 }, thick: { '@head': [0.8, 0.85, 1.1] } },
    extras: (d, u) => {
      // A tall pointed hump over the hips.
      const z = joint(d, 'pelvis')[2];
      return [sail(d, z - 3 * u, z + 2 * u, 3.2 * u, 7), ...featherCoat(d, u, 0.7, false)];
    },
    colors: [
      pc('#4e5e36', '#d6d4a6', '#2a3218', 1, 0.5, '#c0502a'),
      pc('#b08850', '#f0dcb0', '#6a4c26', 1, 0.45, '#c86a2a'),
      pc('#4e4a4c', '#c6beb4', '#262426', 1, 0.45, '#c04a2a'),
    ],
  }),
  dilopho: hunter('dilopho', BIG, {
    length: 7,
    shape: {
      len: { neck: 1.35, '@front': 1.5 },
      thick: { '@head': [0.7, 0.78, 1.1], neck: [0.82, 0.86, 1] },
    },
    extras: (d, u) => [
      // Two thin crests side by side along the top of the head.
      fin(
        d,
        'head',
        [0.32 * u, 1 * u, 3.6 * u],
        [0.32 * u, 1.1 * u, 0],
        [0.4 * u, 2.6 * u, 1.2 * u],
        0.08 * u,
        true,
      ),
    ],
    colors: [
      pc('#5a7a3a', '#e0dcae', '#2e4a20', 1, 0.5, '#d0402a'),
      pc('#c09a58', '#f4e2b8', '#7a5a2a', 1, 0.45, '#d04a2a'),
      pc('#505858', '#c8c4b8', '#28302e', 1, 0.45, '#e0502a'),
    ],
  }),
  cryolopho: hunter('cryolopho', BIG, {
    length: 6.5,
    shape: { len: { neck: 1.3, '@front': 1.45 }, thick: { '@head': [0.75, 0.82, 1.05] } },
    extras: (d, u) => [
      // A comb crest standing across the head over the eyes, like a quiff.
      fin(
        d,
        'head',
        [0.75 * u, 1 * u, 1.4 * u],
        [-0.75 * u, 1 * u, 1.4 * u],
        [0, 2.7 * u, 1.2 * u],
        0.12 * u,
      ),
      fin(
        d,
        'head',
        [0.6 * u, 1.8 * u, 1.3 * u],
        [0.95 * u, 1 * u, 1.35 * u],
        [0.75 * u, 2.4 * u, 1.25 * u],
        0.1 * u,
        true,
      ),
    ],
    colors: [
      pc('#4a5a6a', '#dfe2e2', '#2a3440', 1, 0.5, '#d8b040', '#e0b030'),
      pc('#b0905c', '#f2e0b8', '#6a5030', 1, 0.45, '#d8a03a'),
      pc('#5a5e66', '#d0d0cc', '#2c3036', 1, 0.45, '#e8c040'),
    ],
  }),

  // ---------- the fish-eaters ----------

  spino: hunter('spino', FISH, {
    detail: 1.32,
    length: 15,
    shape: { len: { '@hind': 0.78, '@tail': 1.3 }, thick: { '@tail': [0.7, 1.25, 1] } },
    extras: (d, u) => {
      const z0 = joint(d, 'tail2')[2];
      const z1 = joint(d, 'neck')[2];
      return [
        sail(
          d,
          z0,
          z1,
          (backAt(d, joint(d, 'spine')[2])[1] - joint(d, 'pelvis')[1]) * 3.2 + 2 * u,
          12,
        ),
        browHorns(d, u, 0.4),
      ];
    },
    colors: [
      pc('#4a6a5a', '#dcd8b4', '#24342c', 1, 1, '#c0502a', '#d0a030'),
      pc('#a8845a', '#f0dcb8', '#6a4a2a', 1, 0.9, '#d06030'),
      pc('#4a4e56', '#c4c0b6', '#22262c', 1, 0.9, '#d0402a'),
    ],
  }),
  baryonyx: hunter('baryonyx', FISH, {
    detail: 1.12,
    length: 8.5,
    shape: { thick: { '@front': 1.5 } },
    extras: (d, u) => [
      crest(d, 'head', [
        [0, 1.1 * u, 0.4 * u, 0.28 * u],
        [0, 1.25 * u, 1.4 * u, 0.22 * u],
      ]),
      // The great thumb claws.
      {
        shapes: [],
        claws: (['L', 'R'] as const).map((s) => {
          const h = joint(d, `hand${s}`);
          const sx = s === 'L' ? 1 : -1;
          return {
            bone: `hand${s}`,
            from: [h[0] - sx * 0.1 * u, h[1], h[2] + 0.3 * u] as V3,
            to: [h[0] - sx * 0.2 * u, h[1] - 0.7 * u, h[2] + 1.4 * u] as V3,
            r: 0.3 * u,
          };
        }),
      },
    ],
    colors: [
      pc('#5a6a4a', '#dcd8ae', '#2e3a24', 2, 0.6, '#6a8a5a'),
      pc('#b09060', '#f0dcb8', '#6a5030', 2, 0.55, '#a07a4a'),
      pc('#50545a', '#c6c2b6', '#262a30', 2, 0.55, '#5a7a8a'),
    ],
  }),
  suchomimus: hunter('suchomimus', FISH, {
    detail: 1.12,
    length: 10,
    extras: (d, u) => [sail(d, joint(d, 'tail2')[2], joint(d, 'chest')[2], 2.4 * u, 10)],
    colors: [
      pc('#6a5a3a', '#e0d6ac', '#3a2e1a', 1, 0.8, '#b0603a'),
      pc('#c49c60', '#f4e2b8', '#7a5a30', 1, 0.7, '#c86a3a'),
      pc('#525050', '#c8c2b6', '#2a2828', 1, 0.7, '#c05a3a'),
    ],
  }),

  // ---------- the small, fast ones ----------

  raptor: hunter('raptor', SMALL, {
    length: 2,
    extras: (d, u) => [...featherCoat(d, u), sickle(d, u)],
    colors: [
      pc('#6a5a3e', '#e4dcc4', '#3a2e1e', 1, 0.15, '#3a8a6a', '#e0b030'),
      pc('#c49a62', '#f4e4c4', '#7a5a32', 1, 0.14, '#d06a3a'),
      pc('#4e4e56', '#cccac2', '#24242a', 1, 0.14, '#3a6ab0', '#f0c030'),
    ],
  }),
  deinonychus: hunter('deinonychus', SMALL, {
    length: 3.3,
    shape: { thick: { '@head': [0.7, 0.72, 0.85] } },
    extras: (d, u) => [...featherCoat(d, u), sickle(d, u)],
    colors: [
      pc('#3e4e3a', '#d6d6b6', '#1e2a1c', 1, 0.25, '#b04030'),
      pc('#b88858', '#f2e0c0', '#6e4c2c', 1, 0.22, '#c05a30'),
      pc('#3a3a40', '#c4c2bc', '#1c1c20', 1, 0.22, '#d04a30'),
    ],
  }),
  utahraptor: hunter('utahraptor', SMALL, {
    length: 6,
    shape: {
      thick: { '@head': [0.74, 0.76, 0.9], spine: [0.7, 0.72, 1], pelvis: [0.72, 0.76, 1] },
    },
    extras: (d, u) => [...featherCoat(d, u), sickle(d, u)],
    colors: [
      pc('#5a4a3a', '#e2d8c4', '#2e241a', 3, 0.45, '#2a5a8a'),
      pc('#c09868', '#f4e6cc', '#7a5a34', 3, 0.4, '#3a6a9a'),
      pc('#56565e', '#d0cec8', '#2a2a30', 3, 0.4, '#3a7ac0'),
    ],
  }),
  dakotaraptor: hunter('dakotaraptor', SMALL, {
    length: 5.5,
    extras: (d, u) => [...featherCoat(d, u, 1.3), sickle(d, u)],
    colors: [
      pc('#4a3e36', '#e0d8c8', '#241e18', 1, 0.35, '#8a2a2a'),
      pc('#b48a5e', '#f2e2c6', '#6a4a2c', 1, 0.32, '#a03a2a'),
      pc('#3c3c42', '#c8c6c0', '#1e1e22', 1, 0.32, '#b03a2a'),
    ],
  }),
  troodon: hunter('troodon', SMALL, {
    length: 2.4,
    shape: { thick: { '@head': [0.7, 0.7, 0.8] } },
    extras: (d, u) => [...featherCoat(d, u, 0.8)],
    colors: [
      pc('#6a6448', '#ece6cc', '#3a3624', 2, 0.12, '#4a7a9a', '#f0d040'),
      pc('#c8a476', '#f6ead2', '#7a6038', 2, 0.11, '#c07a3a', '#f0d040'),
      pc('#5a5a60', '#d6d4ce', '#2c2c32', 2, 0.11, '#5a8ab0', '#f0d040'),
    ],
  }),
  compy: hunter('compy', SMALL, {
    length: 1.1,
    shape: { len: { '@tail': 1.6 } },
    colors: [
      pc('#6a7a3a', '#e6e2b8', '#34401a', 1, 0.06, '#9aa04a'),
      pc('#c8a868', '#f6e8c8', '#7a6234', 1, 0.05, '#c0903a'),
      pc('#5c5c58', '#d2d0c6', '#2e2e2a', 1, 0.05, '#8a9050'),
    ],
  }),
  coelophysis: hunter('coelophysis', SMALL, {
    length: 3,
    shape: {
      len: { neck: 2.2, '@tail': 1.6 },
      thick: { '@head': [0.55, 0.6, 0.95], neck: [0.5, 0.52, 1] },
    },
    extras: (d, u) => [snoutRidge(d, u, 0.7)],
    colors: [
      pc('#7a6a3a', '#ece2bc', '#3e341c', 1, 0.15, '#c06a2a'),
      pc('#d0aa6a', '#f8eac8', '#806034', 1, 0.14, '#d07a30'),
      pc('#5e5c56', '#d4d0c4', '#302e2a', 1, 0.14, '#c86a2a'),
    ],
  }),
  eoraptor: hunter('eoraptor', SMALL, {
    length: 1.1,
    shape: { len: { '@front': 1.8 } },
    colors: [
      pc('#7a5a3a', '#ece0c4', '#3e2c1c', 2, 0.05, '#a05a30'),
      pc('#d0a46e', '#f8e8cc', '#826038', 2, 0.05, '#b8703a'),
      pc('#5c5856', '#d2cec6', '#2e2c2a', 2, 0.05, '#a05a3a'),
    ],
  }),
  herrerasaurus: hunter('herrerasaurus', SMALL, {
    length: 4.5,
    shape: {
      len: { '@front': 1.9 },
      thick: { '@head': [0.75, 0.8, 1.05], spine: [0.68, 0.7, 1], pelvis: [0.7, 0.72, 1] },
    },
    extras: (d, u) => [snoutRidge(d, u, 0.8)],
    colors: [
      pc('#5a4e32', '#e0d6b0', '#2c2618', 3, 0.3, '#9a5a2a'),
      pc('#b89058', '#f2e0b8', '#6a5030', 3, 0.28, '#b06a30'),
      pc('#4e4e4e', '#cac6bc', '#282828', 3, 0.28, '#a05a30'),
    ],
  }),
  oviraptor: hunter('oviraptor', SMALL, {
    length: 1.8,
    toothless: true,
    shape: { thick: { '@head': [0.75, 0.95, 0.55] } },
    extras: (d, u) => [
      // A tall rounded crest (a helmet) over a short parrot beak.
      fin(d, 'head', [0, 0.9 * u, 2.2 * u], [0, 1 * u, -0.4 * u], [0, 4 * u, 1.3 * u], 0.35 * u),
      crest(d, 'head', [
        [0, 0.3 * u, 2.6 * u, 0.5 * u],
        [0, -0.3 * u, 3.1 * u, 0.3 * u],
      ]),
      ...featherCoat(d, u, 1.2, false),
    ],
    colors: [
      pc('#5a6a7a', '#e6e6e0', '#2a3440', 1, 0.1, '#e07a3a', '#e0b030'),
      pc('#c09a6a', '#f4e6cc', '#7a5a34', 1, 0.1, '#e0603a'),
      pc('#5a5a62', '#d4d2cc', '#2a2a30', 1, 0.1, '#e0503a'),
    ],
  }),
  gallimimus: hunter('gallimimus', SMALL, {
    length: 6,
    toothless: true,
    shape: {
      len: { neck: 2.6, '@hind': 1.35, '@front': 1.6 },
      thick: { '@head': [0.48, 0.52, 0.85], neck: [0.45, 0.48, 1] },
      pitch: { neck: 0.75, head: -0.7 },
    },
    extras: (d, u) => [
      crest(d, 'head', [
        [0, -0.1 * u, 2.6 * u, 0.35 * u],
        [0, -0.4 * u, 3.6 * u, 0.15 * u],
      ]),
      ...featherCoat(d, u, 1, false),
    ],
    colors: [
      pc('#8a7a5a', '#f0eadc', '#4a3e2a', 0, 0.3, '#b09a6a'),
      pc('#d2b07a', '#faefd8', '#8a6a3a', 0, 0.3, '#d8b880'),
      pc('#7a7672', '#e4e2dc', '#3a3836', 0, 0.3, '#a8a4a0'),
    ],
  }),
  therizino: hunter('therizino', SMALL, {
    length: 9,
    toothless: true,
    shape: {
      len: { neck: 2.3, '@front': 2.8, '@tail': 0.8, '@hind': 1.05 },
      thick: {
        '@head': [0.42, 0.46, 0.6],
        neck: [0.55, 0.58, 1],
        pelvis: [1, 1.05, 1],
        spine: [1.05, 1.1, 1],
        chest: [0.9, 0.95, 1],
        '@hind': [0.95, 1, 0.9],
      },
      pitch: { neck: 0.7, head: -0.6, spine: 0.25 },
    },
    extras: (d, u) => [
      // The famous long claws: three on each hand.
      {
        shapes: [],
        claws: (['L', 'R'] as const).flatMap((s) => {
          const h = joint(d, `hand${s}`);
          const sx = s === 'L' ? 1 : -1;
          return [-1, 0, 1].map((k) => ({
            bone: `hand${s}`,
            from: [h[0] + sx * k * 0.25 * u, h[1], h[2] + 0.2 * u] as V3,
            to: [h[0] + sx * k * 0.45 * u, h[1] - 3.6 * u, h[2] + 1.2 * u] as V3,
            r: 0.22 * u,
          }));
        }),
      },
      ...featherCoat(d, u, 1.4),
    ],
    colors: [
      pc('#6a5a3a', '#e8dcbc', '#3a301e', 1, 0.6, '#a07a4a'),
      pc('#c4a06a', '#f6e6c6', '#7a5c32', 1, 0.55, '#c49a5a'),
      pc('#5c5a58', '#d6d2c8', '#2e2c2a', 1, 0.55, '#a09080'),
    ],
  }),
};
