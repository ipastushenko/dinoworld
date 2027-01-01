/**
 * The dinosaurs' neighbours: a river bank in the late afternoon. Water runs along one wall
 * with reeds and lily pads, driftwood lies about, tussocks of grass grow on the mud.
 */
import { dice } from '../../museumDecay';
import { cylinder } from '../../museumShapes';

import { bush, reeds, type RoomKit } from './kit';
import { propsOf } from './props';

export function neighbours(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('neighbours');
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: H - 1.1 });
  // The river along the far wall and the side walls.
  for (const w of k.walls.slice(1, 4)) {
    const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0);
    const dx = (w.x1 - w.x0) / len;
    const dz = (w.z1 - w.z0) / len;
    const a = Math.atan2(dx, dz) - Math.PI / 2;
    const mx = (w.x0 + w.x1) / 2 - dz * 0.9;
    const mz = (w.z0 + w.z1) / 2 + dx * 0.9;
    k.decor.push({
      size: [len, 0.02, 1.8],
      position: [mx, 0.012, mz],
      rotation: [0, a, 0],
      color: '#3d5a4a',
    });
    k.glass.push({
      size: [len, 0.01, 1.8],
      position: [mx, 0.03, mz],
      rotation: [0, a, 0],
      color: '#ffffff',
    });
    for (let s = 1; s < len; s += 2 + rnd() * 2)
      k.decor.push({
        geometry: cylinder(0.3, 0.3, 0.02, 10),
        position: [
          w.x0 + dx * s - dz * (0.3 + rnd() * 1.2),
          0.04,
          w.z0 + dz * s + dx * (0.3 + rnd() * 1.2),
        ],
        color: '#4f7f3a',
      });
  }
  for (const p of propsOf(room)) {
    if (p.kind === 'log') {
      const a = p.seed * 0.7;
      k.wood.push({
        geometry: cylinder(0.28, 0.34, 2.6, 8),
        position: [p.x, 0.3, p.z],
        rotation: [Math.PI / 2, a, 0],
        yawFirst: true,
        color: '#6a5034',
      });
      k.wood.push({
        geometry: cylinder(0.08, 0.12, 0.9, 5),
        position: [p.x + Math.cos(a) * 0.5, 0.7, p.z - Math.sin(a) * 0.5],
        rotation: [0.6, a, 0],
        yawFirst: true,
        color: '#5a4028',
      });
    } else if (p.kind === 'reeds') reeds(k.decor, p.x, p.z, p.seed);
    else bush(k.decor, p.x, p.z, 0.4, p.seed, '#7f9a4a');
  }
}
