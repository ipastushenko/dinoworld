import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';

import { hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder } from '@/components/jungle/plantShapes';
import { MINE_CART_OUT } from '@/game/world3d/mines';

import type { SoundScape } from '../biomes/sound';
import type { BiomeId } from '../biomes/world';

import { beam, block, crystal } from './build';
import {
  bake,
  cartGeometry,
  glowTexture,
  insideGeometry,
  IRON,
  lanternCage,
  MOUTH_Z,
  ORE,
  ORE_BRIGHT,
  pickGeometry,
  ROCK,
  ROCK_DEFAULT,
  TIMBER,
  TIMBER_DARK,
  hillGeometry,
} from './mineShapes';
import { show } from './show';
import { pickSound, splitSound } from './sounds';
import { MINE_END } from './things';

/**
 * A mine in a rock: outside, a craggy hill with a mouth framed in timber, a lantern over it,
 * rails coming out to a cart full of ore and a pile of it. Inside, a tunnel with a bend, held up
 * by timber frames, lit by lanterns, to a hall with veins of ore in its walls; a pickaxe digs one
 * vein out (sparks and grit), the lump of ore flies into the cart, and over a day the vein grows
 * back. The inside is lit only by its lanterns (baked into its colours) and a little daylight at
 * the mouth: one unlit draw, so it stays dark whatever the sun does outside.
 */

const HITS = [0.5, 1.3, 2.1, 2.9];
const STRIKE = 0.12;
const FLY = [3.15, 3.8] as const;
const REGROW = [5, 11] as const;

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

interface Made {
  root: Group;
  pick: Group;
  vein: Mesh;
  cartOre: Mesh;
  flying: InstancedMesh;
  lump: Mesh;
  veinAt: Vector3;
  cartAt: Vector3;
  dispose: () => void;
}

const dummy = new Object3D();

