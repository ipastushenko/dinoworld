import { club, knobs, spikes, crest, joint, type Extra } from '../addons';
import { diplodocus, type CreatureDesc } from '../species';
import type { Warp } from '../warp';

import { eyeOf } from './eye';
import { make, paints, type Paint } from './make';

/**
 * The long-necks, all grown from the jungle's diplodocus: brachiosaurus with long front legs and
 * its neck held high, heavy apatosaurus, short tall camarasaurus, armoured saltasaurus, the
 * enormous argentinosaurus, amargasaurus with two rows of spines down its neck, nigersaurus
 * grazing with its wide mouth, shunosaurus with a club on its tail, and mamenchisaurus with the
 * longest neck of all.
 */

interface Neck {
  length: number;
  shape?: Warp;
  extras?: (d: CreatureDesc, u: number) => Extra[];
  colors: readonly [Paint, Paint, Paint];
  detail?: number;
}

const merge = (a: Warp, b: Warp = {}): Warp => ({
  len: { ...a.len, ...b.len },
  thick: { ...a.thick, ...b.thick },
  pitch: { ...a.pitch, ...b.pitch },
});

/** The plan: the diplodocus as it is (its neck, legs and tail changed per species). */
const PLAN: Warp = {};

function neck(id: string, n: Neck): () => CreatureDesc {
  return () =>
    make({
      id,
      base: diplodocus(),
      length: n.length,
      shape: merge(PLAN, n.shape),
      extras: (s) => n.extras?.(s, eyeOf(s) * 1.6) ?? [],
      colors: paints(...n.colors),
      ...(n.detail ? { detail: n.detail } : {}),
    });
}

const pc = (
  back: string,
  belly: string,
  pattern: string,
  kind: number,
  size: number,
  accent: string,
  iris = '#8a6a30',
): Paint => [back, belly, pattern, kind, size, accent, iris];

