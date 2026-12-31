import { crest, feathers, fin, joint, mane, type Extra } from '../addons';
import { ptero, trex, type CreatureDesc } from '../species';
import type { Warp } from '../warp';

import { eyeOf } from './eye';
import { make, paints, type Paint } from './make';

/**
 * The fliers, grown from the jungle's pterodactyl (its wings are arms spread sideways, a long
 * fourth finger and skin between): giant quetzalcoatlus on its long neck, crested pteranodon,
 * tapejara and tupandactylus with sails on their heads, dsungaripterus with a curved beak,
 * nyctosaurus with antlers, anhanguera with keels on its beak, long-tailed rhamphorhynchus —
 * and microraptor, a little feathered dinosaur with four wings.
 */

type Paints = readonly [Paint, Paint, Paint];

interface Flier {
  length: number;
  shape?: Warp;
  extras?: (d: CreatureDesc, u: number) => Extra[];
  colors: Paints;
  toothless?: boolean;
}

const merge = (a: Warp, b: Warp = {}): Warp => ({
  len: { ...a.len, ...b.len },
  thick: { ...a.thick, ...b.thick },
  pitch: { ...a.pitch, ...b.pitch },
});

/** Wider wings: the arm and the wing finger longer sideways. */
const wings = (k: number): Warp => ({ len: { '@front': [k, 1, 1], 'finger*': [k, 1, 1] } });

