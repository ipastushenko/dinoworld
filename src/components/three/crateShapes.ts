import type { BufferGeometry } from 'three';
import { CylinderGeometry, TorusGeometry } from 'three';

import type { BoxSpot } from '@/game/world3d/chunk';

import { mergeParts, type Part } from './mergeParts';
import { hash } from './util';

/**
 * The crates left by old expeditions. Which one stands where depends on the place and the
 * crate's id (so the same crate always looks the same):
 * - a wooden crate with planks, iron corners and a stencilled mark (expedition houses);
 * - a rusty metal case (expedition houses, by bones);
 * - a stone casket (ancient ruins);
 * - a canvas bundle tied with rope (by bones, in the wild);
 * - an iron-bound chest with golden fittings (the golden crates).
 * A full one is shut and shimmers with little sparks around it (warm for gold); an empty one
 * stands open and dark inside, or its bundle lies untied and flat.
 */
export type CrateKind = 'crate' | 'case' | 'casket' | 'bundle' | 'chest';

/** Where a crate is: in a ruin, in an expedition house, or out in the open. */
export type CratePlace = 'ruin' | 'expedition' | 'wild';

export function seedOf(id: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return hash(h, salt);
}

/** Which crate and which of its two builds stands at this spot. */
export function crateLook(spot: BoxSpot, place: CratePlace): { kind: CrateKind; build: number } {
  const s = seedOf(spot.id, 2101);
  const build = seedOf(spot.id, 2131) < 0.5 ? 0 : 1;
  if (spot.gold) return { kind: 'chest', build };
  if (place === 'ruin') return { kind: s < 0.75 ? 'casket' : 'crate', build };
  if (place === 'expedition') return { kind: s < 0.6 ? 'crate' : 'case', build };
  return { kind: s < 0.55 ? 'bundle' : 'case', build };
}

const box = (
  size: [number, number, number],
  position: [number, number, number],
  color: string,
  rotation?: [number, number, number],
): Part => (rotation ? { size, position, color, rotation } : { size, position, color });

/** Turns a lid's parts open around the back top edge (hinge at z = -d/2, y = h). */
function hinge(parts: Part[], h: number, d: number, angle: number): Part[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return parts.map((p) => {
    const y = p.position[1] - h;
    const z = p.position[2] + d / 2;
    return {
      ...p,
      position: [p.position[0], h + y * c + z * s, -d / 2 + z * c - y * s],
      rotation: [(p.rotation?.[0] ?? 0) - angle, p.rotation?.[1] ?? 0, p.rotation?.[2] ?? 0],
    };
  });
}

/** The dark inside of an open crate, just under its rim. */
const hollow = (w: number, h: number, d: number, color = '#1d1610'): Part =>
  box([w - 0.08, 0.02, d - 0.08], [0, h - 0.05, 0], color);

function woodenCrate(full: boolean, build: number): Part[] {
  const [w, h, d] = build ? [0.95, 0.62, 0.66] : [0.8, 0.7, 0.7];
  const wood = build ? '#9a6a38' : '#8d6a42';
  const iron = '#3a3734';
  const parts: Part[] = [box([w, h - 0.06, d], [0, (h - 0.06) / 2, 0], wood)];
  // Planks: dark gaps around the sides.
  for (const y of [0.22, 0.44])
    parts.push(box([w + 0.01, 0.025, d + 0.01], [0, y * (h / 0.66), 0], '#4e3520'));
  // Iron corners.
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      parts.push(box([0.09, h - 0.06, 0.09], [(x * w) / 2, (h - 0.06) / 2, (z * d) / 2], iron));
  // A stencilled mark on the front: a pale ring-like square and an arrow.
  parts.push(
    box([0.26, 0.04, 0.01], [-0.08, h * 0.5, d / 2 + 0.006], '#e6dcc0'),
    box([0.04, 0.2, 0.01], [-0.19, h * 0.5 - 0.08, d / 2 + 0.006], '#e6dcc0'),
    box([0.04, 0.2, 0.01], [0.03, h * 0.5 - 0.08, d / 2 + 0.006], '#e6dcc0'),
    box([0.12, 0.035, 0.01], [0.22, h * 0.3, d / 2 + 0.006], '#c9b98f'),
  );
  const lid = [
    box([w + 0.04, 0.06, d + 0.04], [0, h - 0.03, 0], build ? '#a8763f' : '#9a764a'),
    box([w + 0.05, 0.07, 0.06], [0, h - 0.03, d / 2 - 0.02], iron),
  ];
  if (full) return [...parts, ...lid];
  return [...parts, hollow(w, h - 0.06, d), ...hinge(lid, h, d, 1.9)];
}

