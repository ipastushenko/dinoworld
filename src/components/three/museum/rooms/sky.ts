/**
 * The sky: a high hall under a glass roof, clouds painted all round and sea cliffs far
 * below; ledges of rock stand out of the walls where the fliers would have nested.
 */

import { rock, type RoomKit } from './kit';
import { propsOf } from './props';

export function sky(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: H - 1.1 });
  const fl = room.floor;
  if (fl.kind === 'disc') {
    // The glass roof: sky under the ceiling, crossed by bronze bars.
    k.sky.push({
      size: [fl.r * 1.7, 0.05, fl.r * 1.7],
      position: [fl.x, H - 0.05, fl.z],
      rotation: [0, Math.PI / 4, 0],
      color: '#ffffff',
    });
    for (let i = -3; i <= 3; i++)
      for (const a of [0, Math.PI / 2])
        k.bronze.push({
          size: [fl.r * 1.75, 0.12, 0.12],
          position: [
            fl.x + Math.cos(a + Math.PI / 4) * i * fl.r * 0.24,
            H - 0.12,
            fl.z - Math.sin(a + Math.PI / 4) * i * fl.r * 0.24,
          ],
          rotation: [0, a + Math.PI / 4 + Math.PI / 2, 0],
          color: '#a7753e',
        });
  }
  for (const p of propsOf(room)) {
    // A cliff: a big boulder, a smaller one on it, grass on top (a nesting ledge).
    const r = p.r;
    rock(k.decor, p.x, 0, p.z, [r * 1.1, r * 1.3, r], p.seed, '#8a7a66');
    rock(
      k.decor,
      p.x + r * 0.2,
      r * 1.1,
      p.z - r * 0.1,
      [r * 0.7, r * 0.8, r * 0.7],
      p.seed + 1,
      '#a0907a',
    );
    rock(
      k.decor,
      p.x + r * 0.2,
      r * 1.75,
      p.z - r * 0.1,
      [r * 0.6, 0.15, r * 0.6],
      p.seed + 2,
      '#5f8a4a',
    );
  }
}
