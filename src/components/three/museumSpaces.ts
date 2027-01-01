/**
 * The museum's spaces built from the plan, each in its own frame, into a few geometries (one
 * per material): the rotunda (round wall with eleven arches, the reliefs over the halls'
 * doors, a ring of columns, the dome with its open eye, the ammonite in the middle, torches,
 * fallen stones in the doors not repaired yet, the valley seen out of the way out) and every
 * hall (the passage in, its walls round its floor, the pedestals and showcases, torches).
 */
import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { HALL_PICTURE, type HallId } from '@/game/museum';
import {
  DOOR,
  DOOR_HIGH,
  PASSAGE,
  ROTUNDA_R,
  VESTIBULE,
  WALL,
  roomToRotunda,
  type MuseumPlan,
  type Room,
} from '@/game/museumLayout';
import { MUSEUM_D } from '@/game/world3d/landmarks';
import { PODIUM } from '@/game/world3d/museumFront';

import { mergeParts, type Part } from './mergeParts';
import { DIORAMA, dioramaGeometry } from './museum/diorama';
import { dressRoom, themeOf } from './museum/rooms';
import { beamGeometry, type RoomKit } from './museum/rooms/kit';
import { wallsOf } from './museum/rooms/props';
import { flameGeometry, Mesher, type Torch } from './museumDecay';
import {
  ammonite,
  bench,
  boxIn,
  doorway,
  inFrame,
  pedestal,
  plant,
  relief,
  rubble,
  showcase,
  torch,
  wallRun,
  type Frame,
} from './museumKit';
import {
  balcony,
  BALCONY_Y,
  eyeBeam,
  fountain,
  glassDome,
  mosaic,
  rotundaVines,
} from './museumRotunda';
import {
  column,
  frontDoorParts,
  once,
  STONE,
  STONE_DARK,
  STONE_WARM,
  vestibuleGeometry,
} from './museumShapes';

export interface SpaceGeometry {
  floor: BufferGeometry;
  stone: BufferGeometry;
  ceiling: BufferGeometry;
  bronze: BufferGeometry;
  wood: BufferGeometry;
  decor: BufferGeometry;
  glass: BufferGeometry;
  /** Glowing with the daylight: clean panes of glass, the sky over an open roof. */
  sky: BufferGeometry;
  /** A beam of sun falling in (drawn added to the light). */
  beam: BufferGeometry;
  /** Vines and ivy of the abandoned places. */
  growth: BufferGeometry;
  /** Rippling light as under water (the sea hall). */
  caustic: BufferGeometry;
  /** A hall's painted world round its walls (museum/diorama.ts). */
  diorama: BufferGeometry;
  /** Unlit colours: the vestibule outside the way out. */
  outside: BufferGeometry;
  flames: BufferGeometry;
  torches: Torch[];
}

/** The rotunda's walls stand this high; the dome rises over them. */
export const ROTUNDA_WALL = 11;
const TORCH_Y = 3.4;

const empty = () => new BufferGeometry();

/**
 * From the valley's museum front (its own frame, +z out of the door) to the round hall's: the
 * vestibule behind the front door laid outside the way out (frontToMuseum in museumFront.ts).
 */
const FROM_FRONT_Z = -(ROTUNDA_R + WALL) - VESTIBULE + (MUSEUM_D / 2 - 4 - 0.45);
const FROM_FRONT = new Matrix4().makeRotationY(Math.PI).setPosition(0, -PODIUM, FROM_FRONT_Z);
const fromFront = (p: Part): Part => {
  const [x, y, z] = p.position;
  return { ...p, position: [-x, y - PODIUM, -z + FROM_FRONT_Z] };
};
const merged = (parts: Part[]) => (parts.length > 0 ? mergeParts(parts) : empty());

/**
 * A round wall (seen from inside) from angle a0 to a1 round (cx, cz): its face at radius r,
 * `thick` behind it, in straight pieces about a metre long.
 */
