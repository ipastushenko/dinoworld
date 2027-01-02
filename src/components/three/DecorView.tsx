import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef } from 'react';
import { Color, SpriteMaterial, type BufferGeometry, type Group } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder } from '@/components/jungle/plantShapes';
import { decorShapes, type DecorShape } from '@/components/towns/decorShapes';
import { townMaterial } from '@/components/towns/townMaterial';
import { faceted, mix, puffTexture, V } from '@/components/worldLook/build';
import type { ChunkData, Decor } from '@/game/world3d/chunk';
import type { World } from '@/game/world3d/world';

import { Instances } from './Instances';
import { placement } from './placement';

/**
 * The marks of the land that are not plants (the plants grow from plantPlan): lava rocks and
 * steaming vents by the volcanoes, old skeletons in the desert, wrecks of old expeditions, and
 * tumbleweeds rolling across the desert.
 */

const material = townMaterial('decor', { ember: true });
const SHAPES: readonly DecorShape[] = ['lavaRock', 'vent', 'skeleton', 'jeep', 'wreck'];
const WHITE = new Color('#ffffff');

/** A tumbleweed: a loose ball of dry twigs. */
function tumbleweedShape(): BufferGeometry {
  const b = new Builder();
  for (let k = 0; k < 22; k++) {
    const a = hash2(k, 1, 21) * Math.PI * 2;
    const e = (hash2(k, 2, 21) - 0.5) * Math.PI;
    const d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const side = V(-d.z, d.x * 0.5, d.y).normalize();
    b.tube(
      [d.clone().multiplyScalar(-0.45), side.multiplyScalar(0.25), d.clone().multiplyScalar(0.45)],
      0.025,
      0.02,
      3,
      mix([0.66, 0.51, 0.31], [0.5, 0.38, 0.22], hash2(k, 3, 21)),
      0.9,
    );
  }
  return faceted(b);
}
let tumbleweed: BufferGeometry | null = null;
const tumbleweedShapeOnce = () => (tumbleweed ??= tumbleweedShape());

/** Tumbleweeds roll with the wind across a stretch of desert, then start again. */
const ROLL_LENGTH = 26;
const ROLL_SPEED = 1.8;
const WIND_DIR = 0.7;

function Tumbleweeds({ world, items }: { world: World; items: readonly Decor[] }) {
  const ref = useRef<Group>(null);
  const shape = tumbleweedShapeOnce();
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
        <mesh key={k} geometry={shape} material={material} castShadow />
      ))}
    </group>
  );
}

let smokeMaterial: SpriteMaterial | null = null;
const smokeOnce = () =>
  (smokeMaterial ??= new SpriteMaterial({
    map: puffTexture(false),
    color: new Color(0.75, 0.74, 0.72),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  }));

/** Steam rising from a vent: soft grey puffs going up, growing and fading, again and again. */
function Smoke({ x, y, z }: { x: number; y: number; z: number }) {
  const ref = useRef<Group>(null);
  const puff = smokeOnce();
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.children.forEach((puff, k) => {
      const t = (clock.elapsedTime * 0.25 + k / 5) % 1;
      puff.position.set(Math.sin(t * 4 + k) * 0.4, 0.6 + t * 6, Math.cos(t * 3 + k) * 0.4);
      puff.scale.setScalar((1 + t * 3) * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.05)));
    });
  });
  return (
    <group ref={ref} position={[x, y, z]}>
      {[0, 1, 2, 3, 4].map((k) => (
        <sprite key={k} material={puff} />
      ))}
    </group>
  );
}

/** The marks of one chunk (near chunks only). */
export const ChunkDecor = memo(function ChunkDecor({
  world,
  chunk,
}: {
  world: World;
  chunk: ChunkData;
}) {
  const groups = useMemo(() => {
    const shapes = decorShapes();
    return SHAPES.map((kind) => ({
      kind,
      geometry: shapes[kind],
      items: chunk.decor
        .filter((d) => d.kind === kind)
        .map((d) => placement(d.x, world.height(d.x, d.z) - 0.05, d.z, d.s, d.rot, WHITE)),
    }));
  }, [world, chunk]);
  const vents = chunk.decor.filter((d) => d.kind === 'vent');
  const rolling = chunk.decor.filter((d) => d.kind === 'tumbleweed');
  return (
    <>
      {groups.map((g) =>
        g.items.length > 0 ? (
          <Instances
            key={g.kind}
            items={g.items}
            geometry={g.geometry}
            material={material}
            castShadow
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