function make(biome: BiomeId): Made {
  const colors = ROCK[biome] ?? ROCK_DEFAULT;
  const seed = biome.length * 1.3;
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];

  // Outside: the hill, the timber frame, rails and a full cart, the ore pile, the lantern's cage.
  const rock = plantMaterial({
    key: 'look-mine-rock',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  rock.look.value.set(5000, 1, 0, 1);
  const hill = hillGeometry(colors, seed);
  geos.push(hill);
  mats.push(rock.material);
  root.add(new Mesh(hill, rock.material));

  const wood = plantMaterial({ key: 'look-mine-wood', wind: 0, windHeight: 1, canopy: false });
  wood.look.value.set(5000, 1, 0, 1);
  mats.push(wood.material);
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
  // Rails out of the mouth to the cart.
  for (let z = fz; z < 9; z += 0.7) {
    beam(ob, new Vector3(-0.7, 0.06, z), new Vector3(0.7, 0.06, z), 0.07, TIMBER_DARK);
  }
  for (const s of [-0.45, 0.45])
    beam(ob, new Vector3(s, 0.14, fz - 0.5), new Vector3(s, 0.14, 9.2), 0.035, IRON);
  cartGeometry(ob, new Vector3(MINE_CART_OUT.x, 0, MINE_CART_OUT.z), 0, true, true);
  // A heap of ore by the rails, and a sign post of timber.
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
  const outside = ob.geometry(false);
  geos.push(outside);
  root.add(new Mesh(outside, wood.material));

  // Inside: one unlit shape with its light baked in.
  const inside = insideGeometry(colors, seed);
  geos.push(inside.geometry);
  const dark = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  mats.push(dark);
  root.add(new Mesh(inside.geometry, dark));

  // The lanterns' cores and halos (inside and the one at the mouth).
  const glowTex = glowTexture();
  const halo = new SpriteMaterial({
    map: glowTex,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const core = new MeshBasicMaterial({ color: new Color(2.4, 1.7, 0.9), toneMapped: false });
  const coreGeo = new BoxGeometry(0.12, 0.22, 0.12);
  mats.push(halo, core);
  geos.push(coreGeo);
  const cages = new Builder();
  for (const l of [...inside.lanterns, { p: new Vector3(0, 3.0, fz + 0.45) }]) {
    const m = new Mesh(coreGeo, core);
    m.position.copy(l.p);
    root.add(m);
    const s = new Sprite(halo);
    s.position.copy(l.p);
    s.scale.setScalar(1.6);
    root.add(s);
    if (l.p.z < fz) lanternCage(cages, l.p);
  }
  const cageGeo = cages.geometry(false);
  geos.push(cageGeo);
  const cageMat = new MeshBasicMaterial({ vertexColors: true });
  mats.push(cageMat);
  root.add(new Mesh(cageGeo, cageMat));

  // The cart in the hall (unlit like the rest inside) and its growing heap of ore.
  const cb = new Builder();
  cartGeometry(cb, inside.cart, inside.cartYaw, false, false);
  bake(cb, inside.lanterns, 0);
  const cartGeo = cb.geometry(false);
  geos.push(cartGeo);
  root.add(new Mesh(cartGeo, dark));
  const oreB = new Builder();
  for (let k = 0; k < 9; k++)
    crystal(
      oreB,
      new Vector3(
        (hash2(k, 1, 3) - 0.5) * 0.8,
        0.95 + hash2(k, 2, 3) * 0.12,
        (hash2(k, 3, 3) - 0.5) * 1.2,
      ),
      new Vector3(hash2(k, 5, 3) - 0.5, 0.6, hash2(k, 6, 3) - 0.5),
      0.16 + hash2(k, 4, 3) * 0.08,
      k % 4 === 0 ? ORE_BRIGHT : ORE,
      k,
    );
  bake(
    oreB,
    inside.lanterns.map((l) => ({ p: l.p.clone().sub(inside.cart) })),
    0,
  );
  const cartOreGeo = oreB.geometry(false);
  geos.push(cartOreGeo);
  const cartOre = new Mesh(cartOreGeo, dark);
  cartOre.position.copy(inside.cart);
  cartOre.rotation.y = inside.cartYaw;
  root.add(cartOre);

  // The vein that is dug: its own shape, so it can shrink and grow back.
  const vb = new Builder();
  for (let k = 0; k < 8; k++) {
    const o = new Vector3(
      (hash2(k, 1, 11) - 0.5) * 0.9,
      (hash2(k, 2, 11) - 0.5) * 0.7,
      (hash2(k, 3, 11) - 0.5) * 0.3,
    );
    crystal(
      vb,
      o,
      inside.vein.out.clone().add(o),
      0.38 + hash2(k, 4, 11) * 0.22,
      k % 3 === 0 ? ORE_BRIGHT : ORE,
      k,
    );
  }
  bake(
    vb,
    inside.lanterns.map((l) => ({ p: l.p.clone().sub(inside.vein.at) })),
    0,
  );
  const veinGeo = vb.geometry(false);
  geos.push(veinGeo);
  const vein = new Mesh(veinGeo, dark);
  vein.position.copy(inside.vein.at);
  root.add(vein);
  const lump = new Mesh(veinGeo, dark);
  lump.scale.setScalar(0.0001);
  root.add(lump);

  // The pickaxe, held over the vein.
  const pickGeo = pickGeometry();
  geos.push(pickGeo);
  const pickMat = new MeshBasicMaterial({ vertexColors: true });
  mats.push(pickMat);
  const pickMesh = new Mesh(pickGeo, pickMat);
  const pick = new Group();
  pick.add(pickMesh);
  pick.position.copy(inside.vein.at).addScaledVector(inside.vein.out, 1.05).setY(2.0);
  pick.rotation.order = 'YXZ';
  pick.rotation.y = Math.atan2(inside.vein.out.x, inside.vein.out.z);
  root.add(pick);

  // Sparks and grit.
  const bitGeo = new BoxGeometry(1, 1, 1);
  const bitMat = new MeshBasicMaterial({ color: new Color(1, 1, 1), toneMapped: false });
  geos.push(bitGeo);
  mats.push(bitMat);
  const flying = new InstancedMesh(bitGeo, bitMat, HITS.length * 14);
  flying.frustumCulled = false;
  for (let i = 0; i < flying.count; i++) {
    const spark = i % 14 < 8;
    flying.setColorAt(
      i,
      spark
        ? new Color(3, 2, 0.8)
        : new Color(colors[1][0] * 0.5, colors[1][1] * 0.5, colors[1][2] * 0.5),
    );
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    flying.setMatrixAt(i, dummy.matrix);
  }
  root.add(flying);

  return {
    root,
    pick,
    vein,
    cartOre,
    flying,
    lump,
    veinAt: inside.vein.at.clone(),
    cartAt: inside.cart.clone(),
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      glowTex.dispose();
    },
  };
}

/** Everything of the show where it is at moment `t`; returns the label to show (0 none). */
function pose(m: Made, t: number, out: Vector3): number {
  // The pick: raised high, a fast blow down into the vein, a short stop, pulled back up.
  let swing = -1.1;
  for (const h of HITS) {
    const u = t - h;
    if (u >= 0 && u < 0.8)
      swing =
        u < STRIKE
          ? -1.1 + 1.75 * (u / STRIKE)
          : u < STRIKE + 0.12
            ? 0.65
            : 0.65 - 1.75 * ease((u - STRIKE - 0.12) / 0.56);
  }
  m.pick.rotation.x = swing;
  m.pick.scale.setScalar(t < 3.4 || t >= MINE_END ? 1 : 0.0001);
  // The vein: smaller after each blow; it grows back over the day.
  const blows = HITS.filter((h) => t >= h + STRIKE).length;
  const regrow = ease(clamp01((t - REGROW[0]) / (REGROW[1] - REGROW[0])));
  const vs = t >= REGROW[0] ? regrow : 1 - blows * 0.25;
  m.vein.scale.setScalar(Math.max(0.0001, vs));
  // The lump of ore: out of the wall, in an arc into the cart.
  const f = clamp01((t - FLY[0]) / (FLY[1] - FLY[0]));
  if (t >= FLY[0] && t < FLY[1]) {
    out.copy(m.veinAt).lerp(m.cartAt, f);
    out.y = m.veinAt.y + (1.2 - m.veinAt.y) * f + Math.sin(f * Math.PI) * 1.4;
    m.lump.position.copy(out);
    m.lump.scale.setScalar(0.5);
    m.lump.rotation.set(f * 6, f * 4, 0);
  } else m.lump.scale.setScalar(0.0001);
  // The cart's heap: grows when the lump lands.
  m.cartOre.scale.setScalar(Math.max(0.0001, t >= FLY[1] && t < MINE_END ? 1 : 0.55));

  // Sparks fly bright and fast, grit falls; all from the clock.
  for (let i = 0; i < m.flying.count; i++) {
    const h = HITS[Math.floor(i / 14)] ?? 0;
    const k = i % 14;
    const spark = k < 8;
    const age = t - h - STRIKE;
    const life = spark ? 0.45 : 0.9;
    if (age < 0 || age >= life) {
      dummy.scale.setScalar(0);
    } else {
      const a = hash2(i, 1, 21) * Math.PI * 2;
      const sp = spark ? 3 + hash2(i, 2, 21) * 3 : 1 + hash2(i, 3, 21);
      const vx = Math.cos(a) * sp * 0.6;
      const vz = Math.sin(a) * sp * 0.6;
      const vy = spark ? 1 + hash2(i, 4, 21) * 2 : 0.5;
      dummy.position.set(
        m.veinAt.x + vx * age,
        Math.max(0.05, m.veinAt.y + vy * age - 4.9 * age * age),
        m.veinAt.z + vz * age,
      );
      const s = spark ? 0.035 * (1 - age / life) : 0.06;
      dummy.scale.set(s, s, spark ? s * 3 : s);
      dummy.lookAt(m.veinAt);
    }
    dummy.updateMatrix();
    m.flying.setMatrixAt(i, dummy.matrix);
  }
  m.flying.instanceMatrix.needsUpdate = true;
  return t >= REGROW[0] && t < REGROW[1] ? 1 : 0;
}

export function MineShow({
  biome,
  at,
  sound,
}: {
  biome: BiomeId;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(biome), [biome]);
  const tmp = useMemo(() => new Vector3(), []);
  useEffect(
    () => () => {
      made.dispose();
    },
    [made],
  );

  useFrame((_, dt) => {
    const prev = show.t;
    if (show.playing) {
      show.t += Math.min(dt, 0.1);
      if (show.t >= MINE_END) {
        show.t = MINE_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    for (const h of HITS) if (crossed(h + STRIKE)) sound.play(pickSound, 1);
    if (crossed(FLY[1])) sound.play(splitSound, 0.7);
    show.label = pose(made, t, tmp);
  });

  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}
