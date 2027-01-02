import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  BoxGeometry,
  Color,
  DepthTexture,
  DoubleSide,
  Fog,
  HalfFloatType,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type AmbientLight,
  type BufferGeometry,
  type CubeTexture,
  type DirectionalLight,
  type Group,
  type HemisphereLight,
  type Material,
  type Matrix4,
  type Mesh,
  type Object3D,
  type PointLight,
  type Scene,
  type ShaderMaterial,
  type WebGLRenderer,
} from 'three';

import { boneId, BONE_PARTS, type FindId } from '@/game/finds';
import type { HallId } from '@/game/museum';
import {
  DOOR,
  DOOR_HIGH,
  roomOf,
  VESTIBULE,
  VESTIBULE_HALF,
  VESTIBULE_HIGH,
  WALL,
  type MuseumPlan,
  type SpaceId,
} from '@/game/museumLayout';
import type { Outfit } from '@/game/outfit';
import type { Quality } from '@/game/quality';
import type { Species } from '@/game/types';
import { cameraView } from '@/game/world3d/cameraView';
import { look, settleLook } from '@/game/world3d/lookAround';
import { frontMatrix, headingToFront, museumToFront } from '@/game/world3d/museumFront';
import type { SimInput } from '@/game/world3d/sim';
import { debugApi } from '@/hooks/debugApi';

import { loadCreature } from '../jungle/creatures/creatureAsset';
import { creatureLight } from '../jungle/creatures/creatureMaterial';

import { Hero } from './Hero';
import { driveHero, heroHandle } from './heroDrive';
import { mergeParts, type Part } from './mergeParts';
import { dioramaMaterial } from './museum/diorama';
import { figureSpots, type FigureSpot } from './museum/figures';
import { Figures } from './museum/Figures';
import { propSolids } from './museum/rooms/props';
import { flicker, type Torch } from './museumDecay';
import { MuseumEffects } from './MuseumEffects';
import {
  bronzeMaterial,
  boneMaterial,
  chalkMaterial,
  floorMaterial,
  flameMaterial,
  glassMaterial,
  growthMaterial,
  shaftMaterial,
  causticMaterial,
  domeSkyMaterial,
  stoneMaterial,
  torchUniforms,
  woodMaterial,
} from './museumMaterials';
import { MOODS } from './museumMoods';
import { doorCorners, PicturePool, portalMaterial, roomMatrix, screenRect } from './museumPortals';
import { PLINTH_TOP } from './museumRotunda';
import { toolsGeometry } from './museumShapes';
import { CubeShooter, matrixOf, museumPass, showShot, snapshotMaterial } from './museumSnapshots';
import { roomGeometry, rotundaGeometry, stubGeometry, type SpaceGeometry } from './museumSpaces';
import {
  across,
  museumCamera,
  solidsOf,
  spaceOf,
  walk,
  type SolidsBySpace,
  type Walker,
} from './museumWalk';
import { hallBones } from './skeletonShapes';

/** Counts what the museum draws (for the checks). */
function MuseumProbe() {
  const get = useThree((s) => s.get);
  const last = useRef({ calls: 0, triangles: 0 });
  useFrame(({ gl }) => {
    last.current = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
  });
  useEffect(() => {
    debugApi.museumGfx = () => ({ ...last.current, programs: get().gl.info.programs?.length ?? 0 });
    // Which shaders exist (to see what a hitch had to build).
    debugApi.museumPrograms = () =>
      (get().gl.info.programs ?? []).map((p) => `${p.name}|${p.cacheKey}`);
    // The key of the three program behind a GL program (to name what a first use builds).
    debugApi.museumProgramKey = (gp: WebGLProgram) =>
      (get().gl.info.programs ?? []).find((p) => p.program === gp)?.cacheKey ?? null;
    return () => {
      delete debugApi.museumProgramKey;
      delete debugApi.museumPrograms;
      delete debugApi.museumGfx;
    };
  }, [get]);
  return null;
}

const STILL = { yaw: 0, pitch: 0 };
/** How many doorways can show the space beyond at once. */
const PICTURES = 3;
/** The round hall's snapshot for the valley: pixels a side. */
const ROTUNDA_SHOT = 512;

interface SceneProps {
  plan: MuseumPlan;
  open: readonly HallId[];
  placed: Partial<Record<FindId, true>>;
  toolsTaken: boolean;
  quality: Quality;
  outfit: Outfit;
  walkerRef: RefObject<Walker>;
  readInput: () => SimInput;
  active: boolean;
  /** The hero is in the museum (otherwise it waits, built and ready, drawing nothing). */
  inside: boolean;
  onStep: (w: Walker, interact: boolean) => void;
  /** Coming in without the vestibule, the hero stays where `walkerRef` says (showcases). */
  keepSpot?: boolean;
  /** Walked out through the vestibule: where the hero goes on in the valley. */
  onExit: (hero: { x: number; z: number; angle: number }) => void;
}

interface Materials {
  floor: MeshStandardMaterial;
  stone: MeshStandardMaterial;
  ceiling: MeshStandardMaterial;
  bronze: MeshStandardMaterial;
  wood: MeshStandardMaterial;
  decor: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  sky: MeshBasicMaterial;
  diorama: MeshStandardMaterial;
  caustic: ShaderMaterial;
  bulb: MeshBasicMaterial;
  beam: ShaderMaterial;
  growth: MeshStandardMaterial;
  outside: MeshBasicMaterial;
  stub: MeshBasicMaterial;
  flame: ShaderMaterial;
  bone: MeshStandardMaterial;
  chalk: MeshStandardMaterial;
}

