/**
 * The expedition: an explorers' camp at dusk. Round the tent stand crates and barrels, a
 * table with maps, lanterns on poles; all round, dunes and far palms under the first stars.
 */
import { dice } from '../../museumDecay';
import { cylinder } from '../../museumShapes';

import type { RoomKit } from './kit';
import { propsOf } from './props';

export function expedition(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('expedition');
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: H - 1.1 });
  for (const p of propsOf(room)) {
    const a = rnd() * Math.PI;
    if (p.kind === 'crates') {
      k.wood.push(
        {
          size: [1.1, 0.9, 0.9],
          position: [p.x, 0.45, p.z],
          rotation: [0, a, 0],
          color: '#8a6a3e',
        },
        {
          size: [0.8, 0.7, 0.7],
          position: [p.x + 0.2, 1.25, p.z - 0.1],
          rotation: [0, a + 0.4, 0],
          color: '#9a7a4a',
        },
      );
      k.decor.push({
        geometry: cylinder(0.35, 0.35, 1.0, 12),
        position: [p.x + Math.cos(a) * 0.95, 0.5, p.z - Math.sin(a) * 0.95],
        color: '#5a4030',
      });
    } else if (p.kind === 'table') {
      k.wood.push({
        size: [1.8, 0.08, 1.0],
        position: [p.x, 0.9, p.z],
        rotation: [0, a, 0],
        color: '#6b4426',
      });
      for (const sx of [-0.8, 0.8])
        for (const sz of [-0.4, 0.4])
          k.wood.push({
            size: [0.07, 0.9, 0.07],
            position: [
              p.x + sx * Math.cos(a) + sz * Math.sin(a),
              0.45,
              p.z - sx * Math.sin(a) + sz * Math.cos(a),
            ],
            color: '#5a3820',
          });
      k.decor.push(
        {
          size: [1.0, 0.01, 0.7],
          position: [p.x, 0.95, p.z],
          rotation: [0, a + 0.2, 0],
          color: '#e6d6a8',
        },
        {
          size: [0.6, 0.01, 0.45],
          position: [p.x + 0.35, 0.96, p.z + 0.1],
          rotation: [0, a - 0.3, 0],
          color: '#d8c48e',
        },
      );
    } else {
      // A lantern on a pole.
      k.wood.push({ size: [0.08, 2.4, 0.08], position: [p.x, 1.2, p.z], color: '#4a2c18' });
      k.decor.push(
        { size: [0.3, 0.05, 0.3], position: [p.x, 2.45, p.z], color: '#2e2a26' },
        { size: [0.34, 0.06, 0.34], position: [p.x, 2.9, p.z], color: '#2e2a26' },
      );
      k.glass.push({ size: [0.26, 0.4, 0.26], position: [p.x, 2.67, p.z], color: '#ffffff' });
      k.torches.push({ x: p.x, y: 2.62, z: p.z, ox: 0, oz: 1 });
    }
  }
}
