/**
 * Where the figure of a finished skeleton stands: on the low podium beside its pedestal, which
 * the plan keeps for it from the start (museumLayout), in the animal's size. The podium is solid
 * whether the figure stands on it or not, so a figure never rises inside the hero and never
 * closes a way. Kept free of three.js.
 */
import { FIGURE_PAD, type Room } from '@/game/museumLayout';
import type { Species } from '@/game/types';

export interface FigureSpot {
  species: Species;
  x: number;
  z: number;
  /** The way the pedestal runs (as its frame's a). */
  angle: number;
  /** The animal's length (the figure is made as long). */
  len: number;
  /** Half its size along the pedestal and across. */
  hx: number;
  hz: number;
  /** The lamp on its pedestal's top, at the end towards the figure's head, on the walk's side. */
  lamp: { x: number; z: number };
}

/** The top of a figure's podium. */
export const PODIUM_TOP = 0.2;

/** The figures' spots of a hall. */
export function figureSpots(room: Room): Map<Species, FigureSpot> {
  const out = new Map<Species, FigureSpot>();
  for (const p of room.pedestals) {
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    const along = p.len / 2 - 0.45;
    // The lamp stands at the pedestal's edge on the walk's side: away from the figure (its
    // light a metre from a pale skin would burn it white).
    const fx = p.figure.x - p.x;
    const fz = p.figure.z - p.z;
    const fd = Math.hypot(fx, fz) || 1;
    const away = p.wide / 2 - 0.35;
    out.set(p.species, {
      species: p.species,
      x: p.figure.x,
      z: p.figure.z,
      angle: p.angle,
      len: p.figure.len,
      hx: p.figure.len / 2,
      hz: p.figure.wide / 2,
      lamp: {
        x: p.x + along * c - (fx / fd) * away,
        z: p.z - along * s - (fz / fd) * away,
      },
    });
  }
  return out;
}

/** A podium's solid box (the animal's size and the pad round it). */
export function podiumBox(f: { x: number; z: number; len: number; wide: number }, a: number) {
  return { x: f.x, z: f.z, hx: f.len / 2 + FIGURE_PAD, hz: f.wide / 2 + FIGURE_PAD, a };
}
