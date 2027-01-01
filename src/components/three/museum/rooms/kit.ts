/**
 * What a hall's own look is built from: the part lists of the hall (one merged mesh per
 * material), the painted band, beams of light and the growth; and the small pieces the halls
 * share (rocks, palms, ferns, reeds, nests, beams).
 */
import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { Room } from '@/game/museumLayout';

import type { Part } from '../../mergeParts';
import { dice, type Mesher, type Torch } from '../../museumDecay';
import { cylinder, once, torus } from '../../museumShapes';

import type { Stretch } from './props';

export { alongWalls } from './props';

export interface RoomKit {
  room: Room;
  /** The hall's floor plan: its round wall (centre, radius) or its box. */
  stone: Part[];
  ceiling: Part[];
  bronze: Part[];
  wood: Part[];
  decor: Part[];
  glass: Part[];
  sky: Part[];
  /** Beams of light: from a point to a point, narrow at the start. */
  beams: Beam[];
  /** Floor and walls that the light of the water plays on. */
  caustic: Part[];
  /** Flames of the hall (torches, lanterns). */
  torches: Torch[];
  growth: Mesher;
  /** Bands of painted world along the walls (with the heights they span). */
  diorama: { stretches: Stretch[]; y0: number; y1: number }[];
  /** The walls' own stretches round the hall, the room on their left, at the wall's face. */
  walls: Stretch[];
  height: number;
}

export interface Beam {
  from: Vector3;
  to: Vector3;
  r0: number;
  r1: number;
  /** How bright (1: the sun through the rotunda's eye). */
  k: number;
}

const DOWN = new Vector3(0, -1, 0);
const _q = new Quaternion();
const _d = new Vector3();

/** The beams as one geometry (cones along each beam, their uv running from the floor up). */
export function beamGeometry(beams: readonly Beam[]): BufferGeometry {
  if (beams.length === 0) return new BufferGeometry();
  const parts = beams.map((b) => {
    const len = b.from.distanceTo(b.to);
    // Three's cylinder has its top at +y; put it with its top at the origin, pointing down.
    const g = new CylinderGeometry(b.r0, b.r1, len, 16, 1, true).translate(0, -len / 2, 0);
    _d.subVectors(b.to, b.from).normalize();
    _q.setFromUnitVectors(DOWN, _d);
    g.applyQuaternion(_q);
    g.translate(b.from.x, b.from.y, b.from.z);
    const n = g.getAttribute('position').count;
    g.setAttribute('strength', new Float32BufferAttribute(new Float32Array(n).fill(b.k), 1));
    return g;
  });
  return mergeGeometries(parts);
}

/** A rough boulder (a few shapes, stretched). */
export function rock(
  parts: Part[],
  x: number,
  y: number,
  z: number,
  size: [number, number, number],
  seed: number,
  color: string,
) {
  const k = Math.abs(Math.round(seed)) % 5;
  const s = size.map((v) => Math.round(v * 4) / 4) as [number, number, number];
  parts.push({
    geometry: once(`rock${k}/${s.join(',')}`, () => {
      const g = new IcosahedronGeometry(1, 1);
      const p = g.getAttribute('position');
      const rnd = dice(`rock${k}`);
      const bumps = new Map<string, number>();
      for (let i = 0; i < p.count; i++) {
        const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
        let b = bumps.get(key);
        if (b === undefined) {
          b = 0.78 + rnd() * 0.4;
          bumps.set(key, b);
        }
        // Flat underneath, so it sits on the floor.
        p.setXYZ(
          i,
          p.getX(i) * b * s[0],
          Math.max(-0.15, p.getY(i)) * b * s[1],
          p.getZ(i) * b * s[2],
        );
      }
      g.computeVertexNormals();
      return g;
    }),
    position: [x, y, z],
    rotation: [0, seed * 1.7, 0],
    color,
  });
}