function flier(id: string, e: Flier): () => CreatureDesc {
  return () => {
    const d = make({
      id,
      base: ptero(),
      length: e.length,
      shape: e.shape ?? {},
      extras: (s) => e.extras?.(s, eyeOf(s) * 1.8) ?? [],
      colors: paints(...e.colors),
      headAccent: true,
    });
    return e.toothless ? { ...d, teeth: [] } : d;
  };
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

/** A head crest: a sheet from the back of the head (a, b along the skull, the tip out). */
const headSail = (
  d: CreatureDesc,
  u: number,
  a: [number, number, number],
  b: [number, number, number],
  tip: [number, number, number],
) =>
  fin(
    d,
    'head',
    [a[0] * u, a[1] * u, a[2] * u],
    [b[0] * u, b[1] * u, b[2] * u],
    [tip[0] * u, tip[1] * u, tip[2] * u],
    0.12 * u,
  );

export const FLIERS: Record<string, () => CreatureDesc> = {
  quetzal: flier('quetzal', {
    length: 5.5,
    toothless: true,
    shape: merge(wings(1.6), {
      len: { neck: 3, '@hind': 1.5 },
      thick: { '@head': [0.85, 0.9, 1.9], neck: [0.7, 0.7, 1] },
      pitch: { neck: 0.6, head: -0.7 },
    }),
    extras: (d, u) => [headSail(d, u, [0, 1, 0.4], [0, 1, -1.6], [0, 3.2, -1.2])],
    colors: [
      pc('#8a8a7a', '#f0eee6', '#5a5a4e', 0, 0.3, '#d04a2a'),
      pc('#c8b08a', '#faf2e4', '#8a7450', 0, 0.3, '#e06a2a'),
      pc('#7a7c80', '#e8e8e6', '#4a4c50', 0, 0.3, '#d0402a'),
    ],
  }),
  pteranodon: flier('pteranodon', {
    length: 2.6,
    toothless: true,
    shape: merge(wings(1.45), { thick: { '@head': [0.8, 0.85, 1.7] }, len: { '@tail': 0.4 } }),
    extras: (d, u) => [headSail(d, u, [0, 0.8, 0.2], [0, 0.8, -0.8], [0, 1.6, -5.2])],
    colors: [
      pc('#7a6e62', '#efe8dc', '#4a4038', 0, 0.2, '#e0602a'),
      pc('#c4a47a', '#f8eedc', '#806444', 0, 0.2, '#e8742a'),
      pc('#6c6e74', '#e4e4e2', '#3e4044', 0, 0.2, '#d8502a'),
    ],
  }),
  tapejara: flier('tapejara', {
    length: 1.4,
    toothless: true,
    shape: merge(wings(1.1), { thick: { '@head': [1, 1.15, 0.8] } }),
    extras: (d, u) => [
      // A tall sail over the snout, swept back.
      headSail(d, u, [0, 0.8, 2.6], [0, 1, -0.6], [0, 5.4, -1.4]),
      headSail(d, u, [0, 0.6, -0.4], [0, 0.4, -1.4], [0, 0.9, -3.4]),
    ],
    colors: [
      pc('#5a6a4a', '#eae6cc', '#36422c', 1, 0.08, '#e83a5a'),
      pc('#c09a64', '#f8eacc', '#7c5e38', 1, 0.08, '#f04a5a'),
      pc('#5e6066', '#e0e0dc', '#36383e', 1, 0.08, '#e83a6a'),
    ],
  }),
  tupandactylus: flier('tupandactylus', {
    length: 1.6,
    toothless: true,
    shape: merge(wings(1.15), { thick: { '@head': [0.95, 1.1, 0.9] } }),
    extras: (d, u) => [headSail(d, u, [0, 0.8, 2], [0, 1, -1.4], [0, 7.4, -2.4])],
    colors: [
      pc('#4a5a6a', '#e6e8e8', '#2a3440', 0, 0.1, '#f0a02a'),
      pc('#b8946a', '#f6ead6', '#76583a', 0, 0.1, '#f0b02a'),
      pc('#5a5c62', '#dededa', '#34363a', 0, 0.1, '#f0a83a'),
    ],
  }),
  dsungaripterus: flier('dsungaripterus', {
    length: 1.7,
    shape: merge(wings(1.25), { thick: { '@head': [0.8, 0.85, 1.5] }, pitch: { head: -0.2 } }),
    extras: (d, u) => [
      headSail(d, u, [0, 1, 3], [0, 1, -0.4], [0, 2.2, 0.6]),
      // The beak's tip curls up.
      crest(d, 'head', [
        [0, 0.2 * u, 5 * u, 0.3 * u],
        [0, 0.7 * u, 6 * u, 0.18 * u],
      ]),
    ],
    colors: [
      pc('#6a5a4a', '#eadccc', '#3e342a', 1, 0.1, '#d8502a'),
      pc('#c49c6e', '#f8e8d0', '#7c5c3c', 1, 0.1, '#e0602a'),
      pc('#606064', '#dcdcd8', '#38383c', 1, 0.1, '#d84a2a'),
    ],
  }),
  nyctosaurus: flier('nyctosaurus', {
    length: 1.1,
    toothless: true,
    shape: merge(wings(1.35), { thick: { '@head': [0.85, 0.9, 1.3] } }),
    extras: (d, u) => [
      // Antlers: a long rod up and back, and a branch forward.
      crest(d, 'head', [
        [0, 0.8 * u, -0.2 * u, 0.22 * u],
        [0, 3.6 * u, -1.6 * u, 0.16 * u],
        [0, 6.4 * u, -3 * u, 0.12 * u],
      ]),
      crest(d, 'head', [
        [0, 3.4 * u, -1.5 * u, 0.15 * u],
        [0, 5.6 * u, 0.6 * u, 0.1 * u],
      ]),
    ],
    colors: [
      pc('#8a8070', '#f2eee4', '#5a5248', 0, 0.1, '#e0b03a'),
      pc('#cab08a', '#faf2e2', '#8a7250', 0, 0.1, '#e8c03a'),
      pc('#7c7e82', '#eaeae8', '#4c4e52', 0, 0.1, '#e0b83a'),
    ],
  }),
  anhanguera: flier('anhanguera', {
    length: 2,
    shape: merge(wings(1.4), { thick: { '@head': [0.75, 0.8, 1.6] } }),
    extras: (d, u) => [
      // Round keels on the top and bottom of the beak's tip.
      headSail(d, u, [0, 0.7, 5.2], [0, 0.7, 3.6], [0, 1.8, 4.6]),
      headSail(d, u, [0, -0.6, 5], [0, -0.6, 3.6], [0, -1.5, 4.4]),
    ],
    colors: [
      pc('#4a6a7a', '#e8eef0', '#2a404c', 1, 0.12, '#e0602a'),
      pc('#b8a07a', '#f6eedc', '#786040', 1, 0.12, '#e8702a'),
      pc('#5a6268', '#e0e2e2', '#343a40', 1, 0.12, '#e0582a'),
    ],
  }),
  rhampho: flier('rhampho', {
    length: 1.3,
    shape: merge(wings(1.05), {
      len: { tail1: 6, tailTip: 6 },
      thick: { '@head': [0.85, 0.85, 1.25] },
    }),
    extras: (d) => {
      // The diamond vane at the end of the long tail.
      const t = joint(d, 'tailTip');
      const s = Math.abs(t[2] - joint(d, 'tail1')[2]) * 0.22;
      return [
        {
          shapes: [
            {
              kind: 'sheet',
              half: s * 0.06,
              blend: s * 0.06,
              region: 3,
              tri: [
                { at: [t[0], t[1] + s * 0.6, t[2] - s * 0.4], r: 0, bone: 'tailTip' },
                { at: [t[0], t[1], t[2] + s * 0.3], r: 0, bone: 'tailTip' },
                { at: [t[0], t[1] - s * 0.6, t[2] - s * 0.4], r: 0, bone: 'tailTip' },
              ],
            },
            {
              kind: 'sheet',
              half: s * 0.06,
              blend: s * 0.06,
              region: 3,
              tri: [
                { at: [t[0], t[1] + s * 0.6, t[2] - s * 0.4], r: 0, bone: 'tailTip' },
                { at: [t[0], t[1] - s * 0.6, t[2] - s * 0.4], r: 0, bone: 'tailTip' },
                { at: [t[0], t[1], t[2] - s * 1.2], r: 0, bone: 'tailTip' },
              ],
            },
          ],
          claws: [],
        },
      ];
    },
    colors: [
      pc('#6a5a3a', '#ece2c4', '#3e341e', 2, 0.06, '#d0602a'),
      pc('#c8a066', '#f8eacc', '#84643a', 2, 0.06, '#d8702a'),
      pc('#5e5c5a', '#dcd8d0', '#363432', 2, 0.06, '#d0582a'),
    ],
  }),
  // Not a pterosaur: a tiny feathered dinosaur gliding on four wings (arms and legs).
  microraptor: () => {
    const d = make({
      id: 'microraptor',
      base: trex(),
      detail: 1.12,
      length: 0.9,
      shape: {
        len: { neck: 1.7, '@front': 2.6, '@tail': 1.6, '@hind': 1.25, spine: 1.05 },
        thick: {
          '@head': [0.62, 0.66, 0.8],
          neck: [0.6, 0.62, 1],
          pelvis: [0.62, 0.66, 1],
          spine: [0.6, 0.62, 1],
          chest: [0.62, 0.64, 1],
          '@tail': [0.55, 0.55, 1],
          '@hind': [0.6, 0.64, 0.85],
          '@front': 0.9,
        },
        pitch: { neck: 0.35, head: -0.25 },
      },
      extras: (s) => {
        const u = eyeOf(s) * 1.8;
        const arm =
          Math.abs(joint(s, 'handL')[2] - joint(s, 'elbowL')[2]) +
          Math.abs(joint(s, 'handL')[0] - joint(s, 'elbowL')[0]);
        const tail = s.gait.tail[s.gait.tail.length - 1] ?? 'tail5';
        return [
          feathers(s, 'elbowL', [0, 0, 0], [0, 0, arm], 8, arm * 1.6, [0.5, -0.5, -0.7], true),
          feathers(s, 'kneeL', [0, 0, 0], [0, -0.5 * u, -0.3 * u], 6, 3 * u, [0.6, -0.3, -1], true),
          feathers(s, tail, [0, 0, 0.6 * u], [0, 0, -2 * u], 9, 3 * u, [0.7, 0.05, -1], true),
          mane(s, joint(s, 'tail2')[2], joint(s, 'neck')[2], 12, () => 1 * u),
        ];
      },
      colors: paints(
        pc('#2a2e3a', '#5a6070', '#1a1c24', 0, 0.05, '#3a6ac8', '#e0c040'),
        pc('#4a3e36', '#8a7a6a', '#2a221c', 0, 0.05, '#6a8ab8', '#e0c040'),
        pc('#2e2e32', '#6a6a70', '#18181c', 0, 0.05, '#4a7ad8', '#e0c040'),
      ),
    });
    return d;
  },
};
