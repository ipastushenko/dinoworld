/**
 * The horned and armoured ones: a canyon. Its side walls are layers of sandstone, each
 * sticking out its own way; at the far end the canyon opens on painted mesas in a hot
 * evening; boulders and dry bushes lie along the walls.
 */
import { dice } from '../../museumDecay';

import { bush, rock, type RoomKit } from './kit';
import { propsOf } from './props';

const LAYERS = ['#b8653c', '#d39a62', '#e3bd84', '#a9542f', '#c98450', '#8f4528'];

export function horned(k: RoomKit) {
  const { room } = k;
  const H = k.height;
  const rnd = dice('horned');
  // The far wall (the third stretch, see wallsOf) is the opening on the mesas.
  const far = k.walls[2];
  if (far) k.diorama.push({ stretches: [far], y0: 0.5, y1: H - 1.1 });
  // Layers of rock on the other walls: bands, each sticking out its own way every few metres.
  k.walls.forEach((w, wi) => {
    if (wi === 2) return;
    const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0);
    const dx = (w.x1 - w.x0) / len;
    const dz = (w.z1 - w.z0) / len;
    const a = Math.atan2(dx, dz) - Math.PI / 2;
    let y = 0;
    let band = 0;
    while (y < H - 0.6) {
      const h = 0.6 + rnd() * 1.1;
      const color = LAYERS[(band + wi) % LAYERS.length] ?? '#b8653c';
      const bits = Math.max(1, Math.round(len / 2.6));
      for (let i = 0; i < bits; i++) {
        const piece = len / bits;
        const s = piece * (i + 0.5);
        const out = 0.08 + rnd() * 0.3;
        k.stone.push({
          size: [piece + 0.02, Math.min(h, H - y), out * 2],
          position: [w.x0 + dx * s, y + Math.min(h, H - y) / 2, w.z0 + dz * s],
          rotation: [0, a, 0],
          color,
          block: (band * 5 + i) % 8,
        });
      }
      y += h;
      band++;
    }
  });
  for (const p of propsOf(room)) {
    if (p.kind === 'boulder') {
      const r = p.r;
      rock(
        k.decor,
        p.x,
        0,
        p.z,
        [r, r * 0.8, r * 1.1],
        p.seed,
        LAYERS[p.seed % LAYERS.length] ?? '#b8653c',
      );
      rock(
        k.decor,
        p.x + r * 0.7,
        0,
        p.z + r * 0.4,
        [r * 0.5, r * 0.4, r * 0.5],
        p.seed + 1,
        '#a9542f',
      );
    } else bush(k.decor, p.x, p.z, 0.45, p.seed, '#7f7a40');
  }
}