/**
 * Whether a shape has anything in it. An empty one is never drawn: three picks a material's
 * shader by the first thing it draws with it, and an empty shape (no normals) would make it
 * pick one the real shapes cannot use (built again, with a hitch, when they first show).
 */
const drawn = (g: BufferGeometry) => 'position' in g.attributes;

/** One space's meshes (the same materials everywhere: the light makes each space itself). */
function SpaceMeshes({ g, m, high }: { g: SpaceGeometry; m: Materials; high: boolean }) {
  return (
    <>
      <mesh geometry={g.floor} visible={drawn(g.floor)} material={m.floor} receiveShadow />
      <mesh
        geometry={g.stone}
        visible={drawn(g.stone)}
        material={m.stone}
        castShadow={high}
        receiveShadow
      />
      <mesh geometry={g.ceiling} visible={drawn(g.ceiling)} material={m.ceiling} receiveShadow />
      <mesh geometry={g.bronze} visible={drawn(g.bronze)} material={m.bronze} castShadow={high} />
      <mesh
        geometry={g.wood}
        visible={drawn(g.wood)}
        material={m.wood}
        castShadow={high}
        receiveShadow
      />
      <mesh
        geometry={g.decor}
        visible={drawn(g.decor)}
        material={m.decor}
        castShadow={high}
        receiveShadow
      />
      <mesh geometry={g.glass} visible={drawn(g.glass)} material={m.glass} />
      <mesh geometry={g.sky} visible={drawn(g.sky)} material={m.sky} />
      <mesh geometry={g.diorama} visible={drawn(g.diorama)} material={m.diorama} receiveShadow />
      <mesh geometry={g.caustic} visible={drawn(g.caustic)} material={m.caustic} renderOrder={3} />
      <mesh geometry={g.growth} visible={drawn(g.growth)} material={m.growth} castShadow={high} />
      <mesh geometry={g.beam} visible={drawn(g.beam)} material={m.beam} renderOrder={5} />
      <mesh geometry={g.outside} visible={drawn(g.outside)} material={m.outside} />
      <mesh
        geometry={g.flames}
        visible={drawn(g.flames)}
        material={m.flame}
        renderOrder={4}
        frustumCulled={false}
      />
    </>
  );
}

/** A tiny stand-in shape for making every material's shaders ready. */
const STAND_IN = new BoxGeometry(0.01, 0.01, 0.01);
const NO_SPOTS = new Map<Species, FigureSpot>();

/** The lamps on the pedestals of finished skeletons. */
function PedestalLamps({
  l,
  m,
}: {
  l: { bronze: BufferGeometry; glass: BufferGeometry; flames: BufferGeometry } | undefined;
  m: Materials;
}) {
  if (!l) return null;
  return (
    <>
      <mesh geometry={l.bronze} visible={drawn(l.bronze)} material={m.bronze} />
      <mesh geometry={l.glass} visible={drawn(l.glass)} material={m.glass} />
      <mesh geometry={l.flames} visible={drawn(l.flames)} material={m.bulb} />
    </>
  );
}
const _v = new Vector3();
const _size = new Vector2();
const _want = new Vector3();
/** The doorways in sight this frame (kept between frames: nothing is made per frame). */
const SHOWN = Array.from({ length: 12 }, () => ({
  i: 0,
  inner: false,
  area: 0,
  picture: -1,
  rect: new Vector4(),
}));
const overlaps = (a: Vector4, b: Vector4) =>
  a.x < b.x + b.z && b.x < a.x + a.z && a.y < b.y + b.w && b.y < a.y + a.w;

interface Portal {
  room: SpaceId;
  toRoom: Matrix4;
  toRotunda: Matrix4;
  outer: Vector3[];
  inner: Vector3[];
  outerMat: ShaderMaterial;
  innerMat: ShaderMaterial;
}

/** Everything a frame of the museum works with. */
interface Ctx {
  inside: boolean;
  /** How much of the museum is repaired (0 to 1). */
  share: number;
  onExit: SceneProps['onExit'];
  /** Set once walked out (until the hero comes in again). */
  out: { done: boolean };
  plan: MuseumPlan;
  open: readonly HallId[];
  active: boolean;
  readInput: () => SimInput;
  onStep: (w: Walker, interact: boolean) => void;
  walkerRef: RefObject<Walker>;
  solids: SolidsBySpace;
  high: boolean;
  camera: PerspectiveCamera;
  gl: WebGLRenderer;
  scene: Scene;
  mats: Materials;
  portals: Portal[];
  pool: PicturePool;
  pcam: PerspectiveCamera;
  fog: Fog;
  background: Color;
  torchesOf: Partial<Record<SpaceId, Torch[]>>;
  groups: Partial<Record<SpaceId, Group | null>>;
  outerQuads: (Mesh | null)[];
  innerQuads: (Mesh | null)[];
  stubs: (Mesh | null)[];
  hero: RefObject<Group | null>;
  hemi: RefObject<HemisphereLight | null>;
  amb: RefObject<AmbientLight | null>;
  sun: RefObject<DirectionalLight | null>;
  lamps: (PointLight | null)[];
  cam: {
    pos: Vector3;
    at: Vector3;
    space: RefObject<SpaceId>;
    snap: RefObject<boolean>;
    lastHero: RefObject<SpaceId>;
  };
}

