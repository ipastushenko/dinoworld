/**
 * The museum's pieces that can stand turned any way (the rotunda's walls run round a circle,
 * the halls' exhibits stand along rings and winding walks): a wall running along a line, a
 * doorway with its arch, a pedestal with plaques, a showcase, a plant, a bench, a torch on
 * a wall, the picture in relief over a door, fallen stones closing a door, the ammonite.
 *
 * A frame is a spot and a turn round the vertical: its local x runs along (cos a, -sin a) and
 * its local z along (sin a, cos a), as a Part turned by [0, a, 0].
 */
import { ConeGeometry, IcosahedronGeometry, TubeGeometry, Curve, Vector3 } from 'three';

import { findKind } from '@/game/finds';
import { FIGURE_PAD, type Pedestal, type Showcase } from '@/game/museumLayout';
import type { Species } from '@/game/types';

import { dinoGeometry } from './dinoShapes';
import { mergeParts, type Part } from './mergeParts';
import type { Torch } from './museumDecay';
import {
  archFill,
  archRing,
  cylinder,
  once,
  RUBBLE,
  STONE,
  STONE_DARK,
  STONE_WARM,
  torus,
} from './museumShapes';

export interface Frame {
  x: number;
  z: number;
  a: number;
}

/** A point given in a frame, in the space's own frame. */
export function inFrame(f: Frame, lx: number, lz: number): [number, number] {
  const c = Math.cos(f.a);
  const s = Math.sin(f.a);
  return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
}

/** A box given in a frame (size along the frame's x, up, z). */
export function boxIn(
  f: Frame,
  size: [number, number, number],
  lx: number,
  y: number,
  lz: number,
  color: string,
  block?: number,
): Part {
  const [x, z] = inFrame(f, lx, lz);
  const part: Part = { size, position: [x, y, z], rotation: [0, f.a, 0], color };
  if (block !== undefined) part.block = block;
  return part;
}

/**
 * A straight stretch of wall in a frame: from local x = 0 to `length`, `thick` deep (from the
 * face at z = 0 back to z = -thick), with a skirting and a cornice on its face.
 */
export function wallRun(
  parts: Part[],
  f: Frame,
  length: number,
  high: number,
  thick: number,
  tone = STONE,
) {
  const mid = length / 2;
  parts.push(
    boxIn(f, [length, high, thick], mid, high / 2, -thick / 2, tone),
    boxIn(f, [length, 0.45, 0.3], mid, 0.225, 0.05, STONE_DARK),
    boxIn(f, [length, 0.35, 0.45], mid, high - 0.55, 0.12, STONE_WARM),
    boxIn(f, [length, 0.3, 0.7], mid, high - 0.2, 0.25, STONE_WARM),
  );
}

/**
 * A doorway through a wall, in a frame at the middle of the wall's thickness: the stone over
 * the arch up to `high`, the moulded ring, the keystone and the two jambs.
 */
export function doorway(
  parts: Part[],
  f: Frame,
  width: number,
  top: number,
  high: number,
  thick: number,
) {
  const spring = top - width / 2;
  const [x, z] = inFrame(f, 0, 0);
  parts.push(
    {
      geometry: archFill(width, width / 2, thick),
      position: [x, spring, z],
      rotation: [0, f.a, 0],
      color: STONE,
    },
    {
      geometry: archRing(width / 2, 0.45, thick + 0.5),
      position: [x, spring, z],
      rotation: [0, f.a, 0],
      color: STONE_WARM,
    },
    boxIn(f, [0.8, 1.1, thick + 0.7], 0, top + 0.2, 0, STONE_WARM),
  );
  if (high > top)
    parts.push(boxIn(f, [width + 0.2, high - top, thick], 0, (high + top) / 2, 0, STONE));
  for (const s of [-1, 1])
    parts.push(
      boxIn(f, [0.6, spring, thick + 0.5], s * (width / 2 + 0.3), spring / 2, 0, STONE_WARM),
      boxIn(f, [0.8, 0.3, thick + 0.7], s * (width / 2 + 0.3), spring, 0, STONE_WARM),
    );
}

export const PEDESTAL_STONE = '#bdb19c';

