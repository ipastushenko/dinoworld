/**
 * The long-necks: a high bright atrium of pale marble. Tall windows run round under the
 * ceiling and let beams of daylight down; below them the wall is painted with plains and far
 * forests; palms and ferns grow in tubs between the giants.
 */
import { Vector3 } from 'three';

import { dice } from '../../museumDecay';
import { STONE_WARM } from '../../museumShapes';

import { alongWalls, fern, palm, type RoomKit } from './kit';
import { propsOf } from './props';

export function longnecks(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('longnecks');
  const winTop = H - 1.6;
  const winBottom = H - 6.2;
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: Math.min(winBottom - 1.2, H * 0.45) });
  const fl = room.floor;
  const cx = fl.x;
  const cz = fl.z;
  // The windows, evenly round (none over the way in).
  for (const w of alongWalls(k.walls, 7, 0.02)) {
    const a = Math.atan2(w.x - cx, w.z - cz);
    const mid = (winTop + winBottom) / 2;
    const h = winTop - winBottom;
    k.sky.push({
      size: [2.2, h, 0.05],
      position: [w.x, mid, w.z],
      rotation: [0, a, 0],
      color: '#ffffff',
    });
    k.stone.push(
      {
        size: [2.8, 0.4, 0.4],
        position: [w.x, winBottom - 0.2, w.z],
        rotation: [0, a, 0],
        color: STONE_WARM,
      },
      {
        size: [2.8, 0.5, 0.4],
        position: [w.x, winTop + 0.25, w.z],
        rotation: [0, a, 0],
        color: STONE_WARM,
      },
    );
    k.bronze.push(
      { size: [0.08, h, 0.12], position: [w.x, mid, w.z], rotation: [0, a, 0], color: '#a7753e' },
      { size: [2.2, 0.08, 0.12], position: [w.x, mid, w.z], rotation: [0, a, 0], color: '#a7753e' },
    );
    // Its beam falls in and down towards the middle.
    if (rnd() < 0.6) {
      const into = 0.55 + rnd() * 0.2;
      k.beams.push({
        from: new Vector3(w.x + w.nx * 0.3, mid, w.z + w.nz * 0.3),
        to: new Vector3(w.x + (cx - w.x) * into, 0, w.z + (cz - w.z) * into),
        r0: 0.9,
        r1: 1.5,
        k: 1.8,
      });
    }
  }
  for (const p of propsOf(room)) {
    if (p.kind === 'palm') {
      k.decor.push(
        { size: [1.4, 0.8, 1.4], position: [p.x, 0.4, p.z], color: '#b9875a' },
        { size: [1.2, 0.06, 1.2], position: [p.x, 0.82, p.z], color: '#3b2b1d' },
      );
      palm(k.decor, p.x, p.z, 4.5 + (p.seed % 3), p.seed);
    } else fern(k.decor, p.x, p.z, p.seed);
  }
}
