/**
 * The hunters: a dark hall of black rock. Round its wall volcanoes burn against a red sunset;
 * every skeleton stands on a rough rock, lit by a hard beam from the dark above; the T-rex
 * in the middle on the biggest one.
 */
import { Vector3 } from 'three';

import { dice } from '../../museumDecay';

import { rock, type RoomKit } from './kit';

const ROCK = '#3b2a26';
const ROCK_LIGHT = '#5a403a';

export function predators(k: RoomKit) {
  const { room } = k;
  const rnd = dice('predators');
  k.diorama.push({ stretches: k.walls, y0: 0.5, y1: k.height - 1.1 });
  room.pedestals.forEach((p, i) => {
    // Boulders heaped round the foot of each stand (inside its solid border).
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    const hx = p.len / 2;
    const hz = p.wide / 2;
    for (let j = 0; j < 7; j++) {
      const lx = (rnd() - 0.5) * 2 * hx;
      const lz = (j % 2 ? 1 : -1) * (hz + 0.05);
      const x = p.x + lx * c + lz * s;
      const z = p.z - lx * s + lz * c;
      const r = 0.25 + rnd() * 0.3;
      rock(k.decor, x, 0, z, [r, r * 1.5, r], i * 7 + j, j % 3 ? ROCK : ROCK_LIGHT);
    }
    // A hard beam from the dark ceiling onto the skeleton.
    const top = k.height - 0.6;
    k.beams.push({
      from: new Vector3(p.x, top, p.z),
      to: new Vector3(p.x, 0, p.z),
      r0: 0.2,
      r1: Math.max(hx, hz) * 0.8,
      k: 0.6,
    });
  });
  // Black rocks against the wall between the volcanoes.
  for (const w of k.walls)
    if (rnd() < 0.35) {
      const t = rnd();
      const x = w.x0 + (w.x1 - w.x0) * t;
      const z = w.z0 + (w.z1 - w.z0) * t;
      const r = 0.5 + rnd() * 0.6;
      rock(k.decor, x, 0, z, [r, r * 1.2, r * 0.7], Math.round(rnd() * 100), ROCK);
    }
}
