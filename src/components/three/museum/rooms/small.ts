/**
 * The small and feathered ones: the forest floor. A canopy of green hangs low from the
 * ceiling, sun falls through it in spots, ferns and bushes grow along the winding walk and
 * there are nests with eggs among them; round the walls the undergrowth goes on, painted.
 */
import { Vector3 } from 'three';

import { dice, hangingVine } from '../../museumDecay';

import { bush, fern, nest, rock, type RoomKit } from './kit';
import { propsOf } from './props';

export function small(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('small');
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: H - 1.1 });
  const fl = room.floor;
  if (fl.kind === 'box') {
    // The canopy: clumps of leaves under the ceiling and vines hanging from it.
    for (let x = fl.x - fl.hx + 1.5; x < fl.x + fl.hx; x += 3.2)
      for (let z = fl.z - fl.hz + 1.5; z < fl.z + fl.hz; z += 3.2) {
        const px = x + (rnd() - 0.5) * 1.6;
        const pz = z + (rnd() - 0.5) * 1.6;
        const r = 1.2 + rnd() * 0.8;
        rock(
          k.decor,
          px,
          H - 0.5 - rnd() * 0.6,
          pz,
          [r, r * 0.5, r],
          Math.round(rnd() * 90),
          rnd() < 0.5 ? '#2f5228' : '#3d6632',
        );
        if (rnd() < 0.45) {
          const a = rnd() * Math.PI * 2;
          hangingVine(
            k.growth,
            new Vector3(px, H - 0.8, pz),
            new Vector3(Math.sin(a), 0, Math.cos(a)),
            1.2 + rnd() * 1.8,
            rnd,
          );
        }
        // Sun falling through a gap.
        if (rnd() < 0.1)
          k.beams.push({
            from: new Vector3(px, H - 0.7, pz),
            to: new Vector3(px + (rnd() - 0.5), 0, pz + (rnd() - 0.5)),
            r0: 0.25,
            r1: 0.7,
            k: 0.8,
          });
      }
  }
  for (const p of propsOf(room)) {
    if (p.kind === 'bush') bush(k.decor, p.x, p.z, 0.75, p.seed);
    else if (p.kind === 'nest') nest(k.decor, p.x, p.z, p.seed);
    else fern(k.decor, p.x, p.z, p.seed);
  }
}
