/**
 * The round hall's finish: the balcony round it on the columns, the dome of glass panes
 * between bronze ribs with the open eye at its top and the beam of sun falling through it, the
 * mosaic on the floor (a compass rose round the fountain) and the fountain with its plinth for
 * the bronze T-rex. It comes alive with the museum: the more halls are repaired, the more
 * panes are clean (the rest stay dark with moss) and the fewer vines hang from the balcony.
 */
import type { BufferGeometry } from 'three';
import {
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';

import type { Part } from './mergeParts';
import { climbingIvy, columnIvy, dice, hangingVine, Mesher } from './museumDecay';
import { cylinder, once, STONE, STONE_DARK, STONE_WARM, torus } from './museumShapes';

/** The balcony's floor (its top), over the reliefs of the doors. */
export const BALCONY_Y = 9.5;
const BALCONY_DEEP = 2.4;
/** The fountain's basin round the plinth (the hero walks round it). */
export const BASIN_R = 3.2;
/** The plinth's top, where the statue stands. */
export const PLINTH_TOP = 2.3;
/** Ribs of the dome (and panes round it) and rings of panes up to the eye. */
const RIBS = 16;
const BANDS = 3;

/** Turns a sphere's piece inside out (to be seen from within). */
function insideOut(g: BufferGeometry): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  const pos = out.getAttribute('position');
  const nor = out.getAttribute('normal');
  for (let i = 0; i < pos.count; i += 3)
    for (const attr of [pos, nor]) {
      const x = attr.getX(i + 1);
      const y = attr.getY(i + 1);
      const z = attr.getZ(i + 1);
      attr.setXYZ(i + 1, attr.getX(i + 2), attr.getY(i + 2), attr.getZ(i + 2));
      attr.setXYZ(i + 2, x, y, z);
    }
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  return out;
}

/** The balcony round the wall: its floor on the columns, a moulding under it, the railing. */
export function balcony(stone: Part[], bronze: Part[], r: number) {
  const inner = r - BALCONY_DEEP;
  stone.push(
    {
      // A ring slab (inner edge to the wall), its outline turned round the axis.
      geometry: once(
        `balcony${r}`,
        () =>
          new LatheGeometry(
            [
              new Vector2(inner, -0.3),
              new Vector2(r + 0.2, -0.3),
              new Vector2(r + 0.2, 0),
              new Vector2(inner, 0),
              new Vector2(inner, -0.3),
            ],
            96,
          ),
      ),
      position: [0, BALCONY_Y, 0],
      color: STONE,
    },
    // Its underside and edge as seen from below (the slab's inner face).
    {
      geometry: once(`balconyEdge${inner}`, () =>
        new CylinderGeometry(inner, inner, 0.45, 96, 1, true).scale(-1, 1, 1),
      ),
      position: [0, BALCONY_Y - 0.2, 0],
      color: STONE_WARM,
    },
    { geometry: torus(inner + 0.05, 0.16), position: [0, BALCONY_Y - 0.45, 0], color: STONE_DARK },
  );
  // The railing: a bronze rail on little stone posts.
  bronze.push({
    geometry: torus(inner + 0.1, 0.07),
    position: [0, BALCONY_Y + 0.95, 0],
    color: '#a7753e',
  });
  const posts = Math.round((Math.PI * 2 * inner) / 0.55);
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    stone.push({
      geometry: cylinder(0.07, 0.1, 0.9, 6),
      position: [Math.sin(a) * (inner + 0.1), BALCONY_Y + 0.45, Math.cos(a) * (inner + 0.1)],
      color: STONE_WARM,
    });
  }
}

/**
 * The dome over the walls (from `y0`): glass panes between bronze ribs and rings, `clean` of
 * them bright with the sky, the rest dark with moss; its eye open at the top.
 */
