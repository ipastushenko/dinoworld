import { crownLook } from '@/components/jungle/plantMaterial';
import { crownGeometry, fernGeometry, trunkGeometry } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

import { flowerTuft, tinted } from './common';

const OAK_LEAVES = [0.62, 0.86, 0.42] as const;
const OAK_BARK = [1.05, 0.98, 0.9] as const;

/** Oaks (a thick short trunk, a wide low dome of a crown), ferns, and grass with flowers. */
const OAK_GOLD = [0.8, 0.84, 0.4] as const;

/** The oak the long-necks eat from. */
export const oakFeed = () => tinted(crownGeometry(9, 2, 1), OAK_LEAVES);

/** One oak: a thick short trunk and a wide low dome of a crown (its own key and leaf colour). */
function oak(name: string, leaves: readonly [number, number, number]): KindDraw {
  const crown = (blobs: number, detail: number) => tinted(crownGeometry(blobs, detail, 1), leaves);
  const trunk = (sides: number) => tinted(trunkGeometry(sides, 0), OAK_BARK);
  return {
    name,
    role: 'tall',
    parts: [
      {
        look: { key: `forest-${name}-trunk`, wind: 0, windHeight: 1 },
        scale: [1.5, 9.5, 1.5],
        steps: [
          { geometry: trunk(8), far: 130, look: { fadeOut: 15 } },
          { geometry: trunk(5), near: 115, far: 440, look: { fadeIn: 15 } },
        ],
      },
      {
        look: { ...crownLook(`forest-${name}-crown`), crown: false, canopy: false },
        scale: [12, 7, 12],
        lift: 9.5,
        steps: [
          { geometry: crown(9, 2), far: 120, look: { fadeOut: 15 } },
          { geometry: crown(6, 1), near: 105, far: 300, look: { fadeIn: 15, fadeOut: 20 } },
          { geometry: crown(4, 0), near: 280, far: 900, look: { fadeIn: 20 } },
        ],
      },
    ],
  };
}

/** Oaks (green and golden), ferns under them, and grass with flowers in the open. */
export function forestKinds(): KindDraw[] {
  return [
    oak('oak', OAK_LEAVES),
    oak('oak-gold', OAK_GOLD),
    {
      name: 'fern',
      role: 'under',
      parts: [
        {
          look: {
            key: 'forest-fern',
            wind: 0.08,
            windHeight: 1,
            flutter: 0.02,
            shrink: true,
            doubleSide: true,
          },
          steps: [{ geometry: fernGeometry(3), far: 80 }],
        },
      ],
    },
    {
      name: 'flowers',
      role: 'cover',
      parts: [
        {
          look: {
            key: 'forest-flowers',
            wind: 0.06,
            windHeight: 0.5,
            shrink: true,
            thin: true,
            doubleSide: true,
          },
          steps: [
            {
              geometry: flowerTuft(5, [
                [0.95, 0.92, 0.95],
                [0.98, 0.82, 0.3],
                [0.7, 0.55, 0.9],
              ]),
              far: 60,
            },
          ],
        },
      ],
    },
  ];
}
