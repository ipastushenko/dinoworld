/**
 * The museum's stone shapes shared by its parts: fluted columns, arches and their moulded
 * rings; the table with the tools; and the museum's front in the valley (the facade, the
 * vestibule behind its door, the torches by it and the valley seen out of the door).
 */
import {
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  TorusGeometry,
} from 'three';

import { DOOR_HIGH, VESTIBULE, VESTIBULE_HALF, VESTIBULE_HIGH } from '@/game/museumLayout';

import { mergeParts, type Part } from './mergeParts';
import { torchHolder, type Torch } from './museumDecay';

export const STONE = '#cfc3ad';
export const STONE_DARK = '#a99a80';
export const STONE_WARM = '#d8c8a8';
export const RUBBLE = '#9d917c';

const cache = new Map<string, BufferGeometry>();
/** A shape made once and kept (shared by every copy). */
export const once = (key: string, make: () => BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
};

/** A column's shaft: 20 flutes (shallow grooves) and a slight swelling (entasis). */
export function flutedShaft(r: number, h: number): BufferGeometry {
  return once(`shaft${r}/${h}`, () => {
    const g = new CylinderGeometry(r, r, h, 80, 12, true);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const t = y / h + 0.5;
      const swell = 1 + 0.035 * Math.sin(t * Math.PI) - 0.05 * t;
      const flute = 1 - 0.055 * Math.max(0, Math.cos(a * 20)) ** 0.6;
      pos.setXYZ(i, x * swell * flute, y, z * swell * flute);
    }
    g.computeVertexNormals();
    return g;
  });
}

export const torus = (r: number, tube: number) =>
  once(`torus${r}/${tube}`, () => new TorusGeometry(r, tube, 10, 48).rotateX(Math.PI / 2));
export const cylinder = (top: number, bottom: number, h: number, seg = 40) =>
  once(`cyl${top}/${bottom}/${h}/${seg}`, () => new CylinderGeometry(top, bottom, h, seg));

/** A column standing on the floor at (x, z): plinth, rings, fluted shaft, capital. */
export function column(parts: Part[], x: number, z: number, h: number, r = 0.55) {
  const plinth = r * 2.7;
  parts.push(
    { size: [plinth, 0.35, plinth], position: [x, 0.175, z], color: STONE_DARK },
    { geometry: torus(r * 1.12, 0.14), position: [x, 0.47, z], color: STONE },
    { geometry: torus(r * 1.02, 0.09), position: [x, 0.68, z], color: STONE },
    { geometry: flutedShaft(r, h - 1.6), position: [x, 0.7 + (h - 1.6) / 2, z], color: STONE },
    { geometry: torus(r * 0.98, 0.06), position: [x, h - 0.86, z], color: STONE },
    { geometry: torus(r * 0.98, 0.06), position: [x, h - 0.76, z], color: STONE },
    // The capital: the round cushion (echinus) and the square slab on top (abacus).
    { geometry: cylinder(r * 1.38, r * 0.98, 0.4), position: [x, h - 0.5, z], color: STONE_WARM },
    { size: [r * 3, 0.3, r * 3], position: [x, h - 0.15, z], color: STONE_WARM },
  );
}

/** The stone around a doorway's arch: from the spring line up to the lintel, a half-round hole. */
export function archFill(width: number, top: number, depth: number): BufferGeometry {
  return once(`arch${width}/${top}/${depth}`, () => {
    const r = width / 2;
    const s = new Shape();
    s.moveTo(-r, 0);
    s.lineTo(-r, top);
    s.lineTo(r, top);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 32 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** The moulded ring round an arch (archivolt). */
export function archRing(r: number, band: number, depth: number): BufferGeometry {
  return once(`ring${r}/${band}/${depth}`, () => {
    const s = new Shape();
    s.absarc(0, 0, r + band, 0, Math.PI, false);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    const g = new ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 40,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** The archaeologist's table by the entrance: tools, a brush, a map. */
export function toolsGeometry(): BufferGeometry {
  return mergeParts([
    { size: [2.2, 0.1, 1.1], position: [0, 0.9, 0], color: '#6b4426' },
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz): Part => ({
        size: [0.1, 0.85, 0.1],
        position: [sx * 0.95, 0.43, sz * 0.45],
        color: '#5a3820',
      })),
    ),
    // The shovel lying on the table, and the brush next to it.
    { size: [1.3, 0.06, 0.06], position: [-0.25, 0.98, 0.1], color: '#a3743f' },
    { size: [0.36, 0.04, 0.3], position: [0.55, 0.98, 0.1], color: '#9aa0a6' },
    { size: [0.4, 0.06, 0.06], position: [0.1, 0.98, -0.3], color: '#c8503f' },
    { size: [0.14, 0.08, 0.12], position: [0.35, 0.98, -0.3], color: '#e8d9a8' },
  ]);
}

/** A flat geometry of the floor's outline (for the floor material). */
export function quad(w: number, d: number): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      [-w / 2, 0, -d / 2, w / 2, 0, -d / 2, w / 2, 0, d / 2, -w / 2, 0, d / 2],
      3,
    ),
  );
  g.setIndex([0, 2, 1, 0, 3, 2]);
  g.computeVertexNormals();
  return g;
}