export function glassDome(
  ceiling: Part[],
  sky: Part[],
  bronze: Part[],
  r: number,
  y0: number,
  eye: number,
  clean: number,
) {
  const start = Math.asin(eye / r);
  const band = (Math.PI / 2 - start) / BANDS;
  const order = Array.from({ length: RIBS * BANDS }, (_, i) => i);
  const rnd = dice('dome-panes');
  // The lowest ring first (seen best), in a shuffled order round it.
  order.sort((a, b) => Math.floor(b / RIBS) - Math.floor(a / RIBS) || rnd() - 0.5);
  const bright = new Set(order.slice(0, clean));
  for (let j = 0; j < BANDS; j++)
    for (let i = 0; i < RIBS; i++) {
      const g = once(`pane${r}/${eye}/${i}/${j}`, () =>
        insideOut(
          new SphereGeometry(
            r,
            4,
            4,
            (i / RIBS) * Math.PI * 2,
            (Math.PI * 2) / RIBS,
            start + j * band,
            band,
          ),
        ),
      );
      const k = j * RIBS + i;
      if (bright.has(k)) sky.push({ geometry: g, position: [0, y0, 0], color: '#ffffff' });
      else
        ceiling.push({
          geometry: g,
          position: [0, y0, 0],
          color: k % 3 === 0 ? '#5b5a3e' : '#6e6a50',
        });
    }
  // Bronze ribs up to the eye and rings between the panes.
  for (let i = 0; i < RIBS; i++) {
    const a = (i / RIBS) * Math.PI * 2;
    bronze.push({
      geometry: once(
        `rib${r}/${eye}`,
        () => new TorusGeometry(r - 0.08, 0.12, 5, 20, Math.PI / 2 - start),
      ),
      position: [0, y0, 0],
      // Along the panes' edge (SphereGeometry puts longitude phi at (-cos, sin)).
      rotation: [0, a + Math.PI, 0],
      color: '#a7753e',
    });
  }
  for (let j = 1; j < BANDS; j++) {
    const t = start + j * band;
    bronze.push({
      geometry: torus(Math.sin(t) * (r - 0.08), 0.1),
      position: [0, y0 + Math.cos(t) * (r - 0.08), 0],
      color: '#a7753e',
    });
  }
  // The sky over the open eye.
  sky.push({
    geometry: once(`eyeSky${eye}`, () => new CircleGeometry(eye + 0.4, 32).rotateX(Math.PI / 2)),
    position: [0, y0 + Math.cos(start) * r + 0.8, 0],
    color: '#ffffff',
  });
}

/** The beam of sun from the dome's eye down to the floor round the statue. */
export function eyeBeam(top: number, eye: number): BufferGeometry {
  return once(`beam${top}/${eye}`, () => {
    const g = new CylinderGeometry(eye * 0.85, eye * 1.35, top, 24, 1, true).translate(
      0,
      top / 2,
      0,
    );
    const n = g.getAttribute('position').count;
    g.setAttribute('strength', new Float32BufferAttribute(new Float32Array(n).fill(1), 1));
    return g;
  });
}

const flat = (key: string, make: () => BufferGeometry) =>
  once(key, () => make().rotateX(-Math.PI / 2));

/** The mosaic round the fountain: rings of colour and a compass rose of eight points. */
export function mosaic(decor: Part[]) {
  const y = 0.012;
  const ring = (r0: number, r1: number, color: string, lift = 0) =>
    decor.push({
      geometry: flat(`ring${r0}/${r1}`, () => {
        const s = new Shape();
        s.absarc(0, 0, r1, 0, Math.PI * 2, false);
        const hole = new Shape();
        hole.absarc(0, 0, r0, 0, Math.PI * 2, true);
        s.holes.push(hole);
        return new ShapeGeometry(s, 64);
      }),
      position: [0, y + lift, 0],
      color,
    });
  ring(BASIN_R + 0.2, BASIN_R + 0.55, '#8c4a2f');
  ring(BASIN_R + 0.55, BASIN_R + 1.6, '#e7d9bd');
  ring(BASIN_R + 1.6, BASIN_R + 1.85, '#3f5e4c');
  // The rose: long points to the four sides, short ones between, each half light, half dark.
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0;
    const reach = long ? 8.2 : 6.6;
    const w = long ? 0.9 : 0.65;
    for (const side of [-1, 1]) {
      decor.push({
        geometry: flat(`point${reach}/${w}/${side}`, () => {
          const s = new Shape();
          s.moveTo(0, BASIN_R + 0.7);
          s.lineTo(side * w, BASIN_R + 1.9);
          s.lineTo(0, reach);
          s.closePath();
          return new ShapeGeometry(s);
        }),
        position: [0, y + 0.002, 0],
        rotation: [0, (i / 8) * Math.PI * 2, 0],
        color: side > 0 ? (long ? '#c9962f' : '#b5553a') : long ? '#8a6420' : '#7b3525',
      });
    }
  }
}