/** A pedestal: a base, the block and its top slab, a bronze plaque on both long sides. */
export function pedestal(p: Pedestal, stone: Part[], bronze: Part[], tone = PEDESTAL_STONE) {
  const f: Frame = { x: p.x, z: p.z, a: p.angle };
  const { len, wide } = p;
  stone.push(
    boxIn(f, [len + 0.4, 0.3, wide + 0.4], 0, 0.15, 0, STONE_DARK),
    boxIn(f, [len, 0.7, wide], 0, 0.65, 0, tone),
    boxIn(f, [len + 0.16, 0.14, wide + 0.16], 0, 1.07, 0, STONE_WARM),
  );
  // The low podium beside it, waiting for the animal's figure (PODIUM_TOP high).
  const g = p.figure;
  const pf: Frame = { x: g.x, z: g.z, a: p.angle };
  const [pl, pw] = [g.len + 2 * FIGURE_PAD, g.wide + 2 * FIGURE_PAD];
  stone.push(
    boxIn(pf, [pl, 0.14, pw], 0, 0.07, 0, STONE_DARK),
    boxIn(pf, [pl - 0.12, 0.06, pw - 0.12], 0, 0.17, 0, tone),
  );
  for (const s of [-1, 1]) {
    const [x, z] = inFrame(f, 0, s * (wide / 2 + 0.05));
    bronze.push({
      size: [1.1, 0.55, 0.05],
      position: [x, 0.62, z],
      rotation: [-0.25 * s, f.a, 0],
      yawFirst: true,
      color: '#a7753e',
    });
  }
}

/** A showcase of polished wood with its glass, and a little shape of its find inside. */
export function showcase(c: Showcase, wood: Part[], glass: Part[], decor: Part[]) {
  const f: Frame = { x: c.x, z: c.z, a: c.angle };
  wood.push(
    boxIn(f, [1.7, 0.95, 1.1], 0, 0.475, 0, '#5a3820'),
    boxIn(f, [1.8, 0.08, 1.2], 0, 0.99, 0, '#4a2c18'),
  );
  glass.push(boxIn(f, [1.6, 0.8, 1.0], 0, 1.43, 0, '#ffffff'));
  const kind = findKind(c.find);
  if (kind === 'amber')
    decor.push({
      geometry: once('amber', () => new IcosahedronGeometry(0.18, 1)),
      position: [c.x, 1.2, c.z],
      color: '#e8962a',
    });
  else if (kind === 'item') decor.push(boxIn(f, [0.35, 0.12, 0.25], 0, 1.1, 0, '#b08a3e'));
  else
    decor.push({
      geometry: torus(0.16, 0.07),
      position: [c.x, 1.1, c.z],
      rotation: [Math.PI / 2, f.a, 0],
      yawFirst: true,
      color: '#8d8a80',
    });
  decor.push(boxIn(f, [1.2, 0.04, 0.7], 0, 1.04, 0, '#2f4a3a'));
}

/** A plant in a big clay pot: broad leaves fanning out. */
export function plant(decor: Part[], x: number, z: number, k: number, pot = '#a85a35') {
  decor.push(
    { geometry: cylinder(0.55, 0.38, 0.9, 20), position: [x, 0.45, z], color: pot },
    { geometry: torus(0.56, 0.06), position: [x, 0.88, z], color: '#8f4a2b' },
    { geometry: cylinder(0.5, 0.5, 0.05, 20), position: [x, 0.86, z], color: '#3b2b1d' },
  );
  const leaf = once('leaf', () => new ConeGeometry(0.16, 1.6, 4).scale(1, 1, 0.25));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + k;
    const tilt = 0.45 + (i % 3) * 0.18;
    decor.push({
      geometry: leaf,
      position: [x + Math.sin(a) * 0.35, 1.55 - (i % 3) * 0.12, z + Math.cos(a) * 0.35],
      rotation: [tilt * Math.cos(a), a, -tilt * Math.sin(a)],
      color: i % 2 ? '#3f7a3a' : '#4f8f45',
    });
  }
}

/** A wooden bench on iron legs, along its frame's x. */
export function bench(wood: Part[], iron: Part[], f: Frame) {
  wood.push(
    boxIn(f, [2.4, 0.08, 0.55], 0, 0.48, 0, '#6b4426'),
    boxIn(f, [2.4, 0.4, 0.08], 0, 0.75, -0.24, '#6b4426'),
  );
  for (const s of [-1, 1]) iron.push(boxIn(f, [0.06, 0.46, 0.5], s * 1.05, 0.23, 0, '#2b2b2b'));
}

/**
 * A torch on a wall: the iron plate and arm, the stick leaning out and the tarred head; the
 * flame burns at the returned spot. `f` stands on the wall's face looking out of it (its z).
 */
export function torch(decor: Part[], f: Frame, y: number): Torch {
  const iron = '#2e2a26';
  decor.push(
    boxIn(f, [0.26, 0.42, 0.06], 0, y - 0.45, 0.03, iron),
    boxIn(f, [0.06, 0.06, 0.42], 0, y - 0.53, 0.24, iron),
  );
  const [sx, sz] = inFrame(f, 0, 0.5);
  decor.push(
    {
      size: [0.07, 0.75, 0.07],
      position: [sx, y - 0.45, sz],
      rotation: [0.34, f.a, 0],
      yawFirst: true,
      color: '#5a3c22',
    },
    {
      size: [0.16, 0.2, 0.16],
      position: [sx, y - 0.1, sz],
      rotation: [0.34, f.a, 0],
      yawFirst: true,
      color: '#231a12',
    },
  );
  const [fx, fz] = inFrame(f, 0, 0.62);
  return { x: fx, y, z: fz, ox: Math.sin(f.a), oz: Math.cos(f.a) };
}