/**
 * The museum as the valley sees it: a stone podium with steps, a portico of eight columns
 * (one broken, its drums lying on the steps), a pediment with a crack, the walls behind with
 * half the roof fallen in and a doorway (the lit hall behind it, the torches and the ivy are
 * drawn by MuseumFacade).
 * Built facing +z; the caller turns it.
 */
export function facadeGeometry(w: number, d: number): BufferGeometry {
  return once(`facade${w}/${d}`, () => {
    const parts: Part[] = [];
    const front = d / 2;
    const wallZ = front - 4;
    const h = 11;
    // The podium (the whole footprint) and three steps in front of it.
    parts.push({ size: [w, 0.8, d], position: [0, 0.4, 0], color: STONE_DARK });
    for (let i = 0; i < 3; i++)
      parts.push({
        size: [w * 0.7, 0.26, 0.75],
        position: [0, 0.13 + (2 - i) * 0.26 - 0.05, front + 0.37 + i * 0.7],
        color: i % 2 ? STONE : STONE_WARM,
      });
    // Walls: front (with the doorway), sides and back; the tops broken off here and there.
    const door = 5;
    const side = (w - 2 - door) / 2;
    for (const s of [-1, 1])
      parts.push({
        size: [side, h, 1],
        position: [s * (door / 2 + side / 2), 0.8 + h / 2, wallZ],
        color: STONE,
      });
    parts.push({
      size: [door, h - 7, 1],
      position: [0, 0.8 + 7 + (h - 7) / 2, wallZ],
      color: STONE,
    });
    parts.push({
      geometry: archRing(door / 2, 0.45, 1.4),
      position: [0, 0.8 + 4.5, wallZ],
      color: STONE_WARM,
    });
    for (const s of [-1, 1]) {
      parts.push({
        size: [1, h - (s > 0 ? 2.2 : 0), d - 6],
        position: [s * (w / 2 - 1.5), 0.8 + (h - (s > 0 ? 2.2 : 0)) / 2, -2],
        color: STONE,
      });
      for (let i = 0; i < 4; i++)
        parts.push({
          size: [0.6, 0.9, 0.6],
          position: [s * (w / 2 - 1.5), 0.8 + h + 0.45, -d / 2 + 4 + i * 4],
          color: STONE_WARM,
        });
    }
    parts.push({
      size: [w - 2, h - 1.5, 1],
      position: [0, 0.8 + (h - 1.5) / 2, -d / 2 + 1],
      color: STONE,
    });
    // The portico: eight columns, the third one broken.
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 2.5 + ((w - 5) * i) / (n - 1);
      if (i === 2) {
        parts.push(
          { size: [1.5, 0.35, 1.5], position: [x, 0.98, front - 1.6], color: STONE_DARK },
          { geometry: flutedShaft(0.6, 3.2), position: [x, 2.75, front - 1.6], color: STONE },
          {
            geometry: flutedShaft(0.6, 2.2),
            position: [x + 1.6, 0.55 + 0.6, front + 1.2],
            rotation: [0, 0.4, Math.PI / 2],
            color: STONE,
          },
          {
            geometry: flutedShaft(0.6, 1.6),
            position: [x - 1.3, 0.8 + 0.6, front - 0.4],
            rotation: [Math.PI / 2, 0.8, 0],
            color: STONE,
          },
        );
        continue;
      }
      column(parts, x, front - 1.6, h - 0.6, 0.6);
      // Columns stand on the podium: lift what `column` put at the floor.
      for (let k = parts.length - 8; k < parts.length; k++) {
        const p = parts[k];
        if (p) p.position = [p.position[0], p.position[1] + 0.8, p.position[2]];
      }
    }
    // Entablature over the columns: architrave, frieze, cornice.
    const top = 0.8 + h - 0.6;
    parts.push(
      { size: [w - 1, 0.8, 1.8], position: [0, top + 0.4, front - 1.6], color: STONE_WARM },
      { size: [w - 1, 0.7, 1.6], position: [0, top + 1.15, front - 1.6], color: STONE },
      { size: [w - 0.4, 0.35, 2.3], position: [0, top + 1.68, front - 1.6], color: STONE_WARM },
    );
    for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 1.6)
      parts.push({
        size: [0.5, 0.6, 0.15],
        position: [x, top + 1.15, front - 0.75],
        color: STONE_DARK,
      });
    // The pediment: a low triangle, cracked through on one side (two pieces, one sunk).
    const tri = (half: number, high: number) => {
      const s = new Shape();
      s.moveTo(-half, 0);
      s.lineTo(half, 0);
      s.lineTo(0, high);
      s.lineTo(-half, 0);
      return new ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false });
    };
    const ped = once(`ped${w}`, () => tri(w / 2 - 0.4, 3.4));
    parts.push({ geometry: ped, position: [0, top + 1.85, front - 2.2], color: STONE });
    parts.push({
      size: [w * 0.25, 0.4, 1.4],
      position: [w * 0.3, top + 2.7, front - 1.4],
      rotation: [0, 0, -0.5],
      color: STONE_WARM,
    });
    // What is left of the roof: slabs on the left, fallen ones leaning in on the right.
    for (let i = 0; i < 5; i++) {
      const z = front - 5 - i * 3.4;
      parts.push({
        size: [w / 2 - 1, 0.5, 3.3],
        position: [-w / 4, 0.8 + h + 0.2, z],
        rotation: [0, 0, 0.08],
        color: STONE_DARK,
      });
      if (i % 2 === 0)
        parts.push({
          size: [w / 2 - 2, 0.5, 3.2],
          position: [w / 4, 0.8 + h - 2.6 - i * 0.4, z],
          rotation: [0.2, 0.1, -0.5],
          color: STONE_DARK,
        });
    }
    // Fallen blocks round the walls, and moss.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39;
      const r = 0.5 + (i % 4) * 0.25;
      parts.push({
        block: i,
        size: [r * 1.4, r, r * 1.1],
        position: [Math.cos(a) * (w / 2 + 1.5), r * 0.4, Math.sin(a) * (d / 2 - 2)],
        rotation: [0.2 * i, a, 0.1 * i],
        color: i % 3 ? RUBBLE : STONE_DARK,
      });
    }
    return mergeParts(parts);
  });
}

