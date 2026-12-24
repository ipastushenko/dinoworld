import { Canvas } from '@react-three/fiber';

import { dinoGeometry, dinoMaterial } from '@/components/three/dinoShapes';
import { EVERY_SPECIES, SPECIES } from '@/game/species';
import type { DinoColor, Species } from '@/game/types';

/** Only for development (?zoo): every species in a row, to look at the models. */
function Dino({
  species,
  color,
  x,
  z,
}: {
  species: Species;
  color: DinoColor;
  x: number;
  z: number;
}) {
  const g = dinoGeometry(species, color);
  const m = dinoMaterial(color);
  return (
    <group position={[x, 0, z]} rotation={[0, -0.9, 0]} scale={SPECIES[species].size}>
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

export function ZooPage() {
  const params = new URLSearchParams(location.search);
  const page = Number(params.get('zoo') ?? '0');
  const color = (params.get('color') ?? 'normal') as DinoColor;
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
