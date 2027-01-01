/**
 * The duck-bills: a swamp forest. Still water runs along the walls with reeds and lily pads
 * in it, old trees stand in it with moss hanging from their crowns, and round the walls a
 * misty swamp goes on, painted.
 */
import { Vector3 } from 'three';

import { dice, hangingVine } from '../../museumDecay';
import { cylinder } from '../../museumShapes';

import { reeds, rock, type RoomKit } from './kit';
import { propsOf } from './props';

export function duckbills(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('duckbills');
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: H - 1.1 });
  // Water along the walls: dark, with a shine of glass over it and lily pads.
  for (const w of k.walls) {
    const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0);
    const dx = (w.x1 - w.x0) / len;
    const dz = (w.z1 - w.z0) / len;
    const a = Math.atan2(dx, dz) - Math.PI / 2;
    const mx = (w.x0 + w.x1) / 2 - dz * 1.1;
    const mz = (w.z0 + w.z1) / 2 + dx * 1.1;
    k.decor.push({
      size: [len, 0.02, 2.2],
      position: [mx, 0.012, mz],
      rotation: [0, a, 0],
      color: '#27423a',
    });
    k.glass.push({
      size: [len, 0.01, 2.2],
      position: [mx, 0.03, mz],
      rotation: [0, a, 0],
      color: '#ffffff',
    });
    for (let s = 1; s < len; s += 1.3 + rnd() * 1.5) {
      const lx = w.x0 + dx * s - dz * (0.4 + rnd() * 1.4);
      const lz = w.z0 + dz * s + dx * (0.4 + rnd() * 1.4);
      k.decor.push({
        geometry: cylinder(0.28, 0.28, 0.02, 10),
        position: [lx, 0.04, lz],
        color: '#4f7f3a',
      });
    }
  }
  for (const p of propsOf(room)) {
    if (p.kind === 'tree') {
      const h = H - 1.5;
      k.wood.push({
        geometry: cylinder(0.38, 0.6, h, 10),
        position: [p.x, h / 2, p.z],
        color: '#4a3a28',
      });
      // Roots spreading into the water.
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + p.seed;
        rock(
          k.wood,
          p.x + Math.sin(a) * 0.6,
          0,
          p.z + Math.cos(a) * 0.6,
          [0.35, 0.45, 0.2],
          p.seed + i,
          '#3f3020',
        );
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + p.seed * 0.3;
        const r = 1.3 + (i % 2) * 0.4;
        rock(
          k.decor,
          p.x + Math.sin(a) * 1.1,
          h - 0.6 + (i % 2) * 0.5,
          p.z + Math.cos(a) * 1.1,
          [r, r * 0.6, r],
          p.seed + i,
          i % 2 ? '#3d5a32' : '#2f4a28',
        );
      }
      // Moss hanging from the crown.
      for (let i = 0; i < 5; i++) {
        const a = rnd() * Math.PI * 2;
        const into = new Vector3(Math.sin(a), 0, Math.cos(a));
        hangingVine(
          k.growth,
          new Vector3(p.x + into.x * 1.6, h - 0.9, p.z + into.z * 1.6),
          into,
          1.5 + rnd() * 2,
          rnd,
        );
      }
    } else reeds(k.decor, p.x, p.z, p.seed);
  }
}
