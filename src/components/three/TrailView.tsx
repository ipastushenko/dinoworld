import { useFrame } from '@react-three/fiber';
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import {
  CanvasTexture,
  type InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  type Sprite,
} from 'three';

import type { Trail } from '@/game/world3d/trails';
import type { World } from '@/game/world3d/world';

import { emojiTexture, fadeNear } from './sprites';

/** A three-toed dinosaur footprint, drawn once. */
let print: CanvasTexture | null = null;
function printTexture(): CanvasTexture | null {
  if (print) return print;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = 'rgba(55, 38, 20, 0.85)';
  g.beginPath();
  g.ellipse(32, 42, 11, 13, 0, 0, Math.PI * 2);
  g.fill();
  for (const a of [-0.55, 0, 0.55]) {
    g.save();
    g.translate(32, 36);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, -16, 4.5, 13, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  print = new CanvasTexture(c);
  return print;
}

const GEOMETRY = new PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);

/** A line of footprints in the wild and the 🐾 sign where it begins (see trails.ts). */
export const TrailView = memo(function TrailView({ world, trail }: { world: World; trail: Trail }) {
  const ref = useRef<InstancedMesh>(null);
  const sign = useRef<Sprite>(null);
  const material = useMemo(() => {
    const map = printTexture();
    return new MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }, []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    trail.steps.forEach((s, i) => {
      o.position.set(s.x, world.height(s.x, s.z) + 0.04, s.z);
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
        args={[GEOMETRY, material, trail.steps.length]}
        frustumCulled={false}
      />
      <group position={[trail.x, ground, trail.z]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 1.2, 6]} />
          <meshStandardMaterial color="#7a5233" />
        </mesh>
        {paw && (
          <sprite ref={sign} position={[0, 1.55, 0]} scale={[0.8, 0.8, 1]}>
            <spriteMaterial map={paw} transparent depthWrite={false} />
          </sprite>
        )}
      </group>
    </group>
  );
});
