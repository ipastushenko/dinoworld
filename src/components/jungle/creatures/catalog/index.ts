import { crest, frill, horn } from '../addons';
import { diplodocus, trex, type CreatureDesc } from '../species';

import { eyeOf } from './eye';
import { HUNTERS } from './hunters';
import { LONGNECKS } from './longnecks';
import { make, paints } from './make';

/**
 * Every species of the game in the new bodies (the jungle's level), made from a few body plans.
 * The names are the game's species ids (src/game/species.ts); the jungle's own three (trex,
 * diplodocus, ptero) are used as they are.
 */

const allosaurus = (): CreatureDesc =>
  make({
    id: 'allosaurus',
    base: trex(),
    length: 9.5,
    shape: {
      len: { neck: 1.35, '@front': 1.7, '@tail': 1.15, '@hind': 0.95 },
      thick: {
        '@head': [0.78, 0.82, 1.15],
        '@front': 1.35,
        pelvis: [0.82, 0.92, 1],
        spine: [0.8, 0.9, 1],
        chest: [0.8, 0.9, 1],
        neck: [0.8, 0.85, 1],
        '@tail': [0.85, 0.9, 1],
      },
      pitch: { neck: 0.1 },
    },
    extras: (d) => {
      const u = eyeOf(d);
      return [
        horn(d, 'browL', [-0.1 * u, 0.2 * u, 0.6 * u], [0.2, 1, 0.5], 0.9 * u, 0.35 * u, true),
        crest(d, 'head', [
          [0, 1.2 * u, 0.9 * u, 0.22 * u],
          [0, 1.05 * u, 2.6 * u, 0.2 * u],
          [0, 0.7 * u, 4 * u, 0.12 * u],
        ]),
      ];
    },
    colors: paints(
      ['#8a5a32', '#e2cfa4', '#4a2e18', 1, 0.8, '#b0402a', '#e0a030'],
      ['#c09058', '#f0dcb0', '#8a5a30', 1, 0.7, '#c05a30', '#d98c24'],
      ['#5a5650', '#c8c0b0', '#2a2622', 1, 0.7, '#c03a26', '#f0b030'],
    ),
  });

const triceratops = (): CreatureDesc =>
  make({
    id: 'triceratops',
    base: diplodocus(),
    length: 9,
    shape: {
      len: {
        '@neck': 0.2,
        head: 0.9,
        '@head': 2.2,
        '@tail': 0.4,
        '@front': 0.9,
        '@hind': 0.95,
        spine: 0.85,
        chest: 0.85,
      },
      thick: {
        '@head': [2.3, 2.6, 1.45],
        '@neck': 1.35,
        '@tail': 1.1,
        '@front': 1.05,
        '@hind': 1.05,
        pelvis: [0.92, 0.78, 1],
        spine: [0.95, 0.75, 1],
        chest: [0.92, 0.78, 1],
      },
      pitch: { neck1: -0.75, head: 0.55 },
    },
    extras: (d) => {
      const u = eyeOf(d);
      return [
        frill(d, 'head', [0, 1.1 * u, 0.6 * u], 4.2 * u, 4.4 * u, {
          tilt: 0.45,
          thick: 0.35 * u,
          rimSpikes: 9,
          spikeLen: 0.7 * u,
        }),
        horn(d, 'browL', [0, 0.1 * u, 0.2 * u], [0.2, 0.55, 1], 4 * u, 0.45 * u, true),
        horn(d, 'head', [0, 0.6 * u, 4.6 * u], [0, 1, 0.45], 1.4 * u, 0.45 * u),
        // A parrot beak at the snout's tip.
        crest(d, 'head', [
          [0, -0.4 * u, 5.4 * u, 0.55 * u],
          [0, -0.9 * u, 5.9 * u, 0.3 * u],
        ]),
      ];
    },
    colors: paints(
      ['#5f7a45', '#d8d4a6', '#3d5230', 3, 1.1, '#c8743a', '#9a6a28'],
      ['#b48452', '#efdcb4', '#7a5432', 1, 0.9, '#d05a34', '#8a5a20'],
      ['#6a6a70', '#cfc8ba', '#3c3c42', 3, 1, '#d08a3a', '#b08030'],
    ),
  });

export const CATALOG: Record<string, () => CreatureDesc> = {
  allosaurus,
  ...HUNTERS,
  ...LONGNECKS,
  triceratops,
};

/** The species by body plan (for the showcase's list and one test file each). */
export const GROUPS = {
  hunters: ['trex', 'allosaurus', ...Object.keys(HUNTERS)],
  longnecks: ['diplodocus', ...Object.keys(LONGNECKS)],
  plantEaters: ['triceratops'],
} as const satisfies Record<string, readonly string[]>;