/** Puts a space's mood on the lights and lights its torches nearest the eye. */
function applyMood(c: Ctx, space: SpaceId, eye: Vector3, t: number, shadows: boolean) {
  const mood = MOODS[space];
  const h = c.hemi.current;
  if (h) {
    h.color.set(mood.sky);
    h.groundColor.set(mood.ground);
    h.intensity = mood.hemi;
  }
  const a = c.amb.current;
  if (a) {
    a.color.set(mood.ambient);
    a.intensity = mood.ambientK;
  }
  const s = c.sun.current;
  if (s) {
    s.color.set(mood.sun);
    s.intensity = mood.sunK;
    s.castShadow = shadows;
  }
  c.fog.color.set(mood.fog);
  c.fog.near = mood.fogNear;
  c.fog.far = mood.fogFar;
  c.background.set(mood.background);
  // The figures' own light (their skin is lit by these, not by the scene's lights alone).
  creatureLight.uSunColor.value.set(mood.sun).multiplyScalar(Math.min(1.2, mood.sunK / 2));
  creatureLight.uRimColor.value.set(mood.sky);
  const torches = c.torchesOf[space] ?? [];
  // The nearest torches: real lights for a few, the shaders' glow for more.
  const near = torches
    .map((l, i) => ({ i, d: Math.hypot(l.x - eye.x, l.z - eye.z) }))
    .sort((p, q) => p.d - q.d);
  torchUniforms.uTorch.value.forEach((v, k) => {
    const n = near[k];
    const l = n ? torches[n.i] : undefined;
    if (l && n) {
      v.set(l.x + l.ox * 0.3, l.y + 0.3, l.z + l.oz * 0.3);
      torchUniforms.uTorchK.value[k] = flicker(t, n.i * 1.37);
    } else {
      v.set(1e4, 0, 1e4);
      torchUniforms.uTorchK.value[k] = 0;
    }
  });
  c.lamps.forEach((light, k) => {
    if (!light) return;
    const n = near[k];
    const l = n ? torches[n.i] : undefined;
    if (l && n) {
      light.position.set(l.x + l.ox * 0.25, l.y + 0.35, l.z + l.oz * 0.25);
      light.color.set(mood.lamp);
      light.intensity = mood.lampK * flicker(t, n.i * 1.37);
    } else light.intensity = 0;
  });
}

/**
 * Shows one space only. In a picture (seen through a doorway) no doorway shows another
 * picture: the rotunda's other doors show dark passages instead (not the one looked through).
 */
function showOnly(
  c: Ctx,
  space: SpaceId,
  picture: boolean,
  through: SpaceId | null,
  heroSpace: SpaceId,
  first: boolean,
) {
  for (const [id, g] of Object.entries(c.groups)) if (g) g.visible = id === space;
  c.outerQuads.forEach((q) => {
    if (q) q.visible = !picture;
  });
  c.innerQuads.forEach((q) => {
    if (q) q.visible = !picture;
  });
  c.stubs.forEach((s, i) => {
    if (s) s.visible = picture && c.portals[i]?.room !== through;
  });
  const h = c.hero.current;
  if (h) h.visible = heroSpace === space && !first;
}