function arcWall(
  parts: Part[],
  cx: number,
  cz: number,
  r: number,
  a0: number,
  a1: number,
  high: number,
  thick: number,
  tone = STONE,
) {
  const n = Math.max(1, Math.ceil(((a1 - a0) * r) / 1.1));
  const step = (a1 - a0) / n;
  const len = 2 * r * Math.sin(step / 2) + 0.08;
  for (let i = 0; i < n; i++) {
    const mid = a0 + step * (i + 0.5);
    // On the face, looking in (towards the middle).
    const f: Frame = { x: cx + Math.sin(mid) * r, z: cz + Math.cos(mid) * r, a: mid + Math.PI };
    const [sx, sz] = inFrame(f, -len / 2, 0);
    wallRun(parts, { x: sx, z: sz, a: f.a }, len, high, thick, tone);
  }
}

/** A frame on a round wall's face at angle a, looking in. */
const onArc = (cx: number, cz: number, r: number, a: number): Frame => ({
  x: cx + Math.sin(a) * r,
  z: cz + Math.cos(a) * r,
  a: a + Math.PI,
});

const flatDisc = (r: number) =>
  once(`disc${r}`, () => new CircleGeometry(r, 96).rotateX(-Math.PI / 2));

const built = new Map<string, SpaceGeometry>();

/** The rotunda with the halls in `open` repaired (built once per set, kept). */
export function rotundaGeometry(plan: MuseumPlan, open: readonly HallId[]): SpaceGeometry {
  const key = `rot:${[...open].sort().join(',')}`;
  const known = built.get(key);
  if (known) return known;
  const R = plan.rotunda.r;
  const stone: Part[] = [];
  const ceiling: Part[] = [];
  const bronze: Part[] = [];
  const wood: Part[] = [];
  const decor: Part[] = [];
  const floor: Part[] = [
    { geometry: flatDisc(R + WALL + 0.3), position: [0, 0, 0], color: '#ffffff' },
  ];
  const torches: Torch[] = [];
  const glass: Part[] = [];
  const sky: Part[] = [];
  const columns: Vector3[] = [];
  // How far the museum is repaired: the round hall comes alive with it.
  const opened = open.filter((h) => h !== 'entrance').length / 10;
  const doors = [...plan.rotunda.doors].sort((a, b) => a.angle - b.angle);
  const half = Math.atan(DOOR / 2 / (R + WALL / 2));
  doors.forEach((d, i) => {
    const next = doors[(i + 1) % doors.length];
    if (!next) return;
    const a1 = next.angle + (i === doors.length - 1 ? Math.PI * 2 : 0);
    arcWall(stone, 0, 0, R, d.angle + half, a1 - half, ROTUNDA_WALL, WALL);
    // A column between every two doors, and a plant by every other one.
    const mid = (d.angle + a1) / 2;
    // (up to the balcony it carries)
    column(stone, Math.sin(mid) * (R - 1.8), Math.cos(mid) * (R - 1.8), BALCONY_Y - 0.3, 0.6);
    columns.push(new Vector3(Math.sin(mid) * (R - 1.8), 0, Math.cos(mid) * (R - 1.8)));
    if (i % 2 === 1) plant(decor, Math.sin(mid) * (R - 3.6), Math.cos(mid) * (R - 3.6), mid);
  });
  for (const d of doors) {
    const mid: Frame = {
      ...(() => {
        const p = roomToRotunda(d.angle, { x: 0, z: -WALL / 2 });
        return { x: p.x, z: p.z };
      })(),
      a: d.angle,
    };
    doorway(stone, mid, DOOR, DOOR_HIGH, ROTUNDA_WALL, WALL);
    const face = onArc(0, 0, R, d.angle);
    const picture = d.to === 'exit' ? undefined : HALL_PICTURE[d.to];
    // Over a repaired hall's door its picture shines in bronze; over a closed one, old stone.
    if (d.to !== 'exit')
      relief(open.includes(d.to) ? bronze : stone, face, DOOR_HIGH + 0.6, picture);
    // Torches by the halls' doors (the way out has the daylight of the vestibule).
    if (d.to !== 'exit')
      for (const s of [-1, 1]) {
        const a = d.angle + (s * (DOOR / 2 + 1.5)) / R;
        torches.push(torch(decor, onArc(0, 0, R, a), TORCH_Y));
      }
    const sill = roomToRotunda(d.angle, { x: 0, z: -WALL / 2 });
    floor.push({
      size: [DOOR + 0.4, 0.2, WALL + 0.6],
      position: [sill.x, -0.1, sill.z],
      rotation: [0, d.angle, 0],
      color: '#ffffff',
    });
    if (d.to !== 'exit' && !open.includes(d.to)) {
      const f = roomToRotunda(d.angle, { x: 0, z: -WALL / 2 + 0.6 });
      rubble(stone, { x: f.x, z: f.z, a: d.angle }, DOOR, d.to.length + Math.round(d.angle * 10));
    }
  }
  // The balcony round the wall, the glass dome over it (the more halls are repaired, the more
  // of its panes are clean) with its eye open to the sky, and the ring round the eye.
  balcony(stone, bronze, R);
  const domeR = R + 0.5;
  const eye = 2.6;
  glassDome(ceiling, sky, bronze, domeR, ROTUNDA_WALL, eye, 6 + Math.round(42 * opened));
  const top = ROTUNDA_WALL + Math.sqrt(domeR * domeR - eye * eye);
  stone.push({
    geometry: once('rot-eye', () => new CylinderGeometry(2.9, 2.9, 0.6, 48, 1, true)),
    position: [0, top + 0.2, 0],
    color: STONE_DARK,
  });
  // The front door at the end of the vestibule outside the way out, as in the valley.
  stone.push(...frontDoorParts(MUSEUM_D).map(fromFront));
  // In the middle the fountain with the plinth (the bronze T-rex stands on it), the mosaic
  // round it; by the way in the benches and the tools' table.
  fountain(stone, decor, bronze, glass);
  mosaic(decor);
  for (const s of [-1, 1]) {
    const a = Math.PI + s * 0.95;
    bench(wood, bronze, {
      x: Math.sin(a) * (R - 3.2),
      z: Math.cos(a) * (R - 3.2),
      a: a + Math.PI / 2,
    });
  }
  const g: SpaceGeometry = {
    floor: merged(floor),
    stone: merged(stone),
    ceiling: merged(ceiling),
    bronze: merged(bronze),
    wood: merged(wood),
    decor: merged(decor),
    glass: merged(glass),
    sky: merged(sky),
    beam: eyeBeam(top, eye),
    growth: rotundaVines(R, columns, 1 - opened),
    diorama: empty(),
    caustic: empty(),
    // Out of the way out: the same vestibule as behind the front door in the valley.
    outside: vestibuleGeometry(MUSEUM_D).clone().applyMatrix4(FROM_FRONT),
    flames: flameGeometry(torches),
    torches,
  };
  built.set(key, g);
  return g;
}