/** The fountain: the basin's wall and rim, its water, and the plinth rising out of it. */
export function fountain(stone: Part[], decor: Part[], bronze: Part[], glass: Part[]) {
  stone.push(
    {
      geometry: cylinder(BASIN_R, BASIN_R + 0.12, 0.6, 64),
      position: [0, 0.3, 0],
      color: STONE_DARK,
    },
    { geometry: torus(BASIN_R - 0.05, 0.2), position: [0, 0.62, 0], color: STONE_WARM },
    { geometry: cylinder(1.6, 1.8, 0.5, 48), position: [0, 0.25, 0], color: STONE_DARK },
    { geometry: cylinder(1.25, 1.35, 1.6, 48), position: [0, 1.3, 0], color: STONE },
    {
      geometry: cylinder(1.5, 1.4, 0.2, 48),
      position: [0, PLINTH_TOP - 0.1, 0],
      color: STONE_WARM,
    },
  );
  // The water (dark, a thin shine over it).
  decor.push({
    geometry: flat(`water${BASIN_R}`, () => new CircleGeometry(BASIN_R - 0.1, 64)),
    position: [0, 0.5, 0],
    color: '#2f5f66',
  });
  glass.push({
    geometry: flat(`waterShine${BASIN_R}`, () => new CircleGeometry(BASIN_R - 0.1, 64)),
    position: [0, 0.52, 0],
    color: '#ffffff',
  });
  // A bronze plaque on the plinth, facing the way in (-z).
  bronze.push({ size: [1.1, 0.6, 0.06], position: [0, 1.4, -1.33], color: '#a7753e' });
}

/**
 * Vines of the abandoned hall: hanging from the balcony and climbing the columns, fewer the
 * more of the museum is repaired (`wild` 1: all of them, 0: none).
 */
export function rotundaVines(r: number, columns: Vector3[], wild: number): BufferGeometry {
  const m = new Mesher();
  const rnd = dice('rotunda-vines');
  // Only on the stone between the doorways (the columns stand there): the camera goes through
  // the doorways behind the hero, and a vine there would sweep through it.
  const piers = columns.map((c) => Math.atan2(c.x, c.z));
  const pier = (i: number, jitter: number) =>
    (piers[i % piers.length] ?? 0) + (rnd() - 0.5) * 2 * jitter;
  const hanging = Math.round(26 * wild);
  for (let i = 0; i < hanging; i++) {
    const a = pier(i * 4, 0.05);
    const top = new Vector3(
      Math.sin(a) * (r - BALCONY_DEEP + 0.15),
      BALCONY_Y - 0.3,
      Math.cos(a) * (r - BALCONY_DEEP + 0.15),
    );
    const into = new Vector3(-Math.sin(a), 0, -Math.cos(a));
    // (short: they stay over the hero's head and the camera)
    hangingVine(m, top, into, 1.5 + rnd() * 2.2, rnd);
  }
  const climbing = Math.round(columns.length * wild);
  columns.slice(0, climbing).forEach((c) => {
    columnIvy(m, c.x, c.z, 0.62, 3 + rnd() * 5, rnd);
  });
  const ivy = Math.round(10 * wild);
  for (let i = 0; i < ivy; i++) {
    const a = pier(i * 3 + 1, 0.02);
    const foot = new Vector3(Math.sin(a) * (r - 0.05), 0, Math.cos(a) * (r - 0.05));
    // (narrow: a pier is about 2.4 m of wall)
    climbingIvy(m, foot, new Vector3(-Math.sin(a), 0, -Math.cos(a)), 2 + rnd() * 5, rnd, 0.4);
  }
  return m.geometry();
}
