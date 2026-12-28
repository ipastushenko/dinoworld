import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
  type DirectionalLight,
  type Group,
  type PointLight,
  type ShaderMaterial,
} from 'three';

import { boneId, type FindId } from '@/game/finds';
import type { HallId } from '@/game/museum';
import type { MuseumPlan } from '@/game/museumLayout';
import type { Outfit } from '@/game/outfit';
import type { Quality } from '@/game/quality';
import { cameraView } from '@/game/world3d/cameraView';
import { look, settleLook } from '@/game/world3d/lookAround';
import type { SimInput } from '@/game/world3d/sim';
import { debugApi } from '@/hooks/debugApi';

import { Hero } from './Hero';
import { mergeParts } from './mergeParts';
import { decayGeometry, dirtyZones, flicker, growthGeometry, webGeometry } from './museumDecay';
import { MuseumEffects } from './MuseumEffects';
import {
  bronzeMaterial,
  boneMaterial,
  chalkMaterial,
  dustMaterial,
  floorMaterial,
  flameMaterial,
  glassMaterial,
  growthMaterial,
  shaftMaterial,
  stoneMaterial,
  TORCH_GLOW,
  torchUniforms,
  webMaterial,
  windowMaterial,
  woodMaterial,
} from './museumMaterials';
import {
  heightAt,
  museumGeometry,
  outsideGeometry,
  rubbleGeometry,
  toolsGeometry,
  torchesOf,
  windowsOf,
} from './museumShapes';
import { museumCamera, solidsOf, walk, type Walker } from './museumWalk';
import { hallBones } from './skeletonShapes';

