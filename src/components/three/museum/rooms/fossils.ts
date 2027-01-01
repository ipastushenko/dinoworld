/**
 * Fossils and amber: a cabinet of curiosities. Dark wood panels the walls, above them the
 * earth is cut open in layers with shells and bones in them; tall glass cabinets and
 * bookcases stand round, a globe in a corner.
 */
import { SphereGeometry } from 'three';

import { dice } from '../../museumDecay';
import { cylinder, once, torus } from '../../museumShapes';

import type { RoomKit } from './kit';
import { propsOf } from './props';

const BOOKS = ['#7a2a22', '#2a4a6a', '#3a5a32', '#8a6a2a', '#5a3a5a', '#6a2a2a'];

export function fossils(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('fossils');
  const panel = 2.6;
  k.diorama.push({ stretches: k.walls, y0: panel + 0.3, y1: H - 1.1 });
  // Wood panelling below, with a rail along its top.
  for (const w of k.walls) {
    const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0);
    const a = Math.atan2(w.x1 - w.x0, w.z1 - w.z0) - Math.PI / 2;
    const dx = (w.x1 - w.x0) / len;
    const dz = (w.z1 - w.z0) / len;
    const mx = (w.x0 + w.x1) / 2 - dz * 0.03;
    const mz = (w.z0 + w.z1) / 2 + dx * 0.03;
    k.wood.push(
      {
        size: [len + 0.02, panel, 0.1],
        position: [mx, panel / 2, mz],
        rotation: [0, a, 0],
        color: '#4a2c18',
      },
      {
        size: [len + 0.02, 0.14, 0.22],
        position: [mx, panel + 0.07, mz],
        rotation: [0, a, 0],
        color: '#3a2212',
      },
    );
  }
  for (const p of propsOf(room)) {
    // Face the middle of the hall.
    const fl = room.floor;
    const a = Math.atan2(fl.x - p.x, fl.z - p.z);
    const f = { c: Math.cos(a), s: Math.sin(a) };
    const at = (lx: number, lz: number): [number, number] => [
      p.x + lx * f.c + lz * f.s,
      p.z - lx * f.s + lz * f.c,
    ];
    if (p.kind === 'cabinet') {
      k.wood.push({
        size: [1.6, 2.6, 0.8],
        position: [p.x, 1.3, p.z],
        rotation: [0, a, 0],
        color: '#5a3820',
      });
      k.wood.push({
        size: [1.75, 0.15, 0.9],
        position: [p.x, 2.67, p.z],
        rotation: [0, a, 0],
        color: '#3a2212',
      });
      const [gx, gz] = at(0, 0.41);
      k.glass.push({
        size: [1.4, 2.0, 0.03],
        position: [gx, 1.5, gz],
        rotation: [0, a, 0],
        color: '#ffffff',
      });
      // Shells and stones on its shelves.
      for (let sh = 0; sh < 3; sh++)
        for (let i = 0; i < 3; i++) {
          const [x, z] = at(-0.45 + i * 0.45, 0.1);
          k.decor.push(
            rnd() < 0.5
              ? {
                  geometry: torus(0.1, 0.05),
                  position: [x, 0.8 + sh * 0.6, z],
                  rotation: [0, a, 0],
                  color: '#d8c8a8',
                }
              : {
                  size: [0.18, 0.14, 0.18],
                  position: [x, 0.78 + sh * 0.6, z],
                  color: rnd() < 0.3 ? '#e8962a' : '#9a8a70',
                },
          );
        }
    } else if (p.kind === 'books') {
      k.wood.push({
        size: [1.8, 2.4, 0.5],
        position: [p.x, 1.2, p.z],
        rotation: [0, a, 0],
        color: '#4a2c18',
      });
      for (let sh = 0; sh < 4; sh++)
        for (let i = 0; i < 9; i++) {
          const [x, z] = at(-0.75 + i * 0.19, 0.2);
          const h = 0.34 + rnd() * 0.12;
          k.decor.push({
            size: [0.15, h, 0.3],
            position: [x, 0.3 + sh * 0.55 + h / 2, z],
            rotation: [0, a, 0],
            color: BOOKS[(i + sh * 3) % BOOKS.length] ?? '#7a2a22',
          });
        }
    } else {
      // A globe on its stand.
      k.wood.push({
        geometry: cylinder(0.08, 0.3, 0.9, 10),
        position: [p.x, 0.45, p.z],
        color: '#4a2c18',
      });
      k.bronze.push({
        geometry: torus(0.5, 0.03),
        position: [p.x, 1.4, p.z],
        rotation: [0, a, 0.4],
        color: '#a7753e',
      });
      k.decor.push({
        geometry: once('globe', () => new SphereGeometry(0.45, 16, 12)),
        position: [p.x, 1.4, p.z],
        color: '#5a8aa8',
      });
    }
  }
}
