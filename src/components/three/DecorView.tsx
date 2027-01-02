import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  CircleGeometry,
  DoubleSide,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { PLANT_DECOR } from '@/components/world/plantPlan';
import type { ChunkData, Decor, DecorKind } from '@/game/world3d/chunk';
import type { World } from '@/game/world3d/world';

import { Instances } from './Instances';
import { placement } from './placement';
import {
  ALPINE_BLOOMS,
  ALPINE_STEMS,
  BIG_LEAF,
  BOULDERS,
  DRY_BUSH,
  FERN,
  FLOWER_BLOOM,
  FLOWER_STEM,
  LIANA,
  MOSS,
  RIPPLE,
  SCREE,
  TUMBLEWEED,
} from './plantShapes';
import { windPatch } from './seeThrough';
import { hash } from './util';

function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
}

const mat = (color: string, extra: Partial<MeshStandardMaterial> = {}) =>
  Object.assign(
    new MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, vertexColors: false }),
    extra,
  );

/** A clump of reeds with brown cattails. */
const REED = merged(
  [-0.18, 0, 0.2, 0.05, -0.12].flatMap((dx, k) => {
    const dz = [0.1, -0.2, 0.05, 0.22, -0.05][k] ?? 0;
    const h = 1.1 + k * 0.12;
    return [
      new CylinderGeometry(0.025, 0.035, h, 4).translate(dx, h / 2, dz),
      new CylinderGeometry(0.06, 0.06, 0.28, 5).translate(dx, h - 0.1, dz),
    ];
  }),
);
/** A flat swamp puddle (lily pads are drawn on it separately). */
const PUDDLE = new CircleGeometry(1.4, 10).rotateX(-Math.PI / 2).translate(0, 0.06, 0);
const LILY = merged([
  new CircleGeometry(0.22, 7).rotateX(-Math.PI / 2).translate(0.5, 0.08, 0.2),
  new CircleGeometry(0.18, 7).rotateX(-Math.PI / 2).translate(-0.4, 0.08, -0.3),
  new CircleGeometry(0.15, 7).rotateX(-Math.PI / 2).translate(0.1, 0.08, -0.6),
]);
/** A soft heap of snow, and a sand dune. */
const DRIFT = new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.45, 1.1);
const DUNE = new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(4.5, 0.9, 2.6);
/** A black rock with glowing cracks around its foot. */
const LAVA_ROCK = new DodecahedronGeometry(0.6, 0).scale(1, 0.7, 1).translate(0, 0.3, 0);
const LAVA_GLOW = new CircleGeometry(0.9, 7).rotateX(-Math.PI / 2).translate(0, 0.04, 0);
/** A smoking crack in the ground. */
const VENT = merged([
  new ConeGeometry(1.1, 0.5, 8, 1, true).translate(0, 0.25, 0),
  new CircleGeometry(0.45, 8).rotateX(-Math.PI / 2).translate(0, 0.42, 0),
]);
/** An old dinosaur skeleton: a spine, ribs and a skull. */
const SKELETON = merged([
  new CylinderGeometry(0.12, 0.12, 5, 6).rotateZ(Math.PI / 2).translate(0, 0.9, 0),
  ...[-1.5, -0.9, -0.3, 0.3, 0.9].map((x) =>
    new TorusGeometry(0.9, 0.07, 4, 10, Math.PI).rotateY(Math.PI / 2).translate(x, 0, 0),
  ),
  new SphereGeometry(0.55, 7, 5).scale(1.4, 0.8, 0.8).translate(3, 0.8, 0),
  new ConeGeometry(0.1, 1.5, 5).rotateZ(Math.PI / 2).translate(-3.2, 0.7, 0),
]);

/** An old jeep lying on its side, wheels in the air. */
const JEEP = merged([
  new BoxGeometry(3.4, 1.5, 0.9).translate(0, 0.75, 0.45),
  new BoxGeometry(1.4, 1.2, 0.7).translate(-0.4, 0.6, 1.25),
]);
const JEEP_WHEELS = merged(
  [-1.1, 1.1].flatMap((x) => [
    new CylinderGeometry(0.45, 0.45, 0.32, 10).rotateX(Math.PI / 2).translate(x, 0.25, -0.1),
    new CylinderGeometry(0.45, 0.45, 0.32, 10).rotateX(Math.PI / 2).translate(x, 1.25, -0.1),
  ]),
);
/** A broken old helicopter: body, tail, a bent rotor and skids. */
const WRECK = merged([
  new SphereGeometry(1.2, 10, 7).scale(1.4, 0.9, 0.9).translate(0, 1.0, 0),
  new CylinderGeometry(0.18, 0.32, 3.4, 6).rotateZ(Math.PI / 2 - 0.08).translate(-2.9, 1.3, 0),
  new BoxGeometry(0.1, 0.9, 0.5).translate(-4.5, 1.6, 0),
  new BoxGeometry(4.2, 0.06, 0.22).rotateY(0.5).rotateZ(-0.12).translate(0.1, 2.15, 0),
  new BoxGeometry(2.8, 0.06, 0.22).rotateY(-1.2).rotateZ(0.2).translate(0.1, 1.95, 0),
  new BoxGeometry(2.8, 0.08, 0.1).translate(0, 0.08, 0.7),
  new BoxGeometry(2.8, 0.08, 0.1).rotateX(0.3).translate(0, 0.12, -0.75),
]);
const WRECK_GLASS = new SphereGeometry(0.75, 8, 6, 0, Math.PI)
  .scale(0.9, 0.8, 1)
  .rotateY(-Math.PI / 2)
  .translate(1.05, 1.25, 0);