/**
 * The vestibule behind the museum's front door: a hall going in, darker near the door and
 * warmer deeper in, an old rug on its floor, and at its end the open way into the round hall.
 * Unlit colours (the same by day and by night), built facing +z like the facade; the museum
 * draws the very same one outside its way out.
 */
export function vestibuleGeometry(d: number): BufferGeometry {
  return once(`vestibule${d}`, () => {
    const wallZ = d / 2 - 4;
    const z0 = wallZ - 0.45;
    const z1 = z0 - VESTIBULE;
    const x = VESTIBULE_HALF;
    const y0 = 0.8;
    const y1 = 0.8 + VESTIBULE_HIGH;
    const near: [number, number, number] = [0.16, 0.11, 0.08];
    const far: [number, number, number] = [0.85, 0.55, 0.3];
    const pos: number[] = [];
    const col: number[] = [];
    const tone = (z: number, k = 1): [number, number, number] => {
      const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))) ** 0.8;
      return [0, 1, 2].map((i) => ((near[i] ?? 0) + ((far[i] ?? 0) - (near[i] ?? 0)) * t) * k) as [
        number,
        number,
        number,
      ];
    };
    const quad = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      e: [number, number, number],
      k = 1,
    ) => {
      for (const p of [a, b, c, a, c, e]) {
        pos.push(...p);
        col.push(...tone(p[2], k));
      }
    };
    // Floor, ceiling, the two sides and the end wall (all facing in).
    // (a hair above the podium, not to flicker with it)
    quad([-x, y0 + 0.01, z0], [x, y0 + 0.01, z0], [x, y0 + 0.01, z1], [-x, y0 + 0.01, z1], 0.9);
    quad([-x, y1, z1], [x, y1, z1], [x, y1, z0], [-x, y1, z0], 0.55);
    quad([-x, y0, z1], [-x, y1, z1], [-x, y1, z0], [-x, y0, z0], 0.8);
    quad([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], 0.8);
    // Over the way into the round hall (the doorway itself is open).
    quad([-x, y0 + DOOR_HIGH, z1], [x, y0 + DOOR_HIGH, z1], [x, y1, z1], [-x, y1, z1], 1.1);
    // The rug: a red strip down the middle with a gold edge.
    const rug = (half: number, y: number, k: number, c: [number, number, number]) => {
      for (const p of [
        [-half, y, z0 - 0.2],
        [half, y, z0 - 0.2],
        [half, y, z1 + 0.6],
        [-half, y, z0 - 0.2],
        [half, y, z1 + 0.6],
        [-half, y, z1 + 0.6],
      ] as [number, number, number][]) {
        pos.push(...p);
        const t = tone(p[2], k);
        col.push(t[0] * c[0], t[1] * c[1], t[2] * c[2]);
      }
    };
    rug(1.1, y0 + 0.02, 1.2, [1.0, 0.75, 0.35]);
    rug(0.9, y0 + 0.03, 1.1, [0.8, 0.25, 0.2]);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
  });
}

