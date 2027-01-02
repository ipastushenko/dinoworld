import { useFrame } from '@react-three/fiber';
import { useMemo, type RefObject } from 'react';
import type { BufferGeometry } from 'three';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { useShadersFirst } from '@/components/three/shadersFirst';
import { beam, block, crystal } from '@/components/worldLook/build';
import {
  bake,
  cartGeometry,
  glowTexture,
  hillGeometry,
  insideGeometry,
  IRON,
  lanternCage,
  MOUTH_Z,
  ORE,
  ORE_BRIGHT,
  ROCK,
  ROCK_DEFAULT,
  TIMBER,
  TIMBER_DARK,
  veinGeometry,
} from '@/components/worldLook/mineShapes';
import { MINE_CART_OUT, MINE_VEINS, veinKey, type MineSite } from '@/game/world3d/mines';
import type { SimState } from '@/game/world3d/sim';
import { VEIN_REGROW } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { SCENE_OF } from './sceneOf';

/**
 * The mines in the valley (mines.ts): each a craggy hill of its place's rock with a timber-framed
 * mouth, a lantern over it, rails out to a cart full of ore and a heap of it; inside, the tunnel
 * and the hall with their lanterns baked into the colours (dark whatever the sun does), and the
 * veins, a dug one gone until it grows back. The shapes are made once per kind of rock and
 * shared; a mine is drawn only near the hero, its inside and veins only nearer still.
 */

/** A mine's outside is drawn this near; its inside, lanterns and veins nearer. */
const SEEN = 420;
const INSIDE = 70;

interface Kit {
  hill: BufferGeometry;
  outside: BufferGeometry;
  inside: BufferGeometry;
  veins: BufferGeometry[];
  lanterns: Vector3[];
}

const kits = new Map<string, Kit>();

function kitOf(biomeKey: keyof typeof ROCK | 'other'): Kit {
  const known = kits.get(biomeKey);
  if (known) return known;
  const colors: [RGB, RGB, RGB] =
    (biomeKey === 'other' ? undefined : ROCK[biomeKey]) ?? ROCK_DEFAULT;
  const seed = biomeKey.length * 1.3;
  const inside = insideGeometry(colors, seed, false);
  // The hall's cart, lit like the rest inside, goes into the inside's one shape.
  const cb = new Builder();
  cartGeometry(cb, inside.cart, inside.cartYaw, true, false);
  bake(cb, inside.lanterns, 0);
  const cages = new Builder();
  for (const l of inside.lanterns) lanternCage(cages, l.p);
  bake(cages, inside.lanterns, 0);
  const insideAll = mergeGeometries([inside.geometry, cb.geometry(false), cages.geometry(false)]);

  const ob = new Builder();
  const fz = MOUTH_Z;
  beam(ob, new Vector3(-2, -0.2, fz), new Vector3(-1.9, 3.5, fz), 0.2, TIMBER);
  beam(ob, new Vector3(2, -0.2, fz), new Vector3(1.9, 3.5, fz), 0.2, TIMBER);
  beam(ob, new Vector3(-2.6, 3.55, fz), new Vector3(2.6, 3.55, fz), 0.24, TIMBER_DARK);
  beam(ob, new Vector3(-1.2, 3.3, fz + 0.05), new Vector3(-2.6, 1.9, fz + 0.05), 0.1, TIMBER_DARK);
  lanternCage(ob, new Vector3(0, 3.0, fz + 0.45));
  beam(
    ob,
    new Vector3(0, 3.55, fz + 0.2),
    new Vector3(0, 3.42, fz + 0.45),
    0.02,
    [0.15, 0.15, 0.16],
  );
  for (let z = fz; z < 9; z += 0.7)
    beam(ob, new Vector3(-0.7, 0.06, z), new Vector3(0.7, 0.06, z), 0.07, TIMBER_DARK);
  for (const s of [-0.45, 0.45])
    beam(ob, new Vector3(s, 0.14, fz - 0.5), new Vector3(s, 0.14, 9.2), 0.035, IRON);
  cartGeometry(ob, new Vector3(MINE_CART_OUT.x, 0, MINE_CART_OUT.z), 0, true, true);
  for (let k = 0; k < 14; k++)
    crystal(
      ob,
      new Vector3(
        2.4 + (hash2(k, 1, 8) - 0.5) * 1.4,
        0.1 + hash2(k, 2, 8) * 0.25,
        6 + (hash2(k, 3, 8) - 0.5) * 1.2,
      ),
      new Vector3(hash2(k, 4, 8) - 0.5, 1, hash2(k, 5, 8) - 0.5),
      0.22 + hash2(k, 6, 8) * 0.12,
      k % 5 === 0 ? ORE_BRIGHT : ORE,
      k,
    );
  beam(ob, new Vector3(-3.2, 0, 4), new Vector3(-3.2, 1.8, 4), 0.07, TIMBER);
  block(ob, -3.2, 1.6, 4.05, 1.1, 0.45, 0.06, [0.62, 0.46, 0.3], 0);

  const kit: Kit = {
    hill: hillGeometry(colors, seed),
    outside: ob.geometry(false),
    inside: insideAll,
    veins: MINE_VEINS.map((v) => veinGeometry(v, inside.lanterns)),
    lanterns: [...inside.lanterns.map((l) => l.p.clone()), new Vector3(0, 3.0, fz + 0.45)],
  };
  kits.set(biomeKey, kit);
  return kit;
}