/** A palm: a leaning ringed trunk and drooping fronds at the top. */
export function palm(parts: Part[], x: number, z: number, high: number, seed: number) {
  const rnd = dice(`palm${seed}`);
  const lean = 0.25 + rnd() * 0.3;
  const dir = rnd() * Math.PI * 2;
  const segs = Math.max(4, Math.round(high / 0.9));
  let top = new Vector3(x, 0, z);
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const off = lean * t * t * high * 0.35;
    const y = (high * (i + 0.5)) / segs;
    top = new Vector3(x + Math.sin(dir) * off, y, z + Math.cos(dir) * off);
    parts.push({
      geometry: cylinder(0.2 - t * 0.06, 0.26 - t * 0.06, high / segs + 0.05, 8),
      position: [top.x, top.y, top.z],
      color: i % 2 ? '#7a6244' : '#8a7050',
    });
  }
  const frond = once('frond', () =>
    new ConeGeometry(0.42, 3.4, 4).scale(1, 1, 0.12).translate(0, 1.7, 0),
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd();
    parts.push({
      geometry: frond,
      position: [top.x, top.y + high / segs / 2, top.z],
      rotation: [1.75 + rnd() * 0.5, a, 0],
      yawFirst: true,
      color: i % 2 ? '#4f8a3c' : '#3f7431',
    });
  }
}

/** A fern: fronds fanning out of the ground. */
export function fern(parts: Part[], x: number, z: number, seed: number, color = '#4f8a3c') {
  const leaf = once('fernFrond', () =>
    new ConeGeometry(0.22, 1.6, 4).scale(1, 1, 0.15).translate(0, 0.8, 0),
  );
  const rnd = dice(`fern${seed}`);
  const n = 7 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd();
    parts.push({
      geometry: leaf,
      position: [x, 0.05, z],
      rotation: [0.7 + rnd() * 0.5, a, 0],
      yawFirst: true,
      color: i % 3 === 0 ? '#3c6e30' : color,
    });
  }
}

/** Reeds: thin blades and brown heads in a clump. */
export function reeds(parts: Part[], x: number, z: number, seed: number) {
  const blade = once('reed', () => new ConeGeometry(0.035, 1.8, 3).translate(0, 0.9, 0));
  const head = once('reedHead', () => new CylinderGeometry(0.06, 0.06, 0.3, 6));
  const rnd = dice(`reeds${seed}`);
  for (let i = 0; i < 9; i++) {
    const px = x + (rnd() - 0.5) * 0.9;
    const pz = z + (rnd() - 0.5) * 0.9;
    const tilt = (rnd() - 0.5) * 0.35;
    parts.push({
      geometry: blade,
      position: [px, 0, pz],
      rotation: [tilt, rnd() * 6, (rnd() - 0.5) * 0.35],
      color: i % 2 ? '#7f9a4a' : '#a4a35a',
    });
    if (i % 3 === 0)
      parts.push({ geometry: head, position: [px + tilt * 1.5, 1.75, pz], color: '#5a3a22' });
  }
}

/** A nest of twigs with eggs in it. */
export function nest(parts: Part[], x: number, z: number, seed: number) {
  parts.push({
    geometry: torus(0.34, 0.12),
    position: [x, 0.1, z],
    rotation: [Math.PI / 2, 0, 0],
    color: '#7a5a36',
  });
  parts.push({ geometry: cylinder(0.3, 0.2, 0.1, 12), position: [x, 0.06, z], color: '#5a4026' });
  const egg = once('egg', () => new SphereGeometry(0.11, 10, 8).scale(1, 1.3, 1));
  for (let i = 0; i < 3; i++) {
    const a = seed + (i / 3) * Math.PI * 2;
    parts.push({
      geometry: egg,
      position: [x + Math.sin(a) * 0.12, 0.2, z + Math.cos(a) * 0.12],
      color: i === 1 ? '#e6dcc0' : '#d9ccb0',
    });
  }
}

/** A round bush of leaves. */
export function bush(
  parts: Part[],
  x: number,
  z: number,
  r: number,
  seed: number,
  color = '#3f6e33',
) {
  const rnd = dice(`bush${seed}`);
  for (let i = 0; i < 4; i++) {
    const a = rnd() * Math.PI * 2;
    rock(
      parts,
      x + Math.sin(a) * r * 0.4,
      r * 0.45,
      z + Math.cos(a) * r * 0.4,
      [r * (0.6 + rnd() * 0.3), r * (0.5 + rnd() * 0.3), r * (0.6 + rnd() * 0.3)],
      seed + i,
      i % 2 ? color : '#4a7c3a',
    );
  }
}
