import { crest, horn } from '../addons';
import { trex, type CreatureDesc } from '../species';

import { eyeOf } from './eye';
import { FLIERS } from './fliers';
import { HUNTERS } from './hunters';
import { LONGNECKS } from './longnecks';
import { make, paints } from './make';
import { NEIGHBOURS } from './neighbours';
import { PLANT_EATERS } from './plantEaters';
import { SEA } from './sea';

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

export const CATALOG: Record<string, () => CreatureDesc> = {
  allosaurus,
  ...HUNTERS,
  ...LONGNECKS,
  ...PLANT_EATERS,
  ...FLIERS,
  ...SEA,
  ...NEIGHBOURS,
};

/** The species by body plan (for the showcase's list and one test file each). */
export const GROUPS = {
  hunters: ['trex', 'allosaurus', ...Object.keys(HUNTERS)],
  longnecks: ['diplodocus', ...Object.keys(LONGNECKS)],
  plantEaters: Object.keys(PLANT_EATERS),
  fliers: ['ptero', ...Object.keys(FLIERS)],
  sea: Object.keys(SEA),
  neighbours: Object.keys(NEIGHBOURS),
} as const satisfies Record<string, readonly string[]>;