export const LONGNECKS: Record<string, () => CreatureDesc> = {
  longneck: neck('longneck', {
    length: 20,
    shape: {
      len: { '@neck': 0.92, '@tail': 0.9 },
      thick: { pelvis: [1.04, 1.04, 1], spine: [1.05, 1.05, 1] },
    },
    colors: [
      pc('#6e8a5a', '#dcdcb4', '#4a6a3e', 1, 1.4, '#8aa06a'),
      pc('#b0784a', '#ecd4ac', '#7a4a2a', 2, 1.2, '#c48a5a'),
      pc('#6a6e76', '#cfd0cc', '#40444c', 3, 1.4, '#8a8e96'),
    ],
  }),
  brachiosaurus: neck('brachiosaurus', {
    length: 22,
    shape: {
      len: { '@front': 1.35, '@hind': 1.05, '@neck': 1.05, '@tail': 0.5 },
      thick: { '@tail': 1.1, chest: [1.05, 1.1, 1] },
      pitch: { neck1: 0.45, head: -0.4 },
    },
    // A bump of a crest over the nose.
    extras: (d, u) => [
      crest(d, 'head', [
        [0, 1.4 * u, 1.6 * u, 0.9 * u],
        [0, 1.6 * u, 2.6 * u, 0.7 * u],
      ]),
    ],
    colors: [
      pc('#7a8a62', '#e0dcb8', '#56664a', 2, 1.6, '#96a47a'),
      pc('#b88e5a', '#f0dcb4', '#7a5a34', 2, 1.5, '#cca070'),
      pc('#707880', '#d2d4d2', '#4a5058', 2, 1.5, '#8e969e'),
    ],
  }),
  apatosaurus: neck('apatosaurus', {
    length: 22,
    shape: {
      len: { '@neck': 0.9 },
      thick: {
        '@neck': 1.35,
        pelvis: [1.1, 1.08, 1],
        spine: [1.12, 1.08, 1],
        chest: [1.12, 1.08, 1],
        '@hind': 1.1,
        '@front': 1.1,
      },
      pitch: { neck1: -0.12 },
    },
    colors: [
      pc('#5e6a4a', '#d4d2ac', '#3e4a32', 3, 1.8, '#7a8662'),
      pc('#a46e44', '#e8ceaa', '#6a4228', 3, 1.6, '#b8845a'),
      pc('#5a5c64', '#c8c8c4', '#34363c', 3, 1.6, '#7a7c84'),
    ],
  }),
  camarasaurus: neck('camarasaurus', {
    length: 15,
    shape: {
      len: { '@neck': 0.62, '@tail': 0.55, '@front': 1.1, spine: 0.9 },
      thick: { '@head': [1.25, 1.35, 0.8], '@neck': 1.2, '@tail': 1.1 },
      pitch: { neck1: 0.35, head: -0.3 },
    },
    colors: [
      pc('#7a6a4a', '#e2d6b2', '#4e4230', 1, 1, '#a08a62'),
      pc('#c49864', '#f4e2c0', '#80603a', 1, 0.9, '#d4aa78'),
      pc('#686460', '#d0ccc4', '#403c38', 1, 0.9, '#88847e'),
    ],
  }),
  saltasaurus: neck('saltasaurus', {
    length: 12,
    shape: {
      len: { '@neck': 0.62, '@tail': 0.6, '@front': 0.95, '@hind': 0.92 },
      thick: { '@neck': 1.15 },
    },
    extras: (d, u) => [
      knobs(
        d,
        joint(d, 'tail3')[2],
        joint(d, 'chest')[2],
        9,
        [0.5 * u, -0.5 * u, 1.3 * u, -1.3 * u],
        0.45 * u,
      ),
    ],
    colors: [
      pc('#6a7a50', '#dcdab2', '#a08a4a', 2, 0.6, '#b49a5a'),
      pc('#b49060', '#f0dcb6', '#7a5634', 2, 0.55, '#c8a070'),
      pc('#5c6066', '#ccccc8', '#a08870', 2, 0.55, '#a89480'),
    ],
  }),
  argentinosaurus: neck('argentinosaurus', {
    length: 32,
    detail: 1.05,
    shape: {
      len: { '@neck': 0.85, '@tail': 0.75 },
      thick: {
        pelvis: [1.15, 1.12, 1],
        spine: [1.18, 1.15, 1],
        chest: [1.15, 1.12, 1],
        '@hind': 1.15,
        '@front': 1.15,
      },
      pitch: { neck1: 0.15 },
    },
    colors: [
      pc('#5a6a52', '#cccaa8', '#3a4836', 1, 2.6, '#6e7e62'),
      pc('#9a6a46', '#e2c8a4', '#62402a', 1, 2.4, '#ae7e58'),
      pc('#565a62', '#c4c4c0', '#36383e', 1, 2.4, '#6a6e76'),
    ],
  }),
  amargasaurus: neck('amargasaurus', {
    length: 10,
    shape: {
      len: { '@neck': 0.65, '@tail': 0.7 },
      thick: { '@neck': 1.05 },
      pitch: { neck1: -0.15 },
    },
    // Two rows of tall spines down the neck, with a sail of skin between them.
    extras: (d, u) => [
      spikes(d, joint(d, 'neck4')[2], joint(d, 'chest')[2], 9, (t) => (4.5 - 1.5 * t) * u, {
        dir: [0.25, 1, -0.35],
        side: 0.3 * u,
        r: 0.35 * u,
      }),
      spikes(d, joint(d, 'tail1')[2], joint(d, 'spine')[2], 4, () => 1.4 * u, {
        dir: [0, 1, -0.4],
        r: 0.35 * u,
      }),
    ],
    colors: [
      pc('#6e7e46', '#e0dcae', '#4a5a30', 1, 0.7, '#c86a3a'),
      pc('#c09456', '#f4e0b6', '#7e5a30', 1, 0.6, '#d07a40'),
      pc('#606468', '#cecec8', '#3a3e42', 1, 0.6, '#d06a3a'),
    ],
  }),
  nigersaurus: neck('nigersaurus', {
    length: 9,
    shape: {
      len: { '@neck': 0.55, '@tail': 0.65, '@front': 0.88 },
      thick: { '@head': [1.6, 0.95, 0.9] },
      pitch: { neck1: -0.85, head: 0.25 },
    },
    colors: [
      pc('#7a7a4a', '#e4e0b4', '#525230', 2, 0.6, '#9a9a62'),
      pc('#c8a066', '#f6e4c2', '#84643a', 2, 0.55, '#d8b07a'),
      pc('#6a6864', '#d4d2ca', '#42403c', 2, 0.55, '#8a8882'),
    ],
  }),
  shunosaurus: neck('shunosaurus', {
    length: 10,
    shape: { len: { '@neck': 0.55, '@tail': 0.62, '@front': 0.92 }, thick: { '@neck': 1.1 } },
    extras: (d, u) => {
      const tip = d.gait.tail[d.gait.tail.length - 1] ?? 'tail7';
      return [club(d, tip, 1.9 * u)];
    },
    colors: [
      pc('#5e7056', '#d8d8b2', '#3e4e38', 3, 0.8, '#8a6a3a'),
      pc('#ae845a', '#eed8b4', '#6e5034', 3, 0.7, '#a07a4a'),
      pc('#5e6066', '#cacac6', '#3a3c42', 3, 0.7, '#7a6a5a'),
    ],
  }),
  mamenchisaurus: neck('mamenchisaurus', {
    length: 22,
    shape: {
      len: { '@neck': 1.55, '@tail': 0.75 },
      thick: { '@neck': 0.88 },
      pitch: { neck1: -0.1 },
    },
    colors: [
      pc('#6a7a5e', '#dcdcba', '#466a3e', 1, 1.2, '#8a9a76'),
      pc('#ba8c5c', '#f0dcb8', '#7a5634', 1, 1.1, '#cc9e6e'),
      pc('#6a6e74', '#d0d0cc', '#444850', 1, 1.1, '#8a8e94'),
    ],
  }),
};