/** The picture in relief over a door, in a frame on the wall's face looking out of it. */
export function relief(parts: Part[], f: Frame, y0: number, species: Species | undefined) {
  parts.push(
    boxIn(f, [6.6, 2.1, 0.3], 0, y0 + 1.05, 0.15, STONE_DARK),
    boxIn(f, [7, 0.2, 0.4], 0, y0 + 2.15, 0.2, STONE_WARM),
    boxIn(f, [7, 0.2, 0.4], 0, y0 - 0.05, 0.2, STONE_WARM),
  );
  if (!species) return;
  const flat = once(`relief-${species}`, () => {
    const d = dinoGeometry(species, 'normal');
    const pieces = [d.body, ...d.legs.map((l) => l.geometry.clone().translate(l.x, l.y, l.z))];
    const merged = mergeParts(
      pieces.map((g) => ({
        geometry: g,
        position: [0, 0, 0] as [number, number, number],
        color: STONE_WARM,
      })),
    );
    merged.computeBoundingBox();
    const b = merged.boundingBox;
    const len = b ? b.max.z - b.min.z : 1;
    const high = b ? b.max.y - b.min.y : 1;
    const k = Math.min(5.6 / len, 1.7 / high);
    merged.translate(0, b ? -b.min.y : 0, 0);
    merged.scale(0.12, k, k);
    return merged;
  });
  const [x, z] = inFrame(f, 0, 0.35);
  parts.push({
    geometry: flat,
    position: [x, y0 + 0.15, z],
    rotation: [0, f.a + Math.PI / 2, 0],
    color: STONE_WARM,
  });
}

/** Fallen stones filling a doorway (in a frame at its middle), with planks nailed across. */
export function rubble(parts: Part[], f: Frame, width: number, seed: number) {
  let k = seed * 7 + 3;
  const rnd = () => {
    k = (k * 16807 + 11) % 2147483647;
    return (k % 1000) / 1000;
  };
  for (let i = 0; i < 38; i++) {
    const s = 0.6 + rnd() * 1.1;
    const y = Math.min(4.6, rnd() * 3.2 + (i > 25 ? 1.5 : 0));
    const [x, z] = inFrame(f, (rnd() - 0.5) * (width - 0.8), (rnd() - 0.5) * 2.6);
    parts.push({
      block: i,
      size: [s * 1.3, s * 0.8, s],
      position: [x, y * (1 - Math.abs(rnd() - 0.5)) + s * 0.3, z],
      rotation: [rnd() * 0.6, rnd() * 3, rnd() * 0.6],
      color: i % 3 ? RUBBLE : STONE_DARK,
    });
  }
  // Planks across on the near side, and the sign post (the sign is read on the screen).
  parts.push(
    {
      ...boxIn(f, [width, 0.3, 0.12], 0, 1.2, -1.6, '#7a5532'),
      rotation: [0.25, f.a, 0],
      yawFirst: true,
    },
    {
      ...boxIn(f, [width, 0.3, 0.12], 0, 1.9, -1.6, '#7a5532'),
      rotation: [-0.2, f.a, 0],
      yawFirst: true,
    },
    boxIn(f, [0.15, 1.5, 0.15], -1.5, 0.75, -2.4, '#6b4426'),
    boxIn(f, [1.2, 0.7, 0.08], -1.5, 1.6, -2.4, '#c8a46a'),
  );
}

/** A big stone ammonite on a round plinth. */
export function ammonite(stone: Part[], x: number, z: number) {
  stone.push(
    { geometry: cylinder(2.2, 2.4, 0.5, 48), position: [x, 0.25, z], color: STONE_DARK },
    { geometry: cylinder(1.7, 1.9, 1.1, 48), position: [x, 1.05, z], color: PEDESTAL_STONE },
  );
  class Spiral extends Curve<Vector3> {
    override getPoint(t: number) {
      const a = t * Math.PI * 5;
      const r = 1.25 * Math.exp(-0.21 * a);
      return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
    }
  }
  const tube = once('ammonite', () => {
    const g = new TubeGeometry(new Spiral(), 160, 0.32, 14, false);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getY(i));
      pos.setZ(i, pos.getZ(i) * (0.35 + 0.65 * Math.min(1, d / 1.25)));
    }
    g.computeVertexNormals();
    return g;
  });
  stone.push({ geometry: tube, position: [x, 3.0, z], rotation: [0, 0.4, 0], color: '#d9cbb0' });
}