const M = {
  reed: mat('#7a8a3a'),
  puddle: mat('#3d5a3a', { roughness: 0.2, transparent: true, opacity: 0.85 }),
  lily: mat('#5aa040'),
  drift: mat('#f5f9fc', { roughness: 0.6 }),
  dune: mat('#e3c587'),
  lavaRock: mat('#2a2522'),
  lavaGlow: mat('#ff6a1a', { emissive: new Color('#ff4a00'), emissiveIntensity: 1.6 }),
  vent: mat('#3a332f'),
  bone: mat('#ece4d0'),
  jeep: mat('#5f6b3a'),
  tyre: mat('#222222'),
  wreck: mat('#7d8670'),
  glass: mat('#5a7a8a', { roughness: 0.2 }),
  smoke: mat('#8a8580', { transparent: true, opacity: 0.45, depthWrite: false }),
};

const WHITE = new Color('#ffffff');

const leafy = (color: string, wind: number) => {
  const m = mat(color, { side: DoubleSide });
  m.onBeforeCompile = windPatch(wind);
  return m;
};
const P = {
  fern: leafy('#3f8a2c', 0.08),
  bigLeaf: leafy('#2e7a2a', 0.05),
  stem: leafy('#3e7f2e', 0.15),
  bloom: leafy('#ffffff', 0.15),
  liana: leafy('#4b7a2c', 0.03),
  boulder: mat('#8f9188'),
  scree: mat('#9a9a90'),
  moss: mat('#5f8d38'),
  dryBush: mat('#8a6a42'),
  tumbleweed: mat('#a8834f'),
  ripple: mat('#cfa968'),
};
const palette = (list: string[]) => list.map((c) => new Color(c));
const JUNGLE_BLOOMS = palette(['#ff4f7b', '#ffb020', '#c44dff', '#ff6a3d', '#ff2f5a']);
const ALPINE_COLORS = palette(['#b78cff', '#ffffff', '#6fa8ff', '#ffe066', '#ff9fd0']);
const STONE_TONES = palette(['#ffffff', '#e8e4dc', '#d6d8d2', '#f2efe6']);

interface Shape {
  kind: DecorKind;
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  /** Instance colours to pick from (the material colour is multiplied by them). */
  colors?: Color[];
  shadow?: boolean;
}

const SHAPES: Shape[] = [
  { kind: 'reed', geometry: REED, material: M.reed },
  { kind: 'puddle', geometry: PUDDLE, material: M.puddle },
  { kind: 'puddle', geometry: LILY, material: M.lily },
  { kind: 'drift', geometry: DRIFT, material: M.drift },
  { kind: 'dune', geometry: DUNE, material: M.dune },
  { kind: 'lavaRock', geometry: LAVA_ROCK, material: M.lavaRock },
  { kind: 'lavaRock', geometry: LAVA_GLOW, material: M.lavaGlow },
  { kind: 'vent', geometry: VENT, material: M.vent },
  { kind: 'vent', geometry: LAVA_GLOW, material: M.lavaGlow },
  { kind: 'skeleton', geometry: SKELETON, material: M.bone },
  { kind: 'jeep', geometry: JEEP, material: M.jeep },
  { kind: 'jeep', geometry: JEEP_WHEELS, material: M.tyre },
  { kind: 'wreck', geometry: WRECK, material: M.wreck },
  { kind: 'wreck', geometry: WRECK_GLASS, material: M.glass },
  { kind: 'liana', geometry: LIANA, material: P.liana, shadow: false },
  { kind: 'fern', geometry: FERN, material: P.fern, shadow: false },
  { kind: 'bigLeaf', geometry: BIG_LEAF, material: P.bigLeaf },
  { kind: 'jungleFlower', geometry: FLOWER_STEM, material: P.stem, shadow: false },
  {
    kind: 'jungleFlower',
    geometry: FLOWER_BLOOM,
    material: P.bloom,
    colors: JUNGLE_BLOOMS,
    shadow: false,
  },
  { kind: 'boulders', geometry: BOULDERS, material: P.boulder, colors: STONE_TONES },
  { kind: 'scree', geometry: SCREE, material: P.scree, colors: STONE_TONES, shadow: false },
  { kind: 'moss', geometry: MOSS, material: P.moss, shadow: false },
  { kind: 'alpineFlower', geometry: ALPINE_STEMS, material: P.stem, shadow: false },
  {
    kind: 'alpineFlower',
    geometry: ALPINE_BLOOMS,
    material: P.bloom,
    colors: ALPINE_COLORS,
    shadow: false,
  },
  { kind: 'dryBush', geometry: DRY_BUSH, material: P.dryBush, shadow: false },
  { kind: 'ripple', geometry: RIPPLE, material: P.ripple, shadow: false },
];
const FLAT: readonly DecorKind[] = ['puddle', 'dune', 'drift'];

