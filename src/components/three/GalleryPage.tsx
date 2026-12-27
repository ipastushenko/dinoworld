import { Canvas } from '@react-three/fiber';
import { useEffect } from 'react';

import { FAMILIES, floraShape, type FloraClass } from './flora/catalog';
import {
  floraMediumMaterial,
  floraRockMaterial,
  floraSmallMaterial,
  floraTreeMaterial,
} from './flora/materials';
import { sharedUniforms } from './seeThrough';
import { bushMaterial } from './shapes';

const MATERIAL = {
  tree: floraTreeMaterial,
  bush: bushMaterial,
  rock: floraRockMaterial,
  medium: floraMediumMaterial,
  small: floraSmallMaterial,
};

/** How far apart the shapes of a class stand, and how the camera looks at them. */
const LAYOUT: Record<FloraClass, { gap: number; cam: [number, number, number] }> = {
  tree: { gap: 4.5, cam: [0, 26, 44] },
  bush: { gap: 2.4, cam: [0, 9, 15] },
  rock: { gap: 3, cam: [0, 9, 15] },
  medium: { gap: 6, cam: [0, 40, 62] },
  small: { gap: 0.9, cam: [0, 5.5, 8.5] },
};

/**
 * Only for development (?gallery=tree|bush|rock|medium|small): every variant of every family
 * of plants and stones, one family per row, to look at the shapes.
 */
export function GalleryPage() {
  const asked = new URLSearchParams(location.search).get('gallery');
  const cls: FloraClass =
    asked === 'bush' || asked === 'rock' || asked === 'medium' || asked === 'small'
      ? asked
      : 'tree';
  const families = FAMILIES.filter((f) => f.cls === cls);
  // No hero here: nothing stands between the camera and the hero, nothing turns see-through.
  useEffect(() => {
    sharedUniforms.uSeeCam.value.set(0, -1000, 0);
    sharedUniforms.uSeeHero.value.set(0, -1001, 0);
  }, []);
  const { gap, cam } = LAYOUT[cls];
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas camera={{ position: cam, fov: 40 }} gl={{ preserveDrawingBuffer: true }}>
        <ambientLight intensity={1.1} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[6, 12, 8]} intensity={2.2} />
        {families.map((f, row) =>
          Array.from({ length: f.variants }, (_, v) => (
            <mesh
              key={`${f.id}/${v}`}
              geometry={floraShape(f.id, v)}
              material={MATERIAL[cls]}
              position={[
                (v - (f.variants - 1) / 2) * gap,
                0,
                (row - (families.length - 1) / 2) * gap * 1.2,
              ]}
            />
          )),
        )}
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8, fontSize: 14, lineHeight: 1.4 }}>
        {families.map((f) => (
          <div key={f.id}>
            {f.id} × {f.variants}
          </div>
        ))}
      </div>
    </div>
  );
}