function metalCase(full: boolean, build: number): Part[] {
  const [w, h, d] = build ? [0.9, 0.42, 0.55] : [0.7, 0.5, 0.5];
  const steel = build ? '#6f7a72' : '#7b6d5a';
  const rust = '#8a4a26';
  const parts: Part[] = [
    box([w, h - 0.05, d], [0, (h - 0.05) / 2, 0], steel),
    // Ribs and rust streaks.
    box([w + 0.015, 0.05, d + 0.015], [0, 0.1, 0], '#4d524e'),
    box([0.12, h * 0.6, 0.01], [w * 0.25, h * 0.35, d / 2 + 0.006], rust),
    box([0.08, h * 0.4, 0.01], [-w * 0.3, h * 0.25, d / 2 + 0.006], rust),
    box([0.01, h * 0.5, 0.1], [w / 2 + 0.006, h * 0.3, -d * 0.1], rust),
  ];
  // Latches.
  for (const x of [-1, 1])
    parts.push(box([0.07, 0.1, 0.03], [x * w * 0.3, h - 0.08, d / 2 + 0.01], '#c2b48a'));
  const lid = [
    box([w + 0.02, 0.06, d + 0.02], [0, h - 0.025, 0], steel),
    box([0.3, 0.04, 0.05], [0, h + 0.03, 0], '#2d2d2b'),
  ];
  if (full) return [...parts, ...lid];
  return [...parts, hollow(w, h - 0.05, d, '#15130f'), ...hinge(lid, h, d, 1.75)];
}

function stoneCasket(full: boolean, build: number): Part[] {
  const [w, h, d] = build ? [1.0, 0.55, 0.62] : [0.78, 0.6, 0.6];
  const stone = build ? '#9c9483' : '#8f8a7c';
  const parts: Part[] = [
    { size: [w, h - 0.1, d], position: [0, (h - 0.1) / 2, 0], color: stone, block: build * 3 + 2 },
    // A carved band and a worn sign on the front.
    box([w + 0.02, 0.06, d + 0.02], [0, h * 0.62, 0], '#7c7566'),
    box([0.16, 0.16, 0.02], [0, h * 0.32, d / 2 + 0.005], '#6e6858', [0, 0, Math.PI / 4]),
    // Moss on the foot.
    box([w + 0.04, 0.05, d + 0.04], [0, 0.025, 0], '#5f7a3c'),
  ];
  const lid: Part = {
    size: [w + 0.06, 0.12, d + 0.06],
    position: [0, h - 0.04, 0],
    color: '#a39b88',
    block: build * 3 + 5,
  };
  if (full) return [...parts, lid];
  // The lid was pushed off: it leans against the side.
  return [
    ...parts,
    hollow(w, h - 0.1, d, '#191612'),
    { ...lid, position: [w / 2 + 0.2, (d + 0.06) / 2 - 0.05, 0], rotation: [0, 0, 1.25] },
  ];
}

const ROPE = new TorusGeometry(0.3, 0.025, 4, 12);
const ROLL = new CylinderGeometry(0.28, 0.28, 0.9, 9);

