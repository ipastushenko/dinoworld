import { Canvas, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Box3, Vector3, type Group, type PerspectiveCamera } from 'three';

import { dinoGeometry, dinoMaterial } from '@/components/three/dinoShapes';
import { createOutfit, JACKETS } from '@/game/outfit';
import { EVERY_SPECIES, SPECIES } from '@/game/species';
import type { DinoColor, Species } from '@/game/types';

import { Hero } from './Hero';

/** Only for development (?zoo): every species in a row, to look at the models. */
function Dino({
  species,
  color,
  x,
  z,
  groupRef,
}: {
  species: Species;
  color: DinoColor;
  x: number;
  z: number;
  groupRef?: React.Ref<Group>;
}) {
  const g = dinoGeometry(species, color);
  const m = dinoMaterial(color);
  return (
    <group
      ref={groupRef ?? null}
      position={[x, 0, z]}
      rotation={[0, -0.9, 0]}
      scale={SPECIES[species].size}
    >
      <mesh geometry={g.body} material={m} />
      {g.legs.map((l, i) => (
        <mesh key={i} geometry={l.geometry} material={m} position={[l.x, l.y, l.z]} />
      ))}
      {g.wings.map((w) => (
        <mesh key={w.side} geometry={w.geometry} material={m} position={[w.x, w.y, w.z]} />
      ))}
    </group>
  );
}

/** Points the camera so the whole dinosaur fills the picture. */
function FitCamera({ target }: { target: React.RefObject<Group | null> }) {
  const camera = useThree((st) => st.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    const g = target.current;
    if (!g) return;
    const box = new Box3().setFromObject(g);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 0.62;
    const dist = radius / Math.tan(((camera.fov / 2) * Math.PI) / 180);
    camera.position.set(center.x + dist * 0.25, center.y + dist * 0.25, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  }, [camera, target]);
  return null;
}

/** One dinosaur on a see-through background, for the Dinopedia pictures (?zoo&portrait=trex). */
function Portrait({ species, color }: { species: Species; color: DinoColor }) {
  const ref = useRef<Group>(null);
  return (
    <div style={{ width: '100vw', height: '100vh' }} className="portrait">
      <Canvas camera={{ fov: 35 }} gl={{ alpha: true, preserveDrawingBuffer: true }}>
        <ambientLight intensity={1.3} />
        <directionalLight position={[5, 10, 7]} intensity={2.2} />
        <Dino species={species} color={color} x={0} z={0} groupRef={ref} />
        <FitCamera target={ref} />
      </Canvas>
    </div>
  );
}

/** The explorers side by side, from the front (?zoo&heroes): boy and girl, every jacket. */
function Heroes() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#9cc' }} className="heroes">
      <Canvas camera={{ position: [0, 1.6, 7], fov: 40 }}>
        <ambientLight intensity={1.3} />
        <directionalLight position={[3, 6, 8]} intensity={2.2} />
        {JACKETS.map((jacket, i) => (
          <group
            key={jacket}
            position={[(i - 2.5) * 1.25, 0, 0]}
            rotation={[0, i === 5 ? 0.8 : 0, 0]}
          >
            <Hero outfit={{ ...createOutfit(), kind: i % 2 ? 'girl' : 'boy', jacket }} />
          </group>
        ))}
      </Canvas>
    </div>
  );
}

export function ZooPage() {
  const params = new URLSearchParams(location.search);
  if (params.has('heroes')) return <Heroes />;
  const portrait = params.get('portrait');
  const kind = EVERY_SPECIES.find((s) => s === portrait);
  const color = (params.get('color') ?? 'normal') as DinoColor;
  if (kind) return <Portrait species={kind} color={color} />;
  if (portrait === 'list') return <pre id="species">{EVERY_SPECIES.join(' ')}</pre>;
  const page = Number(params.get('zoo') ?? '0');
  const list = EVERY_SPECIES.slice(page * 12, page * 12 + 12);
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#9cc' }}>
      <Canvas camera={{ position: [0, 9, 17], fov: 45 }}>
        <ambientLight intensity={1.2} />
        <directionalLight position={[5, 10, 7]} intensity={2} />
        {list.map((s, i) => (
          <Dino
            key={s}
            species={s}
            color={color}
            x={((i % 4) - 1.5) * 6}
            z={(Math.floor(i / 4) - 1) * 6}
          />
        ))}
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8, fontSize: 14 }}>{list.join(' · ')}</div>
    </div>
  );
}
