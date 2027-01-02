import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { ACESFilmicToneMapping, PlaneGeometry } from 'three';

import { light } from '@/components/jungle/jungleLight';
import { blendLook, live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { Volcanoes, type VolcanoLand } from '@/components/three/Volcano';
import { forcedEruption } from '@/components/three/volcanoMaterials';
import { coneLift, type Volcano } from '@/game/world3d/volcanoes';

/** The showcase's one volcano, in the middle of its own land. */
const CONE: Volcano = { id: 3, x: 0, z: 0 };
const LAND: VolcanoLand = {
  volcanoes: () => [CONE],
  height: (x, z) => coneLift(Math.hypot(x, z)) + Math.sin(x * 0.05) * Math.cos(z * 0.04) * 1.5,
};
/** An eruption starts this long after the page opens, and again every so often. */
const FIRST = 1;
const EVERY = 70;

declare global {
  interface Window {
    /** ?gallery=volcano: erupt now, and the show's clock. */
    __volcano?: { erupt: () => void; time: () => number };
  }
}

function Ground() {
  const shape = useMemo(() => {
    const g = new PlaneGeometry(520, 520, 180, 180).rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, LAND.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(
    () => () => {
      shape.dispose();
    },
    [shape],
  );
  return (
    <mesh geometry={shape}>
      <meshLambertMaterial color="#4b403b" flatShading />
    </mesh>
  );
}

function Clock() {
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    frameState.time = t;
    if (t > FIRST && (forcedEruption.at < 0 || t - forcedEruption.at > EVERY)) {
      forcedEruption.at = t;
    }
  });
  useEffect(() => {
    window.__volcano = {
      erupt: () => {
        forcedEruption.at = frameState.time;
      },
      time: () => frameState.time,
    };
    return () => {
      forcedEruption.at = -1;
      delete window.__volcano;
    };
  }, []);
  return null;
}

/**
 * ?gallery=volcano (&night): a volcano on its own land as the game draws it: the lava lake in
 * the crater, the smoke column, and the eruption that starts a second after the page opens:
 * lava bombs, hot rivers running down the old crust, darker smoke lit red from below.
 */
export function VolcanoGallery() {
  const night = new URLSearchParams(location.search).has('night');
  useEffect(() => {
    blendLook(night ? 'night' : 'day', night ? 'night' : 'day', 1, live);
    light.uSunDir.value.copy(live.sunDir);
    frameState.daylight = night ? 0.1 : 1;
  }, [night]);
  const hero = useMemo(() => () => ({ x: 0, z: 240 }), []);
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas
        camera={{ position: [90, 95, 330], fov: 50, far: 3000 }}
        gl={{ preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 105, 0);
        }}
      >
        <color attach="background" args={[night ? '#18203a' : '#9fc3dc']} />
        <ambientLight intensity={night ? 0.25 : 1.0} />
        <hemisphereLight args={['#dfefff', '#5a4a40', night ? 0.3 : 0.8]} />
        <directionalLight position={[160, 200, 120]} intensity={night ? 0.3 : 2.2} />
        <Ground />
        <Volcanoes world={LAND} drops={160} ash={false} heroAt={hero} />
        <Clock />
      </Canvas>
    </div>
  );
}
