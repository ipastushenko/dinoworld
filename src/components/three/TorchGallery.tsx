import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { ACESFilmicToneMapping, MeshStandardMaterial, type PointLight } from 'three';

import { mergeParts } from './mergeParts';
import { flameGeometry, flicker, torchHolder, type Torch } from './museumDecay';
import { flameMaterial } from './museumMaterials';

/** Where the camera looks at the torches from (`&view=`). */
const VIEWS: Record<string, [number, number, number]> = {
  front: [0, 1.9, 2.6],
  side: [2.4, 1.9, 0.9],
  up: [0.4, 0.6, 1.6],
  far: [0, 2.2, 7],
};

/**
 * Only for development (?gallery=torch): two museum torches up close on a dark stone wall,
 * one on the plainest graphics (`&quality=low`: no sparks or smoke). `&view=front|side|up|far`
 * moves the camera, `&t=` stops the fire at that second (for pictures of the same moment).
 */
export function TorchGallery() {
  const params = new URLSearchParams(location.search);
  const view = VIEWS[params.get('view') ?? 'front'] ?? [0, 1.9, 2.6];
  const still = params.get('t');
  const rich = params.get('quality') !== 'low';
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#120f0c' }} className="gallery">
      <Canvas
        camera={{ fov: 50, near: 0.05, far: 60, position: view }}
        gl={{
          preserveDrawingBuffer: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 1.75, 0);
        }}
      >
        <TorchWall still={still === null ? null : Number(still)} rich={rich} />
      </Canvas>
    </div>
  );
}

const WALL = new MeshStandardMaterial({ color: '#6d655b', roughness: 0.95 });
const IRON = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const FIRE = flameMaterial();

function setFire(name: 'uTime' | 'uRich', v: number) {
  const u = FIRE.uniforms[name];
  if (u) u.value = v;
}

function TorchWall({ still, rich }: { still: number | null; rich: boolean }) {
  const torches = useMemo<Torch[]>(
    () => [
      { x: -1.1, y: 1.85, z: 0.55, ox: 0, oz: 1 },
      { x: 1.1, y: 1.85, z: 0.55, ox: 0, oz: 1 },
    ],
    [],
  );
  const holders = useMemo(() => {
    const parts: Parameters<typeof torchHolder>[1] = [];
    for (const t of torches) torchHolder(t, parts);
    return mergeParts(parts);
  }, [torches]);
  const fire = useMemo(() => flameGeometry(torches), [torches]);
  const lights = useRef<(PointLight | null)[]>([]);
  useFrame((state) => {
    const t = still ?? state.clock.elapsedTime;
    setFire('uTime', t);
    setFire('uRich', rich ? 1 : 0);
    torches.forEach((_, n) => {
      const l = lights.current[n];
      if (l) l.intensity = 5 * flicker(t, n * 1.37);
    });
  });
  return (
    <>
      <ambientLight intensity={0.08} />
      <mesh position={[0, 2, -0.1]} material={WALL}>
        <boxGeometry args={[8, 5, 0.2]} />
      </mesh>
      <mesh position={[0, -0.05, 2]} material={WALL}>
        <boxGeometry args={[8, 0.1, 4.4]} />
      </mesh>
      <mesh geometry={holders} material={IRON} />
      <mesh geometry={fire} material={FIRE} renderOrder={4} frustumCulled={false} />
      {torches.map((t, n) => (
        <pointLight
          key={n}
          ref={(l) => {
            lights.current[n] = l;
          }}
          position={[t.x, t.y + 0.35, t.z + 0.2]}
          color="#ff9f52"
          distance={6}
          decay={1.6}
        />
      ))}
    </>
  );
}
