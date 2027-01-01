/**
 * The sea: an aquarium. The walls are the deep painted all round, the light of the water
 * ripples over the floor and walls, a glass tunnel on bronze ribs runs along the walk and
 * weed grows up along the walls.
 */
import { TorusGeometry } from 'three';

import { dice } from '../../museumDecay';
import { once } from '../../museumShapes';

import type { RoomKit } from './kit';
import { propsOf } from './props';

export function sea(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('sea');
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: H - 1.1 });
  const fl = room.floor;
  if (fl.kind !== 'box') return;
  // The ripples: over the floor and up the walls.
  k.caustic.push({
    size: [fl.hx * 2, 0.01, fl.hz * 2],
    position: [fl.x, 0.02, fl.z],
    color: '#ffffff',
  });
  // The glass tunnel along the walk (over the hero, under the camera's way is open glass).
  const r = 2.4;
  const z0 = fl.z - fl.hz + 1.5;
  const z1 = fl.z + fl.hz - 1.5;
  const rib = once(`tunnelRib${r}`, () => new TorusGeometry(r, 0.09, 6, 24, Math.PI));
  for (let z = z0; z <= z1; z += 3)
    k.bronze.push({ geometry: rib, position: [0, 0, z], color: '#a7753e' });
  for (const s of [-1, 1])
    k.bronze.push({
      size: [0.12, 0.12, z1 - z0],
      position: [s * r, 0.06, (z0 + z1) / 2],
      color: '#a7753e',
    });
  for (let z = z0; z < z1; z += 3)
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI;
      k.glass.push({
        size: [(Math.PI * r) / 6 + 0.02, 0.03, 3],
        position: [Math.cos(a) * r, Math.sin(a) * r, z + 1.5],
        rotation: [0, 0, a - Math.PI / 2],
        color: '#ffffff',
      });
    }
  for (const p of propsOf(room)) {
    // Weed: long wavy ribbons.
    for (let i = 0; i < 4; i++) {
      const x = p.x + (rnd() - 0.5) * 0.8;
      const z = p.z + (rnd() - 0.5) * 0.8;
      const h = 2 + rnd() * 3;
      const bits = Math.round(h / 0.5);
      for (let j = 0; j < bits; j++)
        k.decor.push({
          size: [0.22, 0.55, 0.04],
          position: [x + Math.sin(j * 0.9 + i) * 0.15, j * 0.5 + 0.25, z],
          rotation: [0, i, Math.sin(j * 0.9 + i) * 0.3],
          color: j % 2 ? '#2f6b4a' : '#3f7f3a',
        });
    }
  }
}