/** One frame: the hero's step, the camera, the pictures in the doorways, the lights. */
function step(c: Ctx, t: number, rawDt: number) {
  const { plan, open, camera, gl } = c;
  if (!c.inside) return;
  const dt = Math.min(rawDt, 0.05);
  const input = c.active
    ? c.readInput()
    : { forward: 0, turn: 0, run: false, interact: false, fire: false, cloud: false, trap: false };
  const w = walk(c.walkerRef.current, input, dt, plan, open, c.solids);
  c.walkerRef.current = w;
  c.onStep(w, input.interact);
  const { pos, at: look0 } = c.cam;
  // The smoothed camera lives in the hero's frame: moved along when the hero changes space.
  if (w.space !== c.cam.lastHero.current) {
    const from = c.cam.lastHero.current;
    for (const p of [pos, look0]) {
      const q = across(plan, from, w.space, { x: p.x, z: p.z });
      if (q) p.set(q.x, p.y, q.z);
    }
    c.cam.lastHero.current = w.space;
  }
  const h = c.hero.current;
  if (h) {
    h.position.set(w.x, 0, w.z);
    h.rotation.y = w.angle;
    const hh = heroHandle(h);
    if (hh)
      driveHero(hh, {
        dt,
        time: w.stride,
        moving: Math.abs(input.forward) > 0.01,
        running: input.run,
        riding: false,
        aim: 0,
        crouch: 0,
      });
  }
  const moving = Math.abs(input.forward) > 0.01 || Math.abs(input.turn) > 0.01;
  if (c.active) settleLook(look, dt, moving, input.run);
  const cam = museumCamera(plan, open, w, cameraView, c.active ? look : STILL);
  const ease = c.cam.snap.current ? 1 : 1 - Math.exp(-dt * (cam.first ? 20 : 8));
  c.cam.snap.current = false;
  pos.lerp(_want.set(cam.x, cam.y, cam.z), ease);
  look0.lerp(_want.set(cam.at.x, cam.at.y, cam.at.z), ease);
  // The eye may stand in the space behind the hero (through the doorway just walked).
  const where = spaceOf(plan, open, w.space, { x: pos.x, z: pos.z });
  const lookAt = across(plan, w.space, where.space, { x: look0.x, z: look0.z }) ?? look0;
  const eyeSpace = where.space;
  c.cam.space.current = eyeSpace;
  camera.position.set(where.at.x, pos.y, where.at.z);
  camera.lookAt(lookAt.x, look0.y, lookAt.z);
  camera.updateMatrixWorld();
  debugApi.museumCamera ??= () => {
    const d = camera.getWorldDirection(new Vector3());
    return {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      up: d.y,
      space: c.cam.space.current,
    };
  };
  // The sun's shadows follow the hero (a small map, sharp where it matters).
  const s = c.sun.current;
  if (s) {
    const spot = w.space === eyeSpace ? { x: w.x, z: w.z } : where.at;
    const [fx, fy, fz] = MOODS[eyeSpace].sunFrom;
    const k = 34 / Math.hypot(fx, fy, fz);
    s.position.set(spot.x + fx * k, fy * k, spot.z + fz * k);
    s.target.position.set(spot.x, 0, spot.z);
    s.target.updateMatrixWorld();
  }
  const u = c.mats.flame.uniforms;
  if (u.uTime) u.uTime.value = t;
  const beam = c.mats.beam.uniforms;
  if (beam.uTime) beam.uTime.value = t;
  const caustic = c.mats.caustic.uniforms;
  if (caustic.uTime) caustic.uTime.value = t;
  // The sun through the dome's eye is stronger the more of the museum is repaired.
  if (beam.uStrength) beam.uStrength.value = 0.45 + 0.55 * c.share;
  if (u.uRich) u.uRich.value = c.high ? 1 : 0;

  // The doorways in sight: the space beyond drawn into a picture each (the biggest first).
  gl.getDrawingBufferSize(_size);
  c.pool.size(_size.x, _size.y);
  // Doorways apart on the screen share a picture (each reads only its own part of it).
  let n = 0;
  c.portals.forEach((p, i) => {
    const inner = eyeSpace === p.room;
    if (eyeSpace !== 'rotunda' && !inner) return;
    const slot = SHOWN[n];
    if (!slot || !screenRect(inner ? p.inner : p.outer, camera, _size.x, _size.y, slot.rect))
      return;
    slot.i = i;
    slot.inner = inner;
    slot.area = slot.rect.z * slot.rect.w;
    n++;
  });
  // The biggest first (a few, sorted in place).
  for (let k = 1; k < n; k++)
    for (let j = k; j > 0; j--) {
      const x = SHOWN[j];
      const y = SHOWN[j - 1];
      if (!x || !y || y.area >= x.area) break;
      SHOWN[j] = y;
      SHOWN[j - 1] = x;
    }
  const before = gl.getRenderTarget();
  const autoShadow = gl.shadowMap.autoUpdate;
  gl.shadowMap.autoUpdate = false;
  c.portals.forEach((p) => {
    const um = (eyeSpace === p.room ? p.innerMat : p.outerMat).uniforms.uMap;
    if (um) um.value = null;
  });
  for (let k = 0; k < n; k++) {
    const sh = SHOWN[k];
    const p = sh ? c.portals[sh.i] : undefined;
    if (!sh || !p) continue;
    sh.picture = -1;
    for (let q = 0; q < c.pool.list.length && sh.picture < 0; q++) {
      let free = true;
      for (let j = 0; j < k && free; j++) {
        const o = SHOWN[j];
        if (o?.picture === q && overlaps(o.rect, sh.rect)) free = false;
      }
      if (free) sh.picture = q;
    }
    const rt = c.pool.list[sh.picture];
    if (!rt) continue;
    const mat = sh.inner ? p.innerMat : p.outerMat;
    const target: SpaceId = sh.inner ? 'rotunda' : p.room;
    c.pcam.projectionMatrix.copy(camera.projectionMatrix);
    c.pcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    c.pcam.matrixWorld.multiplyMatrices(sh.inner ? p.toRotunda : p.toRoom, camera.matrixWorld);
    c.pcam.matrixWorldInverse.copy(c.pcam.matrixWorld).invert();
    _v.setFromMatrixPosition(c.pcam.matrixWorld);
    showOnly(c, target, true, p.room, w.space, cam.first);
    applyMood(c, target, _v, t, false);
    rt.scissor.copy(sh.rect);
    rt.scissorTest = true;
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(c.scene, c.pcam);
    const uMap = mat.uniforms.uMap;
    const uSize = mat.uniforms.uSize;
    if (uMap) uMap.value = rt.texture;
    if (uSize) (uSize.value as Vector2).set(_size.x, _size.y);
  }
  gl.setRenderTarget(before);
  gl.shadowMap.autoUpdate = autoShadow;
  // The space the eye is in, drawn next by the frame.
  showOnly(c, eyeSpace, false, null, w.space, cam.first);
  applyMood(c, eyeSpace, camera.position, t, c.high);
  // In the vestibule the daylight of the front door comes in (as in the valley's one).
  const porch =
    eyeSpace === 'rotunda'
      ? Math.min(1, Math.max(0, (-(plan.rotunda.r + WALL) - camera.position.z) / 4))
      : 0;
  if (porch > 0) {
    const h = c.hemi.current;
    const a = c.amb.current;
    if (h) h.intensity += (1.5 - h.intensity) * porch;
    if (a) a.intensity += (0.7 - a.intensity) * porch;
  }
  walkOut(c, w, eyeSpace, lookAt.x, look0.y, lookAt.z);
}

