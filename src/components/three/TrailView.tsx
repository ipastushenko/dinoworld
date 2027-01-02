import { useFrame } from '@react-three/fiber';
import { memo, useLayoutEffect, useRef } from 'react';
import { Object3D, type BufferGeometry, type InstancedMesh, type Sprite } from 'three';

import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { townMaterial } from '@/components/towns/townMaterial';
import { block, faceted, V } from '@/components/worldLook/build';
import type { Trail } from '@/game/world3d/trails';
import type { World } from '@/game/world3d/world';

import { emojiTexture, fadeNear } from './sprites';

const EARTH: RGB = [0.3, 0.24, 0.17];

/** A three-toed footprint pressed into the ground (the places' showcase one), toes to +z. */
function printShape(): BufferGeometry {
  const b = new Builder();
  const heel = V(0, 0, -0.1);
  for (const tp of [V(-0.22, 0, 0.35), V(0, 0, 0.45), V(0.22, 0, 0.35)]) {
    const v = [
      heel.clone().add(V(-0.06, 0, 0)),
      heel.clone().add(V(0.06, 0, 0)),
      tp.clone().add(V(-0.05, 0, 0)),
      tp.clone().add(V(0.05, 0, 0)),
    ].map((q) => b.vertex(q.x, q.y, q.z, EARTH, 1));
    b.quad(v[1] ?? 0, v[0] ?? 0, v[3] ?? 0, v[2] ?? 0);
  }
  const m = b.vertex(heel.x, heel.y, heel.z, EARTH, 1);
  const r: number[] = [];
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * Math.PI * 2;
    r.push(b.vertex(heel.x + Math.cos(a) * 0.14, 0, heel.z + Math.sin(a) * 0.14, EARTH, 1));
  }
  for (let j = 0; j < 8; j++) b.tri(m, r[(j + 1) % 8] ?? 0, r[j] ?? 0);
  return b.geometry(false);
}

/** The tracker's post with a little board, where a trail begins. */
function postShape(): BufferGeometry {
  const b = new Builder();
  b.tube([V(0, 0, 0), V(0, 1.2, 0)], 0.05, 0.05, 6, [0.36, 0.25, 0.16], 0.8);
  block(b, 0, 1.05, 0.05, 0.6, 0.32, 0.05, [0.7, 0.6, 0.48]);
  return faceted(b);
}

const GEOMETRY = printShape();
const POST = postShape();
const printMaterial = townMaterial('prints');
printMaterial.polygonOffset = true;
printMaterial.polygonOffsetFactor = -2;
const postMaterial = townMaterial('props');

/** A line of footprints in the wild and the 🐾 sign where it begins (see trails.ts). */
export const TrailView = memo(function TrailView({ world, trail }: { world: World; trail: Trail }) {
  const ref = useRef<InstancedMesh>(null);
  const sign = useRef<Sprite>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    trail.steps.forEach((s, i) => {
      o.position.set(s.x, world.height(s.x, s.z) + 0.03, s.z);
      o.rotation.set(0, s.angle + Math.PI, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [trail, world]);
  useFrame(({ camera }) => {
    if (sign.current) fadeNear(sign.current, camera.position, 3, 6);
  });
  const paw = emojiTexture('🐾');
  const ground = world.height(trail.x, trail.z);
  return (
    <group>
      <instancedMesh
        ref={ref}
        args={[GEOMETRY, printMaterial, trail.steps.length]}
        receiveShadow
        frustumCulled={false}
      />
      <group position={[trail.x, ground, trail.z]}>
        <mesh geometry={POST} material={postMaterial} castShadow />
        {paw && (
          <sprite ref={sign} position={[0, 1.55, 0]} scale={[0.8, 0.8, 1]}>
            <spriteMaterial map={paw} transparent depthWrite={false} />
          </sprite>
        )}
      </group>
    </group>
  );
});