/** A hall, in its own frame (its doorway at the origin, the hall along +z). */
export function roomGeometry(room: Room): SpaceGeometry {
  const key = `room:${room.id}`;
  const known = built.get(key);
  if (known) return known;
  const stone: Part[] = [];
  const ceiling: Part[] = [];
  const bronze: Part[] = [];
  const wood: Part[] = [];
  const decor: Part[] = [];
  const glass: Part[] = [];
  const floor: Part[] = [];
  const torches: Torch[] = [];
  const sky: Part[] = [];
  const theme = themeOf(room.id);
  const H = room.height;
  const passH = DOOR_HIGH + 0.8;
  /** Torches of the hall itself (the passage keeps its two): all, every other, or none. */
  let nth = 0;
  const hallTorch = (f: Frame) => {
    const keep = theme.torches === 'all' || (theme.torches === 'few' && nth % 2 === 0);
    nth++;
    if (keep) torches.push(torch(decor, f, TORCH_Y));
  };
  // The back of the rotunda's doorway (the same arch, seen from the passage).
  doorway(stone, { x: 0, z: -WALL / 2, a: 0 }, DOOR, DOOR_HIGH, passH + 0.4, WALL);
  for (const s of [-1, 1])
    stone.push(
      boxIn(
        { x: 0, z: 0, a: 0 },
        [2, passH + 0.4, WALL],
        s * (DOOR / 2 + 1),
        (passH + 0.4) / 2,
        -WALL / 2,
        STONE,
      ),
    );
  // The passage: its two walls, the low vault, the floor, a torch on each side.
  for (const s of [-1, 1]) {
    const f: Frame =
      s < 0
        ? { x: -DOOR / 2, z: PASSAGE + 0.6, a: Math.PI / 2 }
        : { x: DOOR / 2, z: -0.05, a: -Math.PI / 2 };
    wallRun(stone, f, PASSAGE + 0.65, passH, WALL);
    torches.push(
      torch(decor, { x: (s * DOOR) / 2, z: PASSAGE / 2, a: (-s * Math.PI) / 2 }, TORCH_Y),
    );
  }
  ceiling.push(
    boxIn(
      { x: 0, z: 0, a: 0 },
      [DOOR + 2 * WALL, 0.5, PASSAGE + 0.6],
      0,
      passH + 0.25,
      PASSAGE / 2,
      STONE_WARM,
    ),
  );
  floor.push(
    boxIn({ x: 0, z: 0, a: 0 }, [DOOR + 0.4, 0.2, PASSAGE + 2], 0, -0.1, PASSAGE / 2, '#ffffff'),
  );

  const fl = room.floor;
  if (fl.kind === 'disc') {
    const gap = Math.atan(DOOR / 2 / fl.r) + 0.01;
    arcWall(stone, fl.x, fl.z, fl.r, Math.PI + gap, Math.PI * 3 - gap, H, WALL, theme.wall);
    floor.push({ geometry: flatDisc(fl.r + WALL), position: [fl.x, 0, fl.z], color: theme.floor });
    ceiling.push({
      geometry: once(`lid${fl.r}`, () => new CylinderGeometry(fl.r + WALL, fl.r + WALL, 0.5, 96)),
      position: [fl.x, H + 0.25, fl.z],
      color: theme.ceiling,
    });
    // Over the passage where it meets the round wall, the wall goes on above the doorway.
    stone.push(
      boxIn(
        { x: 0, z: 0, a: 0 },
        [DOOR + 0.4, H - passH, WALL],
        0,
        (H + passH) / 2,
        fl.z - fl.r - WALL / 2 + 0.3,
        STONE,
      ),
    );
    const n = Math.max(4, Math.floor((Math.PI * 2 * fl.r) / 9));
    for (let i = 0; i < n; i++) {
      const a = Math.PI + ((i + 0.5) / n) * Math.PI * 2;
      if (Math.abs(Math.sin((a - Math.PI) / 2)) < 0.2) continue;
      hallTorch(onArc(fl.x, fl.z, fl.r, a));
    }
  } else {
    const minX = fl.x - fl.hx;
    const maxX = fl.x + fl.hx;
    const minZ = fl.z - fl.hz;
    const maxZ = fl.z + fl.hz;
    // The front wall with the passage's opening, the sides and the back.
    wallRun(stone, { x: minX, z: minZ, a: 0 }, -DOOR / 2 - minX, H, WALL, theme.wall);
    wallRun(stone, { x: DOOR / 2, z: minZ, a: 0 }, maxX - DOOR / 2, H, WALL, theme.wall);
    stone.push(
      boxIn(
        { x: 0, z: minZ, a: 0 },
        [DOOR + 0.4, H - passH, WALL],
        0,
        (H + passH) / 2,
        -WALL / 2,
        STONE,
      ),
    );
    wallRun(stone, { x: maxX, z: maxZ, a: Math.PI }, maxX - minX, H, WALL, theme.wall);
    wallRun(stone, { x: minX, z: maxZ, a: Math.PI / 2 }, maxZ - minZ, H, WALL, theme.wall);
    wallRun(stone, { x: maxX, z: minZ, a: -Math.PI / 2 }, maxZ - minZ, H, WALL, theme.wall);
    floor.push(
      boxIn(
        { x: 0, z: 0, a: 0 },
        [maxX - minX + 2 * WALL, 0.2, maxZ - minZ + 2 * WALL],
        fl.x,
        -0.1,
        fl.z,
        theme.floor,
      ),
    );
    ceiling.push(
      boxIn(
        { x: 0, z: 0, a: 0 },
        [maxX - minX + 2 * WALL, 0.5, maxZ - minZ + 2 * WALL],
        fl.x,
        H + 0.25,
        fl.z,
        theme.ceiling,
      ),
    );
    for (let z = minZ + 5; z < maxZ - 2; z += 8)
      for (const s of [-1, 1]) hallTorch({ x: s < 0 ? minX : maxX, z, a: (-s * Math.PI) / 2 });
    for (let x = minX + 5; x < maxX - 2; x += 9) hallTorch({ x, z: maxZ, a: Math.PI });
  }

  for (const p of room.pedestals) pedestal(p, stone, bronze, theme.pedestal);
  // Its own world: painted walls, rocks and plants, beams of light (museum/rooms/).
  const kit: RoomKit = {
    room,
    stone,
    ceiling,
    bronze,
    wood,
    decor,
    glass,
    sky,
    beams: [],
    caustic: [],
    torches,
    growth: new Mesher(),
    diorama: [],
    walls: wallsOf(room, 0.04),
    height: H,
  };
  dressRoom(kit);
  const scene = DIORAMA[room.id];
  for (const c of room.showcases) showcase(c, wood, glass, decor);
  if (room.id === 'fossils' && room.centre) ammonite(stone, room.centre.x, room.centre.z);
  if (room.id === 'expedition' && room.centre) {
    // The explorers' tent in the middle (a stand-in until the camp is furnished).
    const c = room.centre;
    decor.push(
      {
        geometry: once('tent', () => new CylinderGeometry(0.05, 2.9, 3.2, 4, 1)),
        position: [c.x, 1.6, c.z],
        rotation: [0, Math.PI / 4, 0],
        color: '#b39a68',
      },
      { size: [3.4, 0.08, 3.4], position: [c.x, 0.04, c.z], color: '#6a5a3a' },
    );
  }
  const g: SpaceGeometry = {
    floor: merged(floor),
    stone: merged(stone),
    ceiling: merged(ceiling),
    bronze: merged(bronze),
    wood: merged(wood),
    decor: merged(decor),
    glass: merged(glass),
    sky: merged(sky),
    beam: beamGeometry(kit.beams),
    caustic: merged(kit.caustic),
    growth: kit.growth.geometry(),
    diorama:
      scene && kit.diorama.length
        ? mergeGeometries(kit.diorama.map((d) => dioramaGeometry(scene, d.stretches, d.y0, d.y1)))
        : empty(),
    outside: empty(),
    flames: flameGeometry(torches),
    torches,
  };
  built.set(key, g);
  return g;
}