/**
 * Out through the vestibule: when the camera has come into it behind the hero walking out
 * (or the hero is at the front door), the valley goes on from the same spot and view.
 */
function walkOut(c: Ctx, w: Walker, eyeSpace: SpaceId, ax: number, ay: number, az: number) {
  const front = museumPass.front;
  if (c.out.done || !front || w.space !== 'rotunda') return;
  const wall = -(c.plan.rotunda.r + WALL);
  const inside = (x: number, z: number) => z < wall - 0.05 && Math.abs(x) < VESTIBULE_HALF - 0.05;
  if (!inside(w.x, w.z)) return;
  const eye = c.camera.position;
  const camIn = eyeSpace === 'rotunda' && inside(eye.x, eye.z) && eye.y < VESTIBULE_HIGH - 0.2;
  const door = w.z < wall - VESTIBULE - 0.3;
  // Out short of the middle (in is past it: turning round in the middle changes nothing).
  const depth = w.z - (wall - VESTIBULE);
  if (!((camIn && Math.cos(w.angle) < 0 && depth < VESTIBULE / 2) || door)) return;
  c.out.done = true;
  const { site, ground } = front;
  const e = museumToFront(site, ground, eye);
  const a = museumToFront(site, ground, { x: ax, y: ay, z: az });
  museumPass.back = { pos: new Vector3(e.x, e.y, e.z), at: new Vector3(a.x, a.y, a.z) };
  const h = museumToFront(site, ground, { x: w.x, y: 0, z: w.z });
  c.onExit({ x: h.x, z: h.z, angle: headingToFront(site, w.angle) });
}