/**
 * The front door seen from the vestibule inside (the museum draws it at the end of its own
 * vestibule): the wall on both sides, the arch and the stone over it, as on the facade.
 */
export function frontDoorParts(d: number): Part[] {
  const wallZ = d / 2 - 4;
  const door = 5;
  const parts: Part[] = [];
  for (const s of [-1, 1])
    parts.push({
      size: [3, 9, 1],
      position: [s * (door / 2 + 1.5), 0.8 + 4.5, wallZ],
      color: STONE,
    });
  parts.push({ size: [door, 2, 1], position: [0, 0.8 + 8, wallZ], color: STONE });
  parts.push({
    geometry: archRing(door / 2, 0.45, 1.4),
    position: [0, 0.8 + 4.5, wallZ],
    color: STONE_WARM,
  });
  return parts;
}

/** The two torches burning on both sides of the museum's front door (facing +z). */
export function frontTorches(d: number): Torch[] {
  const wallZ = d / 2 - 4;
  return [-1, 1].map((s) => ({ x: s * 3.7, y: 0.8 + 3.1, z: wallZ + 0.5 + 0.55, ox: 0, oz: 1 }));
}

/** The iron and wood of the front torches. */
export function frontTorchGeometry(d: number): BufferGeometry {
  return once(`frontTorches${d}`, () => {
    const parts: Part[] = [];
    for (const t of frontTorches(d)) torchHolder(t, parts);
    return mergeParts(parts);
  });
}

/**
 * The valley seen through the entrance door from inside: the sunny stone of the portico, the
 * steps going down, the green valley and the sky (unlit colours, bright: it is day outside).
 */
export function outsideGeometry(z0: number): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const quad = (pts: [number, number, number][], cs: [number, number, number][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...(pts[i] ?? [0, 0, 0]));
      col.push(...(cs[i] ?? [1, 1, 1]));
    }
  };
  const stone: [number, number, number] = [1.05, 0.95, 0.78];
  const grass: [number, number, number] = [0.55, 0.78, 0.42];
  const far: [number, number, number] = [0.72, 0.85, 0.75];
  const sky: [number, number, number] = [0.62, 0.8, 1.05];
  const high: [number, number, number] = [0.45, 0.65, 1.0];
  const zb = z0 - 26;
  // The portico floor, the steps (three bands), the grass, then the sky standing behind.
  quad(
    [
      [-12, 0, z0],
      [-12, 0, z0 - 4],
      [12, 0, z0 - 4],
      [12, 0, z0],
    ],
    [stone, stone, stone, stone],
  );
  for (let i = 0; i < 3; i++) {
    const y = -0.27 * (i + 1);
    const z = z0 - 4 - i * 0.7;
    const k = i % 2 ? 0.88 : 1;
    const c: [number, number, number] = [stone[0] * k, stone[1] * k, stone[2] * k];
    quad(
      [
        [-12, y + 0.27, z],
        [-12, y, z],
        [12, y, z],
        [12, y + 0.27, z],
      ],
      [
        [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7],
        [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7],
        [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7],
        [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7],
      ],
    );
    quad(
      [
        [-12, y, z],
        [-12, y, z - 0.7],
        [12, y, z - 0.7],
        [12, y, z],
      ],
      [c, c, c, c],
    );
  }
  quad(
    [
      [-40, -0.81, z0 - 6.1],
      [-40, -0.81, zb],
      [40, -0.81, zb],
      [40, -0.81, z0 - 6.1],
    ],
    [grass, far, far, grass],
  );
  quad(
    [
      [-40, -1, zb],
      [-40, 30, zb],
      [40, 30, zb],
      [40, -1, zb],
    ],
    [sky, high, high, sky],
  );
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}