/**
 * What is seen through a doorway of the rotunda when the rotunda itself is seen from a hall:
 * a short passage going into the dark (in the door's frame, beyond the doorway).
 */
export function stubGeometry(): BufferGeometry {
  return once('door-stub', () => {
    const pos: number[] = [];
    const col: number[] = [];
    const w = DOOR / 2;
    const h = DOOR_HIGH + 0.8;
    const d = 5;
    const near = [0.24, 0.2, 0.16];
    const far = [0.02, 0.02, 0.02];
    const quad = (pts: number[][], cs: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(...(pts[i] ?? [0, 0, 0]));
        col.push(...(cs[i] ?? near));
      }
    };
    // Floor, two walls, the vault, and the dark at the end.
    quad(
      [
        [-w, 0, 0],
        [w, 0, 0],
        [w, 0, d],
        [-w, 0, d],
      ],
      [near, near, far, far],
    );
    quad(
      [
        [-w, 0, 0],
        [-w, 0, d],
        [-w, h, d],
        [-w, h, 0],
      ],
      [near, far, far, near],
    );
    quad(
      [
        [w, 0, d],
        [w, 0, 0],
        [w, h, 0],
        [w, h, d],
      ],
      [far, near, near, far],
    );
    quad(
      [
        [-w, h, 0],
        [-w, h, d],
        [w, h, d],
        [w, h, 0],
      ],
      [near, far, far, near],
    );
    quad(
      [
        [-w, 0, d],
        [w, 0, d],
        [w, h, d],
        [-w, h, d],
      ],
      [far, far, far, far],
    );
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
  });
}

export { STONE };