function canvasBundle(full: boolean, build: number): Part[] {
  const canvas = build ? '#b0a27a' : '#8f8a66';
  const rope = '#6b5436';
  if (full)
    return [
      { geometry: ROLL, position: [0, 0.27, 0], rotation: [0, 0, Math.PI / 2], color: canvas },
      box([0.78, 0.18, 0.42], [0, 0.12, 0], canvas),
      // Folded ends and rope ties.
      box([0.06, 0.36, 0.44], [0.46, 0.22, 0], '#7d7356'),
      box([0.06, 0.36, 0.44], [-0.46, 0.22, 0], '#7d7356'),
      ...[-0.22, 0.22].map((x): Part => ({
        geometry: ROPE,
        position: [x, 0.27, 0],
        rotation: [0, Math.PI / 2, 0],
        color: rope,
      })),
    ];
  // Untied and spread out: a flat cloth with its rope beside it.
  return [
    box([1.2, 0.03, 0.9], [0, 0.015, 0], canvas, [0, 0.3, 0]),
    box([0.5, 0.05, 0.3], [0.35, 0.03, -0.25], '#7d7356', [0.1, 0.8, 0]),
    { geometry: ROPE, position: [-0.6, 0.02, 0.3], rotation: [Math.PI / 2, 0, 0], color: rope },
  ];
}

function ironChest(full: boolean, build: number): Part[] {
  const [w, h, d] = build ? [0.95, 0.5, 0.6] : [0.85, 0.55, 0.58];
  const wood = '#7a4a26';
  const gold = '#e0b23a';
  const parts: Part[] = [box([w, h, d], [0, h / 2, 0], wood)];
  // Iron bands with golden studs.
  for (const x of [-0.32, 0, 0.32])
    parts.push(box([0.07, h + 0.01, d + 0.02], [x * w, h / 2, 0], '#2f2b28'));
  for (const x of [-0.32, 0.32])
    parts.push(box([0.05, 0.05, 0.02], [x * w, h * 0.7, d / 2 + 0.015], gold));
  parts.push(box([0.16, 0.18, 0.03], [0, h * 0.7, d / 2 + 0.02], '#f5cc4a'));
  // A rounded lid: half a log of wood with the bands going over it.
  const lid: Part[] = [
    { geometry: halfLog(0.5, w, d), position: [0, h, 0], color: '#8a5530' },
    ...[-0.32, 0, 0.32].map((x): Part => ({
      geometry: halfLog(0.53, 0.07, d),
      position: [x * w, h, 0],
      color: '#2f2b28',
    })),
  ];
  if (full) return [...parts, ...lid];
  return [...parts, hollow(w, h, d, '#1a120b'), ...hinge(lid, h, d, 1.8)];
}

/** The rounded top of a chest: the upper half of a log lying along x, `long` long, `d` deep. */
const halfLog = (r: number, long: number, d: number) =>
  new CylinderGeometry(r, r, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(long, 0.45, d);

const BUILDERS: Record<CrateKind, (full: boolean, build: number) => Part[]> = {
  crate: woodenCrate,
  case: metalCase,
  casket: stoneCasket,
  bundle: canvasBundle,
  chest: ironChest,
};

const shapes = new Map<string, BufferGeometry>();

/** The crate's shape (made once per kind, build and state). */
export function crateGeometry(kind: CrateKind, build: number, full: boolean): BufferGeometry {
  const key = `${kind}/${build}/${full ? 1 : 0}`;
  let g = shapes.get(key);
  if (!g) {
    g = mergeParts(BUILDERS[kind](full, build));
    shapes.set(key, g);
  }
  return g;
}

/** How tall a shut crate is (where its shimmer sits). */
export const TOPS: Record<CrateKind, number> = {
  crate: 0.7,
  case: 0.5,
  casket: 0.6,
  bundle: 0.55,
  chest: 0.8,
};
