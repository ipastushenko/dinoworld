import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';

import { FarmModel } from '@/components/three/FarmModels';
import { ITEM, type FarmKind } from '@/game/farm/catalog';
import { CELL } from '@/game/farm/layout';

import { decorShapes, type DecorShape } from './decorShapes';
import { huntShapes } from './huntShapes';
import { propShapes } from './props';
import { townMaterial } from './townMaterial';

const BIG: FarmKind[] = ['penPlants', 'penMeat', 'penPool', 'pond', 'dinoFountain', 'lab'];
const SMALL: FarmKind[] = [
  'garden',
  'trough',
  'incubator',
  'tree',
  'flowers',
  'lantern',
  'path',
  'playground',
  'kassa',
  'fountain',
  'statue',
  'arch',
  'tower',
  'pump',
  'autoFeeder',
];
const DECOR: DecorShape[] = ['lavaRock', 'vent', 'skeleton', 'jeep', 'wreck'];
const DECOR_W: Record<DecorShape, number> = {
  lavaRock: 3,
  vent: 3,
  skeleton: 12,
  jeep: 5,
  wreck: 7,
};
const PROPS = ['berries', 'meat', 'page', 'debris', 'flaskTable'] as const;

/** Stands a row of things side by side, each as wide as it says, centred on x = 0. */
function row<T>(list: readonly T[], width: (t: T) => number, gap: number) {
  const total = list.reduce((s, t) => s + width(t) + gap, -gap);
  let x = -total / 2;
  return list.map((t) => {
    const w = width(t);
    const at = x + w / 2;
    x += w + gap;
    return { t, x: at };
  });
}

/**
 * ?gallery=town: everything people built that the game puts in the world: every farm building
 * (the big pens in the back row, the smaller things in front), the decor of the places (lava
 * rocks, a steam vent, a skeleton in the ground, a jeep, a wreck) and the little props (berries,
 * meat, a diary page, debris, a flask table) and the hunter's net trap and sleep dart.
 */
export function TownGallery() {
  const decor = decorShapes();
  const props = propShapes();
  const hunt = huntShapes();
  const decorMat = townMaterial('decor', { ember: true });
  const propMat = townMaterial('props');
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas
        camera={{ position: [0, 24, 36], fov: 50 }}
        gl={{ preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0, -4);
        }}
      >
        <ambientLight intensity={1.1} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[10, 18, 12]} intensity={2.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <planeGeometry args={[140, 80]} />
          <meshLambertMaterial color="#7fa85a" />
        </mesh>
        {row(BIG, (k) => ITEM[k].w * CELL, 1.5).map(({ t, x }) => (
          <group key={t} position={[x, 0, -14]}>
            <FarmModel kind={t} stock={4} timer={0} eggs={3} label={ITEM[t].emoji} />
          </group>
        ))}
        {row(SMALL, (k) => ITEM[k].w * CELL, 1).map(({ t, x }) => (
          <group key={t} position={[x, 0, -2]}>
            <FarmModel kind={t} stock={3} timer={10} eggs={3} />
          </group>
        ))}
        {row(DECOR, (d) => DECOR_W[d], 1.5).map(({ t, x }) => (
          <mesh key={t} geometry={decor[t]} material={decorMat} position={[x - 10, 0, 8]} />
        ))}
        {row(PROPS, () => 1.6, 1.2).map(({ t, x }) => (
          <mesh key={t} geometry={props[t]} material={propMat} position={[x + 20, 0, 8]} />
        ))}
        {/* The hunter's things: a net trap, and a sleep dart shown big beside it. */}
        <mesh geometry={hunt.netTrap} material={propMat} position={[-2, 0, 16]} />
        <mesh
          geometry={hunt.dart}
          material={propMat}
          position={[2.5, 0.8, 16]}
          rotation={[0, -0.9, 0]}
          scale={4}
        />
      </Canvas>
    </div>
  );
}
