/**
 * Where the figure of a finished skeleton stands: beside its pedestal, on the side with more
 * room, as big as the skeleton if it fits (smaller, down to half, if it does not), always
 * leaving a way past it. The figures are placed one after another through the whole hall
 * (each one counting those before it), the same every time whatever is finished, so a
 * figure never moves when another one comes. Kept free of three.js.
 */
import { bodySize, inArea, type Room } from '@/game/museumLayout';
import type { Species } from '@/game/types';

import type { Solids } from '../museumWalk';

export interface FigureSpot {
  species: Species;
  x: number;
  z: number;
  /** The way the pedestal runs (as its frame's a). */
  angle: number;
  /** Of the skeleton's size. */
  scale: number;
  /** The solid box it stands in (half sizes along the pedestal and across). */
  hx: number;
  hz: number;
  /** The lamp on its pedestal's top, at the end towards the figure's head. */
  lamp: { x: number; z: number };
}

/** From the pedestal's solid border to the figure. */
const GAP = 0.5;
/** A way past the figure, at least. */
const PASS = 1.3;
const SCALES = [1, 0.8, 0.65, 0.5];

function inBox(
  x: number,
  z: number,
  b: { x: number; z: number; hx: number; hz: number; a: number },
  pad: number,
) {
  const dx = x - b.x;
  const dz = z - b.z;
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) < b.hx + pad && Math.abs(lz) < b.hz + pad;
}

const blocked = (room: Room, s: Solids, x: number, z: number) =>
  !inArea(room.floor, { x, z }, -0.2) ||
  s.boxes.some((b) => inBox(x, z, b, 0)) ||
  s.discs.some((d) => Math.hypot(x - d.x, z - d.z) < d.r);

/** The figures' spots of a hall, given what already stands in it. */
export function figureSpots(room: Room, base: Solids | undefined): Map<Species, FigureSpot> {
  const out = new Map<Species, FigureSpot>();
  const s: Solids = { boxes: [...(base?.boxes ?? [])], discs: [...(base?.discs ?? [])] };
  for (const p of room.pedestals) {
    const size = bodySize(p.species);
    const c = Math.cos(p.angle);
    const sn = Math.sin(p.angle);
    const at = (lx: number, lz: number): [number, number] => [
      p.x + lx * c + lz * sn,
      p.z - lx * sn + lz * c,
    ];
    let found: FigureSpot | null = null;
    for (const k of SCALES) {
      const hx = (size.len * k) / 2;
      const hz = Math.max(0.4, (size.wide * k) / 2);
      for (const side of [1, -1]) {
        const mid = side * (p.wide / 2 + 0.2 + GAP + hz);
        // The figure's box and the way past it must all be free.
        let ok = true;
        for (let lx = -hx; lx <= hx + 1e-6 && ok; lx += 0.4)
          for (let d = -hz; d <= hz + PASS + 1e-6 && ok; d += 0.35) {
            const [x, z] = at(lx, mid + side * d);
            if (blocked(room, s, x, z)) ok = false;
          }
        if (!ok) continue;
        const [x, z] = at(0, mid);
        const [lampX, lampZ] = at(p.len / 2 - 0.45, 0);
        found = {
          species: p.species,
          x,
          z,
          angle: p.angle,
          scale: k,
          hx,
          hz,
          lamp: { x: lampX, z: lampZ },
        };
        break;
      }
      if (found) break;
    }
    if (!found) continue;
    out.set(p.species, found);
    s.boxes.push({ x: found.x, z: found.z, hx: found.hx, hz: found.hz, a: found.angle });
  }
  return out;
}

/** The figures as solids (only those standing). */
export function figureSolids(spots: Iterable<FigureSpot>): Solids {
  const boxes = [...spots].map((f) => ({ x: f.x, z: f.z, hx: f.hx, hz: f.hz, a: f.angle }));
  return { boxes, discs: [] };
}