let shared: {
  rock: ReturnType<typeof plantMaterial>;
  wood: ReturnType<typeof plantMaterial>;
  dark: MeshBasicMaterial;
  core: MeshBasicMaterial;
  coreGeo: BoxGeometry;
  halo: SpriteMaterial;
} | null = null;

function materials() {
  if (shared) return shared;
  // The hill thins out between the camera and the explorer, like the trees (see plantMaterial).
  const rock = plantMaterial({
    key: 'game-mine-rock',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
    see: true,
  });
  rock.look.value.set(5000, 1, 0, 1);
  const wood = plantMaterial({ key: 'game-mine-wood', wind: 0, windHeight: 1, canopy: false });
  wood.look.value.set(5000, 1, 0, 1);
  shared = {
    rock,
    wood,
    dark: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
    core: new MeshBasicMaterial({ color: new Color(2.4, 1.7, 0.9), toneMapped: false }),
    coreGeo: new BoxGeometry(0.12, 0.22, 0.12),
    halo: new SpriteMaterial({
      map: glowTexture(),
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  };
  return shared;
}

interface Built {
  mine: MineSite;
  root: Group;
  inner: Group;
  veins: Mesh[];
}

function build(mine: MineSite): Built {
  const scene = SCENE_OF[mine.biome];
  const kit = kitOf(scene in ROCK ? scene : 'other');
  const m = materials();
  const root = new Group();
  root.name = `mine-${mine.id}`;
  root.position.set(mine.x, mine.floor, mine.z);
  root.rotation.y = mine.angle;
  const hill = new Mesh(kit.hill, m.rock.material);
  hill.name = 'mine-hill';
  hill.castShadow = true;
  hill.receiveShadow = true;
  const outside = new Mesh(kit.outside, m.wood.material);
  outside.name = 'mine-outside';
  root.add(hill, outside);
  // The lantern at the mouth shines by day and night.
  const mouth = kit.lanterns[kit.lanterns.length - 1];
  if (mouth) {
    const c = new Mesh(m.coreGeo, m.core);
    c.position.copy(mouth);
    const s = new Sprite(m.halo);
    s.position.copy(mouth);
    s.scale.setScalar(1.6);
    root.add(c, s);
  }
  const inner = new Group();
  const tunnel = new Mesh(kit.inside, m.dark);
  tunnel.name = 'mine-tunnel';
  inner.add(tunnel);
  for (const p of kit.lanterns.slice(0, -1)) {
    const c = new Mesh(m.coreGeo, m.core);
    c.position.copy(p);
    const s = new Sprite(m.halo);
    s.position.copy(p);
    s.scale.setScalar(1.6);
    inner.add(c, s);
  }
  const veins = MINE_VEINS.map((v, k) => {
    const mesh = new Mesh(kit.veins[k], m.dark);
    mesh.name = 'mine-vein';
    mesh.position.set(v.x, v.y, v.z);
    inner.add(mesh);
    return mesh;
  });
  root.add(inner);
  return { mine, root, inner, veins };
}

function frame(list: readonly Built[], sim: SimState | null, cam: Vector3): void {
  const mined = sim?.mined ?? {};
  const now = sim?.time ?? 0;
  for (const b of list) {
    const d = Math.hypot(cam.x - b.mine.x, cam.z - b.mine.z);
    b.root.visible = d < SEEN;
    b.inner.visible = d < INSIDE;
    if (!b.inner.visible) continue;
    b.veins.forEach((v, k) => {
      const at = mined[veinKey(b.mine.id, k)];
      v.visible = at === undefined || now - at >= VEIN_REGROW;
    });
  }
}

/** Every mine of the world, built at the start (shapes shared per rock), drawn when near. */
export function GameMines({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  // One memo: a second group made from the same list would take its mines away (a mesh has
  // one parent), and React may run a memo twice.
  const { list, group } = useMemo(() => {
    const built = world.mines.map(build);
    const g = new Group();
    g.name = 'gfx-mines';
    for (const b of built) g.add(b.root);
    return { list: built, group: g };
  }, [world]);
  useShadersFirst(useMemo(() => ({ current: group }), [group]));
  useFrame(({ camera }) => {
    frame(list, simRef.current, camera.position);
  });
  return <primitive object={group} />;
}