/** Beams of light from the windows down to the floor: two crossed sheets each. */
function shaftGeometry(plan: MuseumPlan): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    // Top edge (at the window) is bright: v = 1 there.
    uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
  };
  for (const w of windowsOf(plan)) {
    const dir = { x: w.into * 0.75, y: -1, z: 0.35 };
    const t = (w.y + 1.4) / -dir.y;
    const x0 = w.x + w.into * 0.7;
    const top = w.y + 1.4;
    const bottom = w.y - 1.4;
    // A sheet through the window's middle (across it) and one through its height.
    quad(
      [x0, w.y, w.z - 1.1],
      [x0, w.y, w.z + 1.1],
      [x0 + dir.x * t, w.y + dir.y * t, w.z + 1.1 + dir.z * t],
      [x0 + dir.x * t, w.y + dir.y * t, w.z - 1.1 + dir.z * t],
    );
    quad(
      [x0, top, w.z],
      [x0, bottom, w.z],
      [x0 + dir.x * t, bottom + dir.y * t, w.z + dir.z * t],
      [x0 + dir.x * t, top + dir.y * t, w.z + dir.z * t],
    );
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** Dust in the light: points scattered round the windows' beams and along the gallery. */
function dustGeometry(plan: MuseumPlan, count: number): BufferGeometry {
  const pos: number[] = [];
  const seed: number[] = [];
  let k = 12345;
  const rnd = () => {
    k = (k * 16807) % 2147483647;
    return k / 2147483647;
  };
  const wins = windowsOf(plan);
  for (let i = 0; i < count; i++) {
    const w = wins[i % wins.length];
    if (!w) break;
    const t = rnd();
    pos.push(
      w.x + w.into * (0.7 + t * w.y * 0.75),
      w.y - t * w.y + (rnd() - 0.5) * 2,
      w.z + t * w.y * 0.35 + (rnd() - 0.5) * 2.2,
    );
    seed.push(rnd());
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('seed', new Float32BufferAttribute(seed, 1));
  return g;
}

/** For the speed checks: draw calls, triangles and shaders of the museum's last frame. */
function MuseumProbe() {
  const get = useThree((st) => st.get);
  const last = useRef({ calls: 0, triangles: 0 });
  useEffect(() => {
    // Count every pass of a frame (shadows, effects), not only the last one.
    const { info } = get().gl;
    info.autoReset = false;
    debugApi.museumGfx = () => ({ ...last.current, programs: get().gl.info.programs?.length ?? 0 });
    return () => {
      info.autoReset = true;
      delete debugApi.museumGfx;
    };
  }, [get]);
  useFrame(() => {
    const { info } = get().gl;
    last.current = { calls: info.render.calls, triangles: info.render.triangles };
    info.reset();
  });
  return null;
}

/** Moves a shader's clock on (the beams and the dust drift). */
/** No looking around (the gallery pages, a window open over the museum). */
const STILL = { yaw: 0, pitch: 0 };
/** Scratch for the camera's easing. */
const camWant = new Vector3();

function setTime(m: ShaderMaterial, t: number) {
  setUniform(m, 'uTime', t);
}

function setUniform(m: ShaderMaterial, name: string, v: number) {
  const u = m.uniforms[name];
  if (u) u.value = v;
}

interface SceneProps {
  plan: MuseumPlan;
  open: readonly HallId[];
  /** Bones put on the skeletons (the rest stand as chalk projections). */
  placed: Partial<Record<FindId, true>>;
  toolsTaken: boolean;
  quality: Quality;
  outfit: Outfit;
  walkerRef: RefObject<Walker>;
  readInput: () => SimInput;
  active: boolean;
  /** Called every frame with the walker (the page shows prompts and plaques from it). */
  onStep: (w: Walker, interact: boolean) => void;
}

/** The inside of the museum: its own light, materials, hero and camera. */
export function MuseumScene({
  plan,
  open,
  placed,
  toolsTaken,
  quality,
  outfit,
  walkerRef,
  readInput,
  active,
  onStep,
}: SceneProps) {
  const camera = useThree((st) => st.camera);
  const high = quality !== 'low';
  const ultra = quality === 'ultra';
  const mats = useMemo(
    () => ({
      stone: stoneMaterial(1),
      ceiling: stoneMaterial(0.6),
      floor: floorMaterial(),
      bronze: bronzeMaterial(),
      wood: woodMaterial(),
      decor: new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
      outside: new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }),
      glass: glassMaterial(),
      flame: flameMaterial(),
      web: webMaterial(),
      growth: growthMaterial(),
      window: windowMaterial(),
      chalk: chalkMaterial(),
      bone: boneMaterial(),
      shaft: shaftMaterial(),
      dust: dustMaterial(),
    }),
    [],
  );
  const geo = useMemo(() => museumGeometry(plan), [plan]);
  const outside = useMemo(() => outsideGeometry(plan), [plan]);
  const closed = useMemo(
    () => plan.halls.map((h) => h.id).filter((id) => !open.includes(id)),
    [plan, open],
  );
  // What a repair cleans away: cobwebs, dust, fallen stones, broken rails.
  const dirty = useMemo(() => dirtyZones(plan, open), [plan, open]);
  const decay = useMemo(() => decayGeometry(plan, dirty), [plan, dirty]);
  const worn = useMemo(() => mergeParts(decay.decor), [decay]);
  const rubble = useMemo(() => rubbleGeometry(plan, closed, decay.stone), [plan, closed, decay]);
  const webs = useMemo(() => webGeometry(plan, dirty, placed), [plan, dirty, placed]);
  const growth = useMemo(() => growthGeometry(plan, high), [plan, high]);
  useEffect(
    () => () => {
      worn.dispose();
    },
    [worn],
  );
  useEffect(
    () => () => {
      rubble.dispose();
    },
    [rubble],
  );
  useEffect(
    () => () => {
      webs.dispose();
    },
    [webs],
  );
  const tools = useMemo(() => toolsGeometry(), []);
  const skeletons = useMemo(
    () =>
      plan.halls
        .filter((h) => h.pedestals.length > 0)
        .map((h) => hallBones(h, (s, part) => placed[boneId(s, part)] === true)),
    [plan, placed],
  );
  const shafts = useMemo(() => shaftGeometry(plan), [plan]);
  const dust = useMemo(() => dustGeometry(plan, ultra ? 2400 : 1200), [plan, ultra]);
  const torches = useMemo(() => torchesOf(plan), [plan]);
  const solids = useMemo(
    () => solidsOf(plan, closed, toolsTaken, decay.heaps),
    [plan, closed, toolsTaken, decay],
  );

  const hero = useRef<Group>(null);
  const sun = useRef<DirectionalLight>(null);
  const warm = useRef<(PointLight | null)[]>([]);
  const nextLamps = useRef(0);
  /** The torches nearest the hero (their numbers), for the real lights and the shaders' glow. */
  const nearTorches = useRef<number[]>([]);
  const camPos = useRef(new Vector3());
  const camAt = useRef(new Vector3());
  const snap = useRef(true);
  const ceiling = useMemo(() => (x: number, z: number) => heightAt(plan, x, z), [plan]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    let w = walkerRef.current;
    const input = active
      ? readInput()
      : {
          forward: 0,
          turn: 0,
          run: false,
          interact: false,
          fire: false,
          cloud: false,
          trap: false,
        };
    w = walk(w, input, dt, solids);
    walkerRef.current = w;
    onStep(w, input.interact);
    const h = hero.current;
    if (h) {
      h.position.set(w.x, 0, w.z);
      h.rotation.y = w.angle;
      const swing = Math.sin(w.stride * 2.2) * 0.6 * Math.min(1, Math.abs(input.forward));
      const legL = h.getObjectByName('legL');
      const legR = h.getObjectByName('legR');
      if (legL) legL.rotation.x = swing;
      if (legR) legR.rotation.x = -swing;
    }
    // The camera: the valley's views and looking around (mouse, right stick, V, the wheel);
    // walking brings it back behind the hero. It follows smoothly, but never through a wall.
    const moving = Math.abs(input.forward) > 0.01 || Math.abs(input.turn) > 0.01;
    if (active) settleLook(look, dt, moving, input.run);
    const cam = museumCamera(w, cameraView, active ? look : STILL, plan.walls, ceiling);
    if (h) h.visible = !cam.first;
    const ease = snap.current ? 1 : 1 - Math.exp(-dt * (cam.first ? 20 : 8));
    snap.current = false;
    camPos.current.lerp(camWant.set(cam.x, cam.y, cam.z), ease);
    camAt.current.lerp(camWant.set(cam.at.x, cam.at.y, cam.at.z), ease);
    camera.position.copy(camPos.current);
    camera.lookAt(camAt.current);
    // Tests: where the museum's camera stands and how far up it looks.
    debugApi.museumCamera ??= () => {
      const d = camera.getWorldDirection(new Vector3());
      return { x: camera.position.x, y: camera.position.y, z: camera.position.z, up: d.y };
    };
    // The sun's shadows follow the hero (a small map, sharp where it matters).
    const s = sun.current;
    if (s) {
      s.position.set(w.x - 18, 34, w.z - 10);
      s.target.position.set(w.x, 0, w.z);
      s.target.updateMatrixWorld();
    }
    // The torches nearest the hero really light the room round them; a few more glow on
    // the stone and the floor in the shaders. All of them flicker.
    if (t > nextLamps.current) {
      nextLamps.current = t + 0.4;
      nearTorches.current = torches
        .map((l, i) => ({ i, d: Math.hypot(l.x - w.x, l.z - w.z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, TORCH_GLOW)
        .map((n) => n.i);
      const spots = torchUniforms.uTorch.value;
      spots.forEach((v, k) => {
        const l = torches[nearTorches.current[k] ?? -1];
        if (l) v.set(l.x + l.ox * 0.3, l.y + 0.3, l.z + l.oz * 0.3);
        else v.set(1e4, 0, 1e4);
      });
    }
    nearTorches.current.forEach((n, k) => {
      const f = flicker(t, n * 1.37);
      torchUniforms.uTorchK.value[k] = f;
      const light = warm.current[k];
      const l = torches[n];
      if (light && l) {
        light.position.set(l.x + l.ox * 0.25, l.y + 0.35, l.z + l.oz * 0.25);
        light.intensity = 13 * f;
      }
    });
    setTime(mats.shaft, t);
    setTime(mats.flame, t);
    // Sparks and smoke only above the plainest graphics.
    setUniform(mats.flame, 'uRich', high ? 1 : 0);
    setTime(mats.dust, t);
  });

  const lampCount = ultra ? 6 : high ? 4 : 2;
  return (
    <>
      <color attach="background" args={['#1d1a17']} />
      <fog attach="fog" args={['#221d18', 40, 160]} />
      <hemisphereLight args={['#f6e6cc', '#4a3c2e', 0.68]} />
      <ambientLight intensity={0.14} color="#ffe0b8" />
      <directionalLight
        ref={sun}
        color="#fff0d6"
        intensity={1.5}
        castShadow={high}
        shadow-mapSize-width={ultra ? 4096 : 2048}
        shadow-mapSize-height={ultra ? 4096 : 2048}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={ultra ? 6 : 3}
      />
      {Array.from({ length: lampCount }, (_, i) => (
        <pointLight
          key={i}
          ref={(l) => {
            warm.current[i] = l;
          }}
          color="#ff9f52"
          intensity={13}
          distance={16}
          decay={2}
        />
      ))}
      <mesh geometry={geo.floor} material={mats.floor} receiveShadow />
      <mesh geometry={geo.stone} material={mats.stone} castShadow={high} receiveShadow />
      <mesh geometry={geo.ceiling} material={mats.ceiling} receiveShadow />
      <mesh geometry={geo.bronze} material={mats.bronze} castShadow={high} />
      <mesh geometry={geo.wood} material={mats.wood} castShadow={high} receiveShadow />
      <mesh geometry={geo.decor} material={mats.decor} castShadow={high} receiveShadow />
      <mesh geometry={worn} material={mats.decor} castShadow={high} receiveShadow />
      <mesh geometry={growth} material={mats.growth} castShadow={ultra} receiveShadow />
      <mesh geometry={geo.glass} material={mats.glass} />
      <mesh geometry={outside} material={mats.outside} />
      <mesh geometry={geo.flames} material={mats.flame} renderOrder={4} frustumCulled={false} />
      <mesh geometry={webs} material={mats.web} renderOrder={1} frustumCulled={false} />
      <mesh geometry={geo.windows} material={mats.window} />
      <mesh geometry={rubble} material={mats.stone} castShadow={high} receiveShadow />
      {!toolsTaken && (
        <mesh
          geometry={tools}
          material={mats.decor}
          position={[plan.tools.x, 0, plan.tools.z]}
          castShadow={high}
          name="museum-tools"
        />
      )}
      {skeletons.map((g, i) => (
        <mesh
          key={`b${i}`}
          geometry={g.bones}
          material={mats.bone}
          castShadow={high}
          receiveShadow
        />
      ))}
      {skeletons.map((g, i) => (
        <mesh key={`c${i}`} geometry={g.chalk} material={mats.chalk} renderOrder={2} />
      ))}
      <mesh geometry={shafts} material={mats.shaft} renderOrder={3} frustumCulled={false} />
      {high && <points geometry={dust} material={mats.dust} frustumCulled={false} />}
      <MuseumProbe />
      <group ref={hero}>
        <Hero outfit={outfit} />
      </group>
      {high && <MuseumEffects ao={ultra} />}
    </>
  );
}