/**
 * The museum, a scene of its own: the rotunda and every repaired hall, each in its own frame
 * (only the space the eye is in is drawn, and the doorways in sight show the spaces beyond),
 * the hero walking from one into another, the camera following.
 */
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
  inside,
  keepSpot = false,
  onStep,
  onExit,
}: SceneProps) {
  const { camera, gl, scene } = useThree();
  const high = quality !== 'low';
  const ultra = quality === 'ultra';
  const mats = useMemo<Materials>(
    () => ({
      floor: floorMaterial(),
      stone: stoneMaterial(1),
      ceiling: stoneMaterial(0.6),
      bronze: bronzeMaterial(),
      wood: woodMaterial(),
      decor: new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
      glass: glassMaterial(),
      sky: domeSkyMaterial(),
      diorama: dioramaMaterial(),
      caustic: causticMaterial(),
      bulb: new MeshBasicMaterial({ color: '#ffd68a' }),
      beam: shaftMaterial(),
      growth: growthMaterial(),
      // The vestibule (unlit, a shade darker: the valley's one is seen through its haze).
      outside: new MeshBasicMaterial({ vertexColors: true, fog: false, color: '#f2f2f2' }),
      stub: new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }),
      flame: flameMaterial(),
      bone: boneMaterial(),
      chalk: chalkMaterial(),
    }),
    [],
  );
  const rooms = useMemo(() => plan.rooms.filter((r) => open.includes(r.id)), [plan, open]);
  const rotunda = useMemo(() => rotundaGeometry(plan, open), [plan, open]);
  const roomGeos = useMemo(() => rooms.map((r) => roomGeometry(r)), [rooms]);
  const skeletons = useMemo(
    () => rooms.map((r) => hallBones(r, (s, part) => placed[boneId(s, part)] === true)),
    [rooms, placed],
  );
  useEffect(
    () => () => {
      for (const s of skeletons) {
        s.bones.dispose();
        s.chalk.dispose();
      }
    },
    [skeletons],
  );
  const tools = useMemo(() => toolsGeometry(), []);
  // The bronze T-rex on the fountain's plinth: its new body, standing still (loaded at once).
  const [statue, setStatue] = useState<{
    body: BufferGeometry;
    ivory: BufferGeometry;
    k: number;
  } | null>(null);
  useEffect(() => {
    let live = true;
    void loadCreature('trex').then((a) => {
      if (!live) return;
      a.near.computeBoundingBox();
      const b = a.near.boundingBox;
      const long = b ? b.max.z - b.min.z : 10;
      const high = b ? b.max.y - b.min.y : 4;
      setStatue({ body: a.near, ivory: a.ivory, k: Math.min(5.4 / long, 4.2 / high) });
    });
    return () => {
      live = false;
    };
  }, []);
  const stub = stubGeometry();
  // The figures of finished skeletons: their spots are fixed by the plan (not by what is done).
  const spotsOf = useMemo(() => new Map(plan.rooms.map((r) => [r.id, figureSpots(r)])), [plan]);
  const done = useMemo(
    () =>
      plan.rooms.flatMap((r) =>
        r.pedestals
          .map((p) => p.species)
          .filter((sp) => BONE_PARTS.every((part) => placed[boneId(sp, part)] === true)),
      ),
    [plan, placed],
  );
  const standing = useMemo(() => {
    const out = new Map<SpaceId, FigureSpot[]>();
    for (const [id, spots] of spotsOf)
      out.set(
        id,
        done.flatMap((sp) => spots.get(sp) ?? []),
      );
    return out;
  }, [spotsOf, done]);
  // (the figures' podiums are solid in the plan's own, standing on them or not)
  const solids = useMemo(
    () => solidsOf(plan, toolsTaken, propSolids(plan.rooms)),
    [plan, toolsTaken],
  );
  // A bronze lamp lit on the pedestal of every finished skeleton.
  const pedestalLamps = useMemo(() => {
    const out = new Map<
      SpaceId,
      { torches: Torch[]; bronze: BufferGeometry; glass: BufferGeometry; flames: BufferGeometry }
    >();
    for (const r of rooms) {
      const list = standing.get(r.id) ?? [];
      // (its light a little further out, away from the figure)
      const torches: Torch[] = list.map((f) => {
        const d = Math.hypot(f.lamp.x - f.x, f.lamp.z - f.z) || 1;
        return {
          x: f.lamp.x,
          y: 2.15,
          z: f.lamp.z,
          ox: (f.lamp.x - f.x) / d,
          oz: (f.lamp.z - f.z) / d,
        };
      });
      const bronze: Part[] = [];
      const glass: Part[] = [];
      const bulbs: Part[] = [];
      for (const t of torches) {
        bronze.push(
          { size: [0.3, 0.06, 0.3], position: [t.x, 1.17, t.z], color: '#8a5a2a' },
          { size: [0.06, 0.75, 0.06], position: [t.x, 1.55, t.z], color: '#a7753e' },
          { size: [0.3, 0.05, 0.3], position: [t.x, 1.93, t.z], color: '#a7753e' },
          { size: [0.34, 0.06, 0.34], position: [t.x, 2.45, t.z], color: '#a7753e' },
        );
        glass.push({ size: [0.26, 0.46, 0.26], position: [t.x, 2.18, t.z], color: '#ffffff' });
        bulbs.push({ size: [0.14, 0.24, 0.14], position: [t.x, 2.16, t.z], color: '#ffffff' });
      }
      out.set(r.id, {
        torches,
        bronze: mergeParts(bronze),
        glass: mergeParts(glass),
        // A glowing bulb, not a flame: a hundred flames with their glow cost too much.
        flames: mergeParts(bulbs),
      });
    }
    return out;
  }, [rooms, standing]);
  useEffect(
    () => () => {
      for (const l of pedestalLamps.values()) {
        l.bronze.dispose();
        l.glass.dispose();
        l.flames.dispose();
      }
    },
    [pedestalLamps],
  );
  const torchesOf = useMemo(() => {
    const out: Partial<Record<SpaceId, Torch[]>> = { rotunda: rotunda.torches };
    rooms.forEach((r, i) => {
      out[r.id] = [...(roomGeos[i]?.torches ?? []), ...(pedestalLamps.get(r.id)?.torches ?? [])];
    });
    return out;
  }, [rotunda, rooms, roomGeos, pedestalLamps]);

  // The doorways: on the rotunda's side and in each hall, a picture material each.
  const portals = useMemo(
    () =>
      rooms.map((r) => ({
        room: r.id,
        toRoom: roomMatrix(r.angle).invert(),
        toRotunda: roomMatrix(r.angle),
        outer: doorCorners(r.angle, true),
        inner: doorCorners(r.angle, false),
        outerMat: portalMaterial(),
        innerMat: portalMaterial(),
      })),
    [rooms],
  );
  const pool = useMemo(() => new PicturePool(PICTURES), []);
  useEffect(
    () => () => {
      pool.dispose();
      for (const p of portals) {
        p.outerMat.dispose();
        p.innerMat.dispose();
      }
    },
    [pool, portals],
  );

  const groups = useRef<Partial<Record<SpaceId, Group | null>>>({});
  const outerQuads = useRef<(Mesh | null)[]>([]);
  const innerQuads = useRef<(Mesh | null)[]>([]);
  const stubs = useRef<(Mesh | null)[]>([]);
  const hero = useRef<Group>(null);
  const hemi = useRef<HemisphereLight>(null);
  const amb = useRef<AmbientLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const lamps = useRef<(PointLight | null)[]>([]);
  const lampCount = ultra ? 6 : high ? 4 : 2;
  const fog = useMemo(() => new Fog('#221d18', 40, 160), []);
  const background = useMemo(() => new Color('#1d1a17'), []);
  const pcam = useMemo(() => {
    const c = new PerspectiveCamera();
    c.matrixAutoUpdate = false;
    c.matrixWorldAutoUpdate = false;
    return c;
  }, []);

  const ctx = useRef<Ctx | null>(null);
  const standIns = useRef<Group>(null);
  // Every shader ahead: for the screen and for the pictures, with and without shadows.
  const [warmed, setWarmed] = useState(false);
  // Again whenever a hall opens (its meshes are new: drawn once, unseen, before it is walked in).
  const roomsKey = rooms.map((r) => r.id).join();
  // (none yet at first: with no hall open the key is empty too, and the first warm-up is needed)
  const warm = useRef<string | null>(null);
  useEffect(() => {
    if (warm.current === roomsKey) return;
    warm.current = roomsKey;
    const all = () => {
      if (standIns.current) standIns.current.visible = true;
      for (const g of Object.values(groups.current)) if (g) g.visible = true;
      for (const q of [...outerQuads.current, ...innerQuads.current, ...stubs.current])
        if (q) q.visible = true;
    };
    all();
    // The painted worlds go up to the card now, not when the first hall opens.
    if (mats.diorama.map) gl.initTexture(mats.diorama.map);
    const picture = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    const before = gl.getRenderTarget();
    const s = sun.current;
    // On the screen and into a target (the doorways' pictures, and the view itself when the
    // effects draw it first), each with the sun's shadows and without.
    const jobs: Promise<unknown>[] = [];
    for (const target of [before, picture])
      for (const shadows of high ? [true, false] : [false]) {
        gl.setRenderTarget(target);
        if (s) s.castShadow = shadows;
        jobs.push(gl.compileAsync(scene, camera));
      }
    if (s) s.castShadow = high;
    gl.setRenderTarget(before);
    void Promise.all(jobs).then(() => {
      // Then everything drawn once, unseen, into each kind of target: the graphics driver
      // finishes a shader only at its first real draw (a hitch on walking into the first hall
      // otherwise). Into the effects' own kind of target too (many samples, a depth picture).
      all();
      const culled: Object3D[] = [];
      scene.traverse((o) => {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          culled.push(o);
        }
      });
      const view = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
      view.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
      for (const target of [picture, view, before])
        for (const shadows of high ? [true, false] : [false]) {
          gl.setRenderTarget(target);
          if (s) s.castShadow = shadows;
          gl.render(scene, camera);
        }
      if (s) s.castShadow = high;
      gl.setRenderTarget(before);
      gl.clear();
      for (const o of culled) o.frustumCulled = true;
      view.dispose();
      if (standIns.current) standIns.current.visible = false;
      picture.dispose();
      setWarmed(true);
    });
  }, [gl, scene, camera, high, mats, roomsKey]);

  const advance = useThree((st) => st.advance);
  const firstFrame = useRef<string | null>(null);
  // The round hall seen from its way out, for the valley's vestibule (again when a door opens).
  const shooter = useMemo(() => new CubeShooter(ROTUNDA_SHOT), []);
  useEffect(
    () => () => {
      shooter.dispose();
    },
    [shooter],
  );
  useEffect(() => {
    const c = ctx.current;
    if (!warmed || !c || inside) return;
    const R = plan.rotunda.r;
    shooter.restart(_v.set(0, 1.8, -R + 1.5));
    showOnly(c, 'rotunda', true, null, 'rotunda', true);
    applyMood(c, 'rotunda', _v, 0, false);
    while (!shooter.step(gl, scene)) {
      /* six faces at once: nobody is looking */
    }
    // Then the first frame inside, once, drawn unseen the way the game draws it (the effects
    // too): the round hall in its own light on the screen. The driver finishes a shader only at
    // its first real draw, and walking in would wait for that otherwise.
    if (firstFrame.current !== roomsKey) {
      firstFrame.current = roomsKey;
      showOnly(c, 'rotunda', false, null, 'rotunda', false);
      applyMood(c, 'rotunda', _v.set(plan.start.x, 1.6, plan.start.z), 0, high);
      const culled: Object3D[] = [];
      scene.traverse((o) => {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          culled.push(o);
        }
      });
      advance(performance.now());
      for (const o of culled) o.frustumCulled = true;
    }
    void shooter.read(gl, { centre: [0, 1.8, 0], radius: R - 0.3 }).then((shot) => {
      if (shot) museumPass.rotunda = shot;
    });
  }, [warmed, inside, open, plan, gl, scene, shooter, advance, roomsKey, high]);

  // The valley through the way out (its snapshot, when the valley has taken one).
  const valleyWindow = useMemo(() => snapshotMaterial(), []);
  const valleySeen = useRef({ version: 0, cube: null as CubeTexture | null });

  const camPos = useRef(new Vector3());
  const camAt = useRef(new Vector3());
  const camSpace = useRef<SpaceId>('rotunda');
  const snap = useRef(true);
  const lastHeroSpace = useRef<SpaceId>('rotunda');
  const outRef = useRef({ done: false });
  // Coming in: on from the spot and the view the valley had (the vestibules are the same).
  useLayoutEffect(() => {
    if (!inside) return;
    outRef.current.done = false;
    const entry = museumPass.entry;
    museumPass.entry = null;
    lastHeroSpace.current = 'rotunda';
    if (entry) {
      walkerRef.current = entry.walker;
      camPos.current.copy(entry.cam.pos);
      camAt.current.copy(entry.cam.at);
      snap.current = false;
    } else {
      // In by E at the door (or a showcase, which puts the hero where it wants).
      if (!keepSpot) walkerRef.current = { ...plan.start, space: 'rotunda', stride: 0 };
      snap.current = true;
    }
    // The valley's snapshot on the way out.
    const shot = museumPass.valley;
    const front = museumPass.front;
    const seen = valleySeen.current;
    if (shot && front && shot.version !== seen.version) {
      seen.version = shot.version;
      seen.cube = showShot(valleyWindow, shot, seen.cube);
      matrixOf(
        frontMatrix(front.site, front.ground),
        valleyWindow.uniforms.uToShot?.value as Matrix4,
      ).invert();
    }
  }, [inside, plan, walkerRef, valleyWindow, keepSpot]);

  // What a frame works with, put together after each render (refs are read outside of it).
  useLayoutEffect(() => {
    ctx.current = {
      inside,
      share: open.filter((h) => h !== 'entrance').length / 10,
      onExit,
      out: outRef.current,
      plan,
      open,
      active,
      readInput,
      onStep,
      walkerRef,
      solids,
      high,
      camera: camera as PerspectiveCamera,
      gl,
      scene,
      mats,
      portals,
      pool,
      pcam,
      fog,
      background,
      torchesOf,
      groups: groups.current,
      outerQuads: outerQuads.current,
      innerQuads: innerQuads.current,
      stubs: stubs.current,
      hero,
      hemi,
      amb,
      sun,
      lamps: lamps.current,
      cam: {
        pos: camPos.current,
        at: camAt.current,
        space: camSpace,
        snap,
        lastHero: lastHeroSpace,
      },
    };
  });

  useFrame((state, rawDt) => {
    if (ctx.current) step(ctx.current, state.clock.elapsedTime, rawDt);
  });

  const rotundaPortals = portals;
  return (
    <>
      <primitive object={fog} attach="fog" />
      <primitive object={background} attach="background" />
      <hemisphereLight ref={hemi} args={['#f6e6cc', '#4a3c2e', 0.7]} />
      <ambientLight ref={amb} intensity={0.14} color="#ffe0b8" />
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
            lamps.current[i] = l;
          }}
          color="#ff9f52"
          intensity={13}
          distance={16}
          decay={2}
        />
      ))}
      <group
        name="space-rotunda"
        ref={(g) => {
          groups.current.rotunda = g;
        }}
      >
        <SpaceMeshes g={rotunda} m={mats} high={high} />
        {statue && (
          <group
            position={[0, PLINTH_TOP, 0]}
            rotation={[0, Math.PI + 0.45, 0]}
            scale={statue.k}
            name="museum-statue"
          >
            <mesh geometry={statue.body} material={mats.bronze} castShadow={high} />
            <mesh geometry={statue.ivory} material={mats.bronze} />
          </group>
        )}
        {!toolsTaken && (
          <mesh
            geometry={tools}
            material={mats.decor}
            position={[plan.tools.x, 0, plan.tools.z]}
            castShadow={high}
            name="museum-tools"
          />
        )}
        {/* The valley through the front door at the end of the vestibule (its snapshot). */}
        <mesh
          material={valleyWindow}
          position={[0, VESTIBULE_HIGH / 2, -(plan.rotunda.r + WALL) - VESTIBULE - 0.97]}
          name="museum-valley"
        >
          <planeGeometry args={[DOOR, VESTIBULE_HIGH]} />
        </mesh>
        {plan.rooms
          .filter((r) => !open.includes(r.id))
          .map((r) => (
            // Behind the fallen stones of a closed door: a dark passage.
            <mesh
              key={r.id}
              geometry={stub}
              material={mats.stub}
              position={new Vector3().setFromMatrixPosition(roomMatrix(r.angle))}
              rotation={[0, r.angle, 0]}
            />
          ))}
        {rotundaPortals.map((p, i) => {
          const r = roomOf(plan, p.room);
          if (!r) return null;
          const pos = new Vector3().setFromMatrixPosition(p.toRotunda);
          return (
            <group key={p.room} position={pos} rotation={[0, r.angle, 0]}>
              <mesh
                ref={(m) => {
                  outerQuads.current[i] = m;
                }}
                material={p.outerMat}
                position={[0, DOOR_HIGH / 2, 0.02]}
                rotation={[0, Math.PI, 0]}
                frustumCulled={false}
              >
                <planeGeometry args={[DOOR, DOOR_HIGH]} />
              </mesh>
              <mesh
                ref={(m) => {
                  stubs.current[i] = m;
                }}
                geometry={stub}
                material={mats.stub}
              />
            </group>
          );
        })}
      </group>
      {rooms.map((r, i) => {
        const g = roomGeos[i];
        const sk = skeletons[i];
        if (!g) return null;
        return (
          <group
            key={r.id}
            name={`space-${r.id}`}
            visible={false}
            ref={(gr) => {
              groups.current[r.id] = gr;
            }}
          >
            <SpaceMeshes g={g} m={mats} high={high} />
            {sk && (
              <mesh
                geometry={sk.bones}
                visible={drawn(sk.bones)}
                material={mats.bone}
                castShadow={high}
                receiveShadow
              />
            )}
            {sk && (
              <mesh
                geometry={sk.chalk}
                visible={drawn(sk.chalk)}
                material={mats.chalk}
                renderOrder={2}
              />
            )}
            <Figures
              spots={spotsOf.get(r.id) ?? NO_SPOTS}
              done={done}
              here={() => walkerRef.current.space === r.id}
            />
            <PedestalLamps l={pedestalLamps.get(r.id)} m={mats} />
            <mesh
              ref={(m) => {
                innerQuads.current[i] = m;
              }}
              material={portals[i]?.innerMat ?? mats.stub}
              position={[0, DOOR_HIGH / 2, -0.02]}
              frustumCulled={false}
            >
              <planeGeometry args={[DOOR, DOOR_HIGH]} />
            </mesh>
          </group>
        );
      })}
      <MuseumProbe />
      {/* Every material once, for the shaders made ready at the start (bones and chalk too,
          before the first bone is put on; hidden after). */}
      <group ref={standIns} visible={false}>
        {Object.values(mats).map((m: Material, i) => (
          <mesh key={i} geometry={STAND_IN} material={m} frustumCulled={false} />
        ))}
      </group>
      <group ref={hero}>
        <Hero outfit={outfit} />
      </group>
      {high && <MuseumEffects ao={ultra} />}
    </>
  );
}
