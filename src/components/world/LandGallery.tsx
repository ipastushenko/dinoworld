import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FogExp2, Vector3, type DirectionalLight, type HemisphereLight } from 'three';

import { live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { DAY_LENGTH, dayLight, START_HOUR } from '@/game/world3d/dayNight';
import type { WeatherNow } from '@/game/world3d/weather';
import { createWorld, type World } from '@/game/world3d/world';

import { airFrame, airSnap } from './airFrame';
import { landInfo } from './landManager';
import { LAND_DETAIL } from './landNodes';
import { plantStreamInfo } from './plantStream';
import { WorldAir } from './WorldAir';
import { WorldCritters } from './WorldCritters';
import { WorldLand } from './WorldLand';
import { WorldPlants } from './WorldPlants';
import { WorldSky } from './WorldSky';
import { WorldWonders } from './WorldWonders';

/** A place worth a picture: the eye and the point it looks at. */
export interface LandSpot {
  name: string;
  eye: [number, number, number];
  at: [number, number, number];
}

declare global {
  interface Window {
    __land?: {
      spots: () => LandSpot[];
      go: (i: number) => void;
      hour: (h: number) => void;
      settled: () => boolean;
    };
  }
}

/** The nearest spot of each biome to home (looked at from 70 m off, 30 m up), a bridge, home. */
function findSpots(world: World): LandSpot[] {
  const spots: LandSpot[] = [];
  const seen = new Set<string>();
  const look = (name: string, x: number, z: number, far = 70, up = 30) => {
    const h = world.height(x, z);
    spots.push({ name, eye: [x + far * 0.7, h + up, z + far * 0.7], at: [x, h, z] });
  };
  for (let r = 0; r <= 2400 && seen.size < 10; r += 40) {
    const n = Math.max(1, Math.round((2 * Math.PI * r) / 40));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      const b = world.biome(x, z);
      if (seen.has(b)) continue;
      // Deep in the biome and away from the places already shown.
      if (world.biomeMix(x, z).t > 0.15) continue;
      if (spots.some((s) => Math.hypot(s.at[0] - x, s.at[2] - z) < 220)) continue;
      if (world.height(x, z) < 0.5) continue;
      seen.add(b);
      look(`biome-${b}`, x, z);
      // And as the explorer sees it, on foot.
      const h = world.height(x, z);
      const eh = Math.max(h, world.height(x - 14, z - 14));
      spots.push({
        name: `walk-${b}`,
        eye: [x - 14, eh + 2.2, z - 14],
        at: [x + 10, h + 1.5, z + 10],
      });
    }
  }
  // The nearest big form of each kind.
  const kinds = new Set<string>();
  for (const w of world
    .wonders(world.landmarks.home.x, world.landmarks.home.z, 3000)
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) {
    if (kinds.has(w.kind)) continue;
    kinds.add(w.kind);
    look(`wonder-${w.kind}`, w.x, w.z, w.reach + 70, 25 + w.reach * 0.3);
  }
  const bridge = world.bridges()[0];
  if (bridge) look('river-bridge', bridge.x, bridge.z, 40, 14);
  const home = world.landmarks.home;
  look('home', home.x, home.z, 90, 40);
  return spots;
}

/** The game's hour at this showcase (set by the link and window.__land.hour). */
const clock = { hour: 11 };
const sunVec = new Vector3();

/**
 * The light, the sky and the haze as the game has them: the places around the point looked at,
 * at the showcase's hour, with the weather of the link (`&weather=rain|storm|fog|cloudy`).
 */
function Light({ world, spot }: { world: World; spot: LandSpot | undefined }) {
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const fog = useMemo(() => new FogExp2('#bcd8d4', 0.0026), []);
  useFrame(({ camera, scene }, dt) => {
    scene.fog = fog;
    const at = spot?.at ?? [0, 0, 0];
    const time = ((clock.hour - START_HOUR + 24) % 24) * (DAY_LENGTH / 24);
    const [sx, sy, sz] = dayLight(time).sun;
    const flying = camera.position.y - world.height(camera.position.x, camera.position.z) > 12;
    airFrame(world, at[0], at[2], clock.hour, sunVec.set(sx, sy, sz), flying, 1, fog, dt);
    scene.background = live.fog;
    const s = sun.current;
    if (s) {
      s.color.copy(live.sun);
      s.intensity = live.sunIntensity;
      s.position.copy(camera.position).addScaledVector(live.sunDir, 200);
      s.target.position.copy(camera.position);
      s.target.updateMatrixWorld();
    }
    const h = hemi.current;
    if (h) {
      h.color.copy(live.hemiSky);
      h.groundColor.copy(live.hemiGround);
      h.intensity = live.hemiIntensity;
    }
  });
  return (
    <>
      <directionalLight ref={sun} />
      <hemisphereLight ref={hemi} />
    </>
  );
}

function Eye({ spot }: { spot: LandSpot | undefined }) {
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (!spot) return;
    camera.position.set(...spot.eye);
    camera.lookAt(...spot.at);
  }, [camera, spot]);
  return null;
}

/**
 * ?gallery=land[&seed=7919]: the game's land in the new look, at the nearest place of each
 * biome, at a river with a bridge and at home (window.__land for the pictures).
 */
export function LandGallery() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') ?? 7919);
  const quality = params.get('quality') === 'low' ? 'low' : 'ultra';
  const world = useMemo(() => createWorld(seed), [seed]);
  const spots = useMemo(() => findSpots(world), [world]);
  const [at, setAt] = useState(0);
  const follow = useRef({ x: 0, z: 0 });
  const spot = spots[at];
  useEffect(() => {
    if (spot) follow.current = { x: spot.at[0], z: spot.at[2] };
  }, [spot]);
  useEffect(() => {
    clock.hour = Number(params.get('hour') ?? 11);
    const weather = params.get('weather') as WeatherNow['kind'] | null;
    frameState.weather = weather
      ? { kind: weather, strength: 1, rainbow: 0 }
      : { kind: 'clear', strength: 0, rainbow: params.has('rainbow') ? 1 : 0 };
    window.__land = {
      spots: () => spots,
      go: (i) => {
        setAt(i);
        airSnap();
      },
      hour: (h) => {
        clock.hour = h;
      },
      settled: () => landInfo.settled && (params.has('bare') || plantStreamInfo.settled),
    };
    return () => {
      delete window.__land;
    };
    // The page reads its link once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots]);
  return (
    <div style={{ width: '100vw', height: '100vh' }} className="gallery">
      <Canvas
        camera={{ fov: 55, near: 0.2, far: 1500 }}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
      >
        <Light world={world} spot={spots[at]} />
        <Eye spot={spots[at]} />
        <WorldSky world={world} followRef={follow} />
        <WorldAir share={quality === 'low' ? 0.25 : 1} rain={quality === 'low' ? 700 : 2400} />
        <WorldLand seed={seed} detail={LAND_DETAIL[quality]} />
        {!params.has('bare') && <WorldPlants world={world} view={quality === 'low' ? 300 : 520} />}
        <WorldWonders world={world} />
        <WorldCritters world={world} followRef={follow} rich={quality !== 'low'} />
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8, fontSize: 14, color: '#fff' }}>
        {spots[at]?.name}
      </div>
    </div>
  );
}
