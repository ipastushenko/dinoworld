import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { ACESFilmicToneMapping } from 'three';

import { light } from '@/components/jungle/jungleLight';
import { blendLook, live } from '@/components/jungle/timeOfDay';
import { BuildingView } from '@/components/three/Buildings';
import { frameState } from '@/components/three/frameState';
import type { Building, BuildingStyle, Decay } from '@/game/world3d/chunk';
import { createWorld } from '@/game/world3d/world';

/** Room for each building in the rows. */
const STEP = 17;
const STYLES: BuildingStyle[] = [
  'forester',
  'ranger',
  'stilt',
  'adobe',
  'log',
  'cave',
  'fieldLab',
  'hangar',
];
const DECAYS: Decay[] = ['wild', 'half', 'ruin'];

/** A station, a lost lab and an old house of every look and every decay, from a real world. */
function findBuildings(): Building[] {
  const world = createWorld(7919);
  const centres: Building[] = [];
  const labs: Building[] = [];
  const houses = new Map<string, Building>();
  const want = STYLES.length * DECAYS.length;
  for (let r = 0; r < 26 && (houses.size < want || centres.length < 2 || labs.length < 2); r++) {
    for (let cx = -r; cx <= r; cx++) {
      for (let cz = -r; cz <= r; cz++) {
        if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
        for (const b of world.chunk(cx, cz).buildings) {
          if (b.kind === 'center' && centres.length < 2) centres.push(b);
          else if (b.kind === 'lab' && labs.length < 2) labs.push(b);
          else if (b.kind === 'house') {
            const key = `${b.style}/${b.decay}`;
            if (!houses.has(key)) houses.set(key, b);
          }
        }
      }
    }
  }
  // A station and a lab in each state (the same layout: only the decay differs).
  const rows: Building[] = [centres[0], labs[0]].flatMap((b) =>
    b ? DECAYS.map((decay) => ({ ...b, decay, id: `${b.id}/${decay}` })) : [],
  );
  for (const d of DECAYS)
    for (const s of STYLES) {
      const h = houses.get(`${s}/${d}`);
      if (h) rows.push(h);
    }
  return rows;
}

declare global {
  interface Window {
    /** ?gallery=buildings: the buildings shown, in order (for the look spec). */
    __buildings?: { count: number; names: string[] };
  }
}

/** Where building `i` stands in the showcase. */
function spot(i: number): [number, number] {
  if (i < 6) return [(i - 2.5) * STEP, 0];
  const k = i - 6;
  return [((k % 8) - 3.5) * STEP, -STEP * (1 + Math.floor(k / 8))];
}

/**
 * ?gallery=buildings (&at=N to look at one, &night): the buildings of the valley as the game
 * draws them, each moved to its place, its floor at 0 and its door towards us: a station and a
 * lost lab whole, half fallen and in ruins, then the old houses of every look (forester, ranger, stilt, adobe, log, cave,
 * field lab, hangar) whole, half fallen and in ruins.
 */
export function BuildingsGallery() {
  const q = new URLSearchParams(location.search);
  const night = q.has('night');
  const at = Number(q.get('at') ?? -1);
  const list = useMemo(() => findBuildings(), []);
  useEffect(() => {
    blendLook(night ? 'night' : 'day', night ? 'night' : 'day', 1, live);
    light.uSunDir.value.copy(live.sunDir);
    frameState.daylight = night ? 0.1 : 1;
    window.__buildings = {
      count: list.length,
      names: list.map((b) => (b.kind === 'house' ? `${b.style}-${b.decay}` : b.kind)),
    };
  }, [night, list]);
  const [fx, fz] = at >= 0 ? spot(at) : [0, -STEP];
  const camera: [number, number, number] = at >= 0 ? [fx + 7, 6.5, fz + 12] : [0, 46, 44];
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas
        camera={{ position: camera, fov: 45, far: 800 }}
        gl={{ preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }}
        onCreated={({ camera: c }) => {
          c.lookAt(fx, at >= 0 ? 1.6 : 0, at >= 0 ? fz : fz - 6);
        }}
      >
        <color attach="background" args={[night ? '#18203a' : '#9fc3dc']} />
        <ambientLight intensity={night ? 0.2 : 1.0} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', night ? 0.25 : 0.8]} />
        <directionalLight position={[14, 22, 16]} intensity={night ? 0.25 : 2.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -STEP]}>
          <planeGeometry args={[STEP * 9, STEP * 6]} />
          <meshLambertMaterial color="#6f8a4a" />
        </mesh>
        {list.map((b, i) => {
          const [x, z] = spot(i);
          return (
            <group
              key={b.id}
              position={[x, 0, z]}
              rotation={[0, b.doorSide === 1 ? 0 : Math.PI, 0]}
            >
              <group position={[-b.x, -b.floor, -b.z]}>
                <BuildingView b={b} close />
              </group>
            </group>
          );
        })}
      </Canvas>
    </div>
  );
}