/** Tumbleweeds roll with the wind across a stretch of desert, then start again. */
const ROLL_LENGTH = 26;
const ROLL_SPEED = 1.8;
const WIND_DIR = 0.7;

function Tumbleweeds({ world, items }: { world: World; items: readonly Decor[] }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const dx = Math.sin(WIND_DIR);
    const dz = Math.cos(WIND_DIR);
    g.children.forEach((ball, k) => {
      const d = items[k];
      if (!d) return;
      const t = (clock.elapsedTime * ROLL_SPEED + d.rot * 10) % ROLL_LENGTH;
      const along = t - ROLL_LENGTH / 2;
      const x = d.x + dx * along;
      const z = d.z + dz * along;
      const r = 0.45 * d.s;
      const hop = Math.abs(Math.sin(t * 1.3)) * 0.35;
      // It grows in at the start and shrinks away at the end of its stretch.
      const fade = Math.min(1, t / 2, (ROLL_LENGTH - t) / 2);
      ball.position.set(x, world.height(x, z) + r * fade + hop, z);
      ball.rotation.set(t / r, WIND_DIR, 0);
      ball.scale.setScalar(d.s * fade);
    });
  });
  return (
    <group ref={ref}>
      {items.map((_, k) => (
        <mesh key={k} geometry={TUMBLEWEED} material={P.tumbleweed} castShadow />
      ))}
    </group>
  );
}

const PUFF = new SphereGeometry(0.6, 7, 5);

/** Smoke rising from a vent: a few grey puffs going up and fading, again and again. */
function Smoke({ x, y, z }: { x: number; y: number; z: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.children.forEach((puff, k) => {
      const t = (clock.elapsedTime * 0.25 + k / 4) % 1;
      puff.position.set(Math.sin(t * 4 + k) * 0.4, 0.6 + t * 6, Math.cos(t * 3 + k) * 0.4);
      const s = 0.6 + t * 2;
      puff.scale.set(s, s, s);
    });
  });
  return (
    <group ref={ref} position={[x, y, z]}>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} geometry={PUFF} material={M.smoke} />
      ))}
    </group>
  );
}

/** The biome marks of one chunk (near chunks only). */
export const ChunkDecor = memo(function ChunkDecor({
  world,
  chunk,
}: {
  world: World;
  chunk: ChunkData;
}) {
  const groups = useMemo(() => {
    const at = (d: Decor) => world.height(d.x, d.z);
    return SHAPES.filter((shape) => !PLANT_DECOR.has(shape.kind)).map((shape) => ({
      ...shape,
      items: chunk.decor
        .filter((d) => d.kind === shape.kind)
        .map((d) =>
          placement(
            d.x,
            at(d) - (d.kind === 'dune' ? 0.3 : 0),
            d.z,
            d.s,
            d.rot,
            shape.colors
              ? (shape.colors[Math.floor(hash(d.x, d.z) * shape.colors.length)] ?? WHITE)
              : WHITE,
          ),
        ),
    }));
  }, [world, chunk]);
  const vents = chunk.decor.filter((d) => d.kind === 'vent');
  const rolling = chunk.decor.filter((d) => d.kind === 'tumbleweed');
  return (
    <>
      {groups.map((g, k) =>
        g.items.length > 0 ? (
          <Instances
            key={k}
            items={g.items}
            geometry={g.geometry}
            material={g.material}
            castShadow={g.shadow ?? !FLAT.includes(g.kind)}
          />
        ) : null,
      )}
      {rolling.length > 0 && <Tumbleweeds world={world} items={rolling} />}
      {vents.map((v, k) => (
        <Smoke key={k} x={v.x} y={world.height(v.x, v.z)} z={v.z} />
      ))}
    </>
  );
});
