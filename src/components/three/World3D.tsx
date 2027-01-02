import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  FogExp2,
  Vector3,
  type AmbientLight,
  type DirectionalLight,
  type Group,
  type HemisphereLight,
  type Material,
  type Object3D,
} from 'three';

import { live as airLook } from '@/components/jungle/timeOfDay';
import { GameMines } from '@/components/towns/GameMines';
import { airFrame, airGloom } from '@/components/world/airFrame';
import { CutTrees } from '@/components/world/CutTrees';
import { dinoAssets } from '@/components/world/dinoAssets';
import { hybridsRead } from '@/components/world/hybridAssets';
import { landInfo } from '@/components/world/landManager';
import { LAND_DETAIL } from '@/components/world/landNodes';
import { plantStreamInfo } from '@/components/world/plantStream';
import { WorldAir } from '@/components/world/WorldAir';
import { WorldCritters } from '@/components/world/WorldCritters';
import { WorldLand } from '@/components/world/WorldLand';
import { WorldPlants } from '@/components/world/WorldPlants';
import { WorldShafts } from '@/components/world/WorldShafts';
import { WorldSky } from '@/components/world/WorldSky';
import { WorldSteps } from '@/components/world/WorldSteps';
import { WorldWonders } from '@/components/world/WorldWonders';
import type { DigSite } from '@/game/arch';
import { engine as soundEngine } from '@/game/audio/engine';
import { listen } from '@/game/audio/listen';
import { pagesGone, type Diary } from '@/game/diary';
import { previewBuild } from '@/game/farm/buildMode';
import { mergeInput, type PadMove, type PadPresses } from '@/game/gamepad';
import { getGpuState } from '@/game/gpuCheck';
import { getChunks, getStats, noteChunks, publishStats } from '@/game/graphicsStats';
import { mapOf } from '@/game/maps';
import { VESTIBULE, VESTIBULE_HIGH } from '@/game/museumLayout';
import type { Shot } from '@/game/photos';
import { autoStep, type Quality } from '@/game/quality';
import { createRng } from '@/game/rng';
import type { DinoColor, Species } from '@/game/types';
import { cameraSpot, EYE_HEIGHT, keepInTunnel, viewSpot } from '@/game/world3d/camera';
import { cameraView } from '@/game/world3d/cameraView';
import type { DinoSpot } from '@/game/world3d/chunk';
import { dayLight } from '@/game/world3d/dayNight';
import type { Vec2 } from '@/game/world3d/geometry';
import {
  aimTarget,
  needOf,
  spawnDino,
  type Gear,
  type Trap,
  type WildDino,
  FLYERS,
  type Mount as MountKindType,
} from '@/game/world3d/hunt';
import { look, lookElevation, settleLook, tiltSpot } from '@/game/world3d/lookAround';
import { inMine, MINE_VEINS } from '@/game/world3d/mines';
import {
  frontToMuseum,
  headingToMuseum,
  inVestibule,
  museumLift,
  PODIUM,
  vestibuleDepth,
} from '@/game/world3d/museumFront';
import {
  createSim,
  FLY_ALT,
  heroAlt,
  surfaceAt,
  isAirborne,
  interactionLabel,
  nearestInteraction,
  settle,
  stepSim,
  type SimEvent,
  type SimInput,
  type SimState,
  WORK_SECONDS,
} from '@/game/world3d/sim';
import {
  hiddenAt,
  sameSlots,
  streamReady,
  streamStep,
  wantedChunks,
  type ChunkSlot,
} from '@/game/world3d/streaming';
import {
  localWeather,
  SPELL,
  weatherAt,
  type Weather,
  type WeatherNow,
} from '@/game/world3d/weather';
import type { World } from '@/game/world3d/world';
import { debugApi } from '@/hooks/debugApi';
import { useKeyboardInput } from '@/hooks/useKeyboardInput';
import type { Msg } from '@/i18n/msg';

import { Bridges } from './Bridges';
import { Buddy } from './Buddy';
import { cameraBlockers } from './cameraBlockers';
import { FinaleShow, NewKindShow } from './Celebrate';
import { showCamera } from './celebrateShow';
import { ChunkView } from './ChunkView';
import { DigSites } from './DigSites';
import { dinoDetail } from './dinoLod';
import { setDrawLevel } from './drawLevel';
import { Effects } from './Effects';
import { liveLink, type FarmLive, type FarmSceneData } from './farmLive';
import { FarmView } from './FarmView';
import { nearestFire } from './fireLight';
import { LandLight } from './FireView';
import { frameState } from './frameState';
import { GfxProbe } from './gfxLab';
import { useGfx, type GfxOverride } from './gfxSwitches';
import { GpuWatch } from './GpuWatch';
import { Hero } from './Hero';
import { driveHero, heroHandle } from './heroDrive';
import { MaterialWarmers } from './MaterialWarmers';
import { Mount } from './Mount';
import { mountHandle, sitRider } from './mountSeat';
import { MuseumFacade } from './MuseumFacade';
import { museumPass } from './museumSnapshots';
import { PhotoCamera } from './PhotoCamera';
import { Places, type CampScene } from './Places';
import { sharedUniforms } from './seeThrough';
import { setDrawsIntoPicture } from './shadersFirst';
import { ShadowWarmers } from './ShadowWarmers';
import { useQuality } from './useQuality';
import { Volcanoes } from './Volcano';
import { forcedEruption } from './volcanoMaterials';
import { WildDinos, type WildView } from './WildDinos';

export interface HudInfo {
  prompt: Msg | null;
  hour: number;
  courage: number;
  /** The dinosaur the dart gun aims at. */
  target: { species: Species; color: DinoColor; sleepiness: number; need: number } | null;
  /** In build mode: what E would do, and whether it can. */
  build: { ok: boolean; text: Msg } | null;
  /** The weather here, for the little picture by the clock. */
  weather?: Weather;
}

interface DynamicView {
  empty: ReadonlySet<string>;
  /** Wild dinosaurs around (their positions are read every frame from the simulation). */
  wild: WildView[];
  traps: Trap[];
}

/** Ids of things that are gone right now (opened boxes, taken debris, eaten food). */
/** Used crates, piles and food, opened golden crates and flasks of lost labs. */
function emptyIds(
  sim: SimState,
  flasks: Readonly<Record<string, true>> = {},
  diary: Diary = {},
  places: Readonly<Record<string, true>> = {},
): string[] {
  const ids: string[] = [
    ...Object.keys(flasks),
    ...pagesGone(diary),
    // The awake portal arches (kept among the done places).
    ...Object.keys(places).filter((k) => k.startsWith('portal:')),
  ];
  for (const record of [sim.boxes, sim.debris, sim.food]) {
    for (const [id, t] of Object.entries(record)) if (t > sim.time) ids.push(id);
  }
  ids.push(...Object.keys(sim.hunt.gold));
  return ids.sort();
}

const viewKeyOf = (
  sim: SimState,
  flasks?: Readonly<Record<string, true>>,
  diary?: Diary,
  places?: Readonly<Record<string, true>>,
) =>
  `${emptyIds(sim, flasks, diary, places).join('|')}#${sim.hunt.wild
    .map((d) => (d.raid === undefined ? d.id : `${d.id}!`))
    .join('|')}#${sim.hunt.traps.map((t) => t.id).join('|')}`;

const dynamicView = (
  sim: SimState,
  flasks?: Readonly<Record<string, true>>,
  diary?: Diary,
  places?: Readonly<Record<string, true>>,
): DynamicView => ({
  empty: new Set(emptyIds(sim, flasks, diary, places)),
  wild: sim.hunt.wild.map(({ id, species, color, baby, guard, raid, leaving }) => ({
    id,
    species,
    color,
    baby,
    collar: guard !== undefined || raid !== undefined || leaving === true,
    leash: raid !== undefined,
  })),
  traps: sim.hunt.traps,
});

const RIDDEN: readonly Species[] = ['raptor', 'longneck', ...FLYERS];
const isMountKind = (s: Species): s is MountKindType => RIDDEN.includes(s);

/** Keys that act once per press are switched off after the first step. */
const ONE_SHOTS_OFF = { interact: false, fire: false, cloud: false, trap: false } as const;

/** Longest single simulation step, in seconds. */
const MAX_STEP = 1 / 30;
/** New chunks built per frame. */
const CHUNK_BUDGET = 2;

/** The dart gun in the hands, and on the back (over the pack, across the shoulders). */
/** Where the hero was the frame before (the mount's legs step as fast as it really goes). */
const _was = { x: 0, z: 0, speed: 0 };
/** An awake wild dinosaur this close: the gun comes out. */
const GUN_NEAR = 16;
/** Seconds without hunting before the gun goes back. */
const GUN_KEEP = 4;
const sunVec = new Vector3();
/** How long the hero crouches to pick up a caught dinosaur (seconds). */
const CROUCH_TIME = 0.7;

interface LoopProps {
  world: World;
  simRef: RefObject<SimState | null>;
  active: boolean;
  readInput: () => SimInput;
  onEvents: (events: SimEvent[]) => void;
  onHud: (hud: HudInfo) => void;
  onView: (view: DynamicView) => void;
  onSlots: (slots: ChunkSlot[]) => void;
  slots: ChunkSlot[];
  followRef: RefObject<Vec2>;
  start: SimState;
  viewDistance: number;
  /** How far the world is seen from the sky. */
  flyView: number;
  /** Small things (flowers, decor, pickups) come this far out: where the fog hides them. */
  detail: number;
  getGear: () => Gear;
  farmRef: RefObject<FarmLive | null>;
  onBuildPress: (hero: Vec2 & { angle: number }) => void;
  mount: FarmSceneData['riding'];
  outfit: FarmSceneData['outfit'];
  /** Shadow map size and soft edges: nicer shadows on "Beautiful". */
  shadowSize: number;
  softShadows: boolean;
  /** How much thicker than the places' own the haze is (shorter views on lower quality). */
  haze: number;
  /** Walked in through the museum's front door (the camera is in the vestibule). */
  onMuseum?: (() => void) | undefined;
}

/** A chunk that came into sight, or got its small things, at this distance from the hero. */
interface Appear {
  kind: 'chunk' | 'detail';
  d: number;
}

/** Notes what the new slots show that the old ones did not (for the "no pop-in" test). */
function noteAppear(log: Appear[], before: readonly ChunkSlot[], after: readonly ChunkSlot[]) {
  if (log.length > 2000) log.splice(0, 1000);
  const had = new Map(before.map((s) => [s.key, s]));
  for (const s of after) {
    const h = had.get(s.key);
    if (s.shown && !h?.shown) log.push({ kind: 'chunk', d: s.d });
    if (s.lod === 0 && h?.lod !== 0) log.push({ kind: 'detail', d: s.d });
  }
}

/** The axe or the pickaxe swinging now, and for how long (sim.work). */
function workOf(sim: SimState): { kind: 'chop' | 'dig'; t: number } | null {
  const w = sim.work;
  if (!w || sim.time >= w.until) return null;
  return { kind: w.kind, t: WORK_SECONDS - (w.until - sim.time) };
}

let museumCalled = 0;

/**
 * Into the museum through its front door: when the camera has come into the vestibule behind
 * the hero walking in (or the hero is at its end), the museum goes on from the same spot and
 * the same view (its vestibule is the same one).
 */
function museumDoor(
  world: World,
  hero: { x: number; z: number; angle: number },
  eye: Vector3,
  at: Vector3,
  go: () => void,
) {
  const m = world.landmarks.museum;
  if (!inVestibule(m, hero)) return;
  const ground = world.height(m.x, m.z);
  const angle = headingToMuseum(m, hero.angle);
  const camIn = inVestibule(m, eye, 0.05) && eye.y < ground + PODIUM + VESTIBULE_HIGH - 0.2;
  // In past the middle (out is short of it: turning round in the middle changes nothing).
  const depth = vestibuleDepth(m, hero);
  const end = depth > VESTIBULE - 0.9;
  if (!((camIn && Math.cos(angle) > 0 && depth > VESTIBULE / 2) || end)) return;
  const now = performance.now();
  if (now - museumCalled < 1500) return;
  museumCalled = now;
  const h = frontToMuseum(m, ground, { x: hero.x, y: 0, z: hero.z });
  const e = frontToMuseum(m, ground, eye);
  const a = frontToMuseum(m, ground, at);
  museumPass.entry = {
    walker: { space: 'rotunda', x: h.x, z: h.z, angle, stride: 0 },
    cam: { pos: new Vector3(e.x, e.y, e.z), at: new Vector3(a.x, a.y, a.z) },
  };
  go();
}

function GameLoop({
  world,
  simRef,
  active,
  readInput,
  onEvents,
  onHud,
  onView,
  onSlots,
  slots,
  followRef,
  start,
  viewDistance,
  flyView,
  detail,
  getGear,
  farmRef,
  onBuildPress,
  mount,
  outfit,
  shadowSize,
  softShadows,
  haze,
  onMuseum,
}: LoopProps) {
  const rng = useMemo(() => createRng(world.seed ^ 0x5eed), [world]);
  const heroRef = useRef<Group>(null);
  const crouchAt = useRef(-10);
  /** When the hero last hunted, and how far the gun is out (0 on the back, 1 in the hands). */
  const gunAt = useRef(-100);
  const mountRef = useRef<Group>(null);
  const mountKind = mount && isMountKind(mount.species) ? mount.species : null;
  // The drawn height of a flyer: follows the sim's height smoothly (hills come and go below).
  const flyY = useRef(0);
  const sunRef = useRef<DirectionalLight>(null);
  // A new shadow size needs a new shadow map.
  useEffect(() => {
    const sun = sunRef.current;
    if (!sun || sun.shadow.mapSize.x === shadowSize) return;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }, [shadowSize]);
  const hemiRef = useRef<HemisphereLight>(null);
  const ambientRef = useRef<AmbientLight>(null);
  const hudKey = useRef('');
  const viewKey = useRef('');
  const lookAt = useMemo(() => new Vector3(), []);
  const camTarget = useMemo(() => new Vector3(), []);
  const forcedInput = useRef<Partial<SimInput> | null>(null);
  const camSpot = useRef({ distance: 8, height: 5 });
  const snapCamera = useRef(true);
  const slotsRef = useRef(slots);
  const wantedRef = useRef<ChunkSlot[]>([]);
  const appearRef = useRef<Appear[]>([]);

  const three = useThree((st) => st.get);
  useEffect(() => {
    debugApi.world = world;
    debugApi.mineVeins = MINE_VEINS;
    /** What is drawn between the camera and the hero (see cameraBlockers). */
    debugApi.cameraBlockers = () => {
      const g = heroRef.current;
      if (!g) return [];
      const { scene, camera } = three();
      return cameraBlockers(scene, camera, g.getWorldPosition(new Vector3()));
    };
    debugApi.mapOf = mapOf;
    debugApi.look = look;
    debugApi.sim = () => simRef.current;
    debugApi.teleport = (x: number, z: number, angle?: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const spot = settle(world, { x, z }, farmRef.current?.link.rects);
      simRef.current = { ...sim, hero: { ...sim.hero, ...spot, angle: angle ?? sim.hero.angle } };
      snapCamera.current = true;
      // A jump: what comes next is built at once around the new place (not seen coming).
      appearRef.current.length = 0;
    };
    /** What came into sight (a chunk) or got its small things, and how far from the hero. */
    debugApi.appeared = () => appearRef.current;
    /** How far chunks are seen (on foot and flying) and small things come. */
    debugApi.reach = () => ({ view: viewDistance, fly: flyView, detail });
    debugApi.volcanoes = () =>
      world.volcanoes(0, 0, 2400).map((v) => ({ x: v.x, z: v.z, y: world.height(v.x, v.z) }));
    debugApi.erupt = () => {
      forcedEruption.at = frameState.time;
    };
    debugApi.hold = (input: Partial<SimInput> | null) => {
      forcedInput.current = input;
    };
    debugApi.skipTime = (seconds: number) => {
      const sim = simRef.current;
      if (sim) simRef.current = { ...sim, time: sim.time + seconds };
    };
    debugApi.chunks = () => slotsRef.current.filter((s) => s.shown).length;
    /** Every chunk in view is there (fewer on "Fast", it sees less far). */
    debugApi.chunksReady = () =>
      wantedRef.current.length > 0 &&
      streamReady(slotsRef.current, wantedRef.current) &&
      worldSettled();
    /** Puts a wild dinosaur somewhere (tests only). */
    debugApi.placeDino = (spot: DinoSpot, extra?: Partial<WildDino>) => {
      const sim = simRef.current;
      if (!sim) return;
      const dino = { ...spawnDino(spot, sim.time, rng), ...extra };
      const wild = [...sim.hunt.wild.filter((d) => d.id !== spot.id), dino];
      simRef.current = { ...sim, hunt: { ...sim.hunt, wild } };
    };
    /** Sends every wild dinosaur around away for a long time (tests only). */
    debugApi.clearWild = () => {
      const sim = simRef.current;
      if (!sim) return;
      const caught = { ...sim.hunt.caught };
      for (const d of sim.hunt.wild) caught[d.id] = sim.time + 100_000;
      for (const c of world.chunksNear(sim.hero, 400))
        for (const d of c.dinoSpots) caught[d.id] = sim.time + 100_000;
      simRef.current = { ...sim, hunt: { ...sim.hunt, wild: [], caught } };
    };
  }, [world, simRef, rng, farmRef, viewDistance, flyView, detail, three]);

  // Sound: starts on the first press or click (browsers want that), then listens 10 times a
  // second to where the hero is.
  const soundAt = useRef({ x: 0, z: 0, wait: 0, dt: 0, run: false });
  const noticed = useRef(new Set<string>());
  const volcanoSeen = useRef(false);
  // Lightning: when the next flash comes, and the thunder that follows it.
  const storm = useRef({ next: 8, thunderIn: -1, rainbowSaid: -1 });
  useEffect(() => {
    const wake = () => {
      soundEngine.start();
    };
    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    window.addEventListener('gamepadconnected', wake);
    return () => {
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('gamepadconnected', wake);
    };
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    // Tests and the live robot can run the game faster (`__dino.speed`).
    const clockSpeed = typeof debugApi.speed === 'number' ? debugApi.speed : 1;
    const gameDt = Math.min(rawDt, 0.25) * clockSpeed;
    let sim = simRef.current ?? start;
    if (active) {
      const keys = readInput();
      const forced = forcedInput.current;
      let input = forced ? { ...keys, ...forced } : keys;
      // The live robot (`?bot`) holds the keys itself, a new choice every frame.
      const drive = debugApi.drive as ((dt: number) => Partial<SimInput>) | undefined;
      if (drive)
        input = { ...keys, ...ONE_SHOTS_OFF, forward: 0, turn: 0, run: false, ...drive(gameDt) };
      if (forced) forcedInput.current = { ...forced, ...ONE_SHOTS_OFF };
      const gear = getGear();
      const live = farmRef.current;
      // While building, E places the building and the gun stays quiet.
      if (live?.build) {
        if (input.interact) onBuildPress(sim.hero);
        input = { ...input, ...ONE_SHOTS_OFF };
      }
      const farm = liveLink(live);
      // Slow computers get several small steps per frame, so the game keeps its speed
      // and nobody walks through a thin wall.
      const events: SimEvent[] = [];
      const parts = Math.ceil(gameDt / MAX_STEP);
      for (let i = 0; i < parts; i++) {
        const result = stepSim(
          world,
          sim,
          i === 0 ? input : { ...input, ...ONE_SHOTS_OFF },
          gameDt / parts,
          rng,
          gear,
          farm,
        );
        sim = result.sim;
        events.push(...result.events);
      }
      if (events.length > 0) {
        if (events.some((e) => e.type === 'caught')) crouchAt.current = state.clock.elapsedTime;
        onEvents(events);
        soundEngine.onEvents(events);
      }
      soundAt.current.run = input.run;
    } else {
      // The camp, a puzzle or a board is open: the live robot handles it (no time passes).
      (debugApi.drive as ((dt: number) => unknown) | undefined)?.(0);
    }
    simRef.current = sim;
    frameState.time = sim.time;

    const { hero } = sim;
    const heard = soundAt.current;
    heard.wait -= dt;
    heard.dt += dt;
    if (heard.wait <= 0) {
      const moved = Math.hypot(hero.x - heard.x, hero.z - heard.z);
      const here = world.biome(hero.x, hero.z);
      // Tests can ask for a weather (`__dino.forceWeather`).
      const forced = debugApi.forceWeather as WeatherNow | undefined;
      frameState.weather = localWeather(forced ?? weatherAt(world.seed, sim.time), here);
      // The first eruption seen from near enough: a message and a note in the backpack.
      if (
        active &&
        !volcanoSeen.current &&
        frameState.volcano.glow > 0.3 &&
        frameState.volcano.near < 900
      ) {
        volcanoSeen.current = true;
        onEvents([{ type: 'volcano' }]);
      }
      // A mystery place close by: say what it is (once per visit).
      for (const m of world.mysteries()) {
        const near = Math.hypot(m.x - hero.x, m.z - hero.z) < MYSTERY_NOTICE;
        if (near && !noticed.current.has(m.id) && active) {
          noticed.current.add(m.id);
          onEvents([{ type: 'mystery', kind: m.kind }]);
        } else if (!near && Math.hypot(m.x - hero.x, m.z - hero.z) > MYSTERY_NOTICE * 3) {
          noticed.current.delete(m.id);
        }
      }
      soundEngine.update(
        listen(world, {
          hero,
          speed: active && heard.dt > 0 && moved < 30 ? moved / heard.dt : 0,
          running: heard.run,
          flying: isAirborne(hero),
          underRoof: frameState.insideBuilding !== null,
          daylight: frameState.daylight,
          weather: frameState.weather.strength > 0.3 ? frameState.weather.kind : 'clear',
          fireAt: nearestFire(hero.x, hero.z)?.d ?? Infinity,
          wild: sim.hunt.wild,
        }),
        heard.dt,
      );
      heard.x = hero.x;
      heard.z = hero.z;
      heard.wait = 0.1;
      heard.dt = 0;
    }
    followRef.current = { x: hero.x, z: hero.z };
    sharedUniforms.uTime.value = state.clock.elapsedTime;

    // Chunk streaming: unload far chunks, build a couple of new ones per frame.
    // From the sky the world is seen farther (not on "Fast": it would only slow down).
    // Chunks are built a ring ahead (hidden) and kept hidden for a while behind: nothing is
    // built where it can be seen. Small things come only where the fog hides them.
    const reach = isAirborne(hero) ? flyView : viewDistance;
    const inView = wantedChunks(hero, reach, detail);
    wantedRef.current = inView;
    const next = streamStep(slotsRef.current, inView, CHUNK_BUDGET, hero, reach);
    if (!sameSlots(next, slotsRef.current)) {
      noteAppear(appearRef.current, slotsRef.current, next);
      slotsRef.current = next;
      onSlots(next);
    }
    noteChunks(next.filter((s) => s.shown).length, inView.filter((s) => s.shown).length);

    // On the museum's steps and portico the hero stands on the stone, not the ground.
    const land = world.height(hero.x, hero.z) + museumLift(world.landmarks.museum, hero);
    const alt = heroAlt(hero);
    // Absolute height of the flyer (over the ground or a lake's water), eased so that the
    // ground below can change quickly.
    const wantY = surfaceAt(world, hero) + alt;
    flyY.current = alt === 0 ? land : flyY.current + (wantY - flyY.current) * Math.min(1, dt * 5);
    const groundY = alt === 0 ? land : flyY.current;
    const flying = alt > 0.2;
    // On a dinosaur the hero sits in the saddle and the camera rises with them.
    const m = mountRef.current;
    const rider = mountHandle(m);
    const g = heroRef.current;
    if (m) {
      m.position.set(hero.x, groundY, hero.z);
      m.rotation.set(flying && hero.moving ? 0.12 : 0, hero.angle, 0, 'YXZ');
      if (rider) {
        // A flyer beats its wings in the air; on the ground every mount steps as fast as it goes.
        rider.motion.mode = flying ? 'fly' : hero.moving ? 'walk' : 'stand';
        const went = Math.hypot(hero.x - _was.x, hero.z - _was.z) / Math.max(dt, 1e-3);
        _was.speed += (Math.min(went, 40) - _was.speed) * Math.min(1, dt * 8);
        rider.motion.speed = hero.moving ? _was.speed : 0;
        rider.motion.airY = 0;
      }
    }
    _was.x = hero.x;
    _was.z = hero.z;
    const seat = mountKind ? (rider && rider.seat.at.y > 0 ? rider.seat.at.y : 1.6) : 0;
    if (g) {
      // In the saddle: on the top of the back, turned with the mount and its back.
      const sat = m !== null && rider !== null && sitRider(m, rider.seat, g);
      if (!sat) {
        g.position.set(hero.x, groundY, hero.z);
        g.rotation.set(0, hero.angle, 0);
      }
      // The dart rifle comes out for hunting: a dinosaur to aim at, a dart or cloud flying, an
      // awake wild one close by; a few seconds after that it goes back over the shoulder.
      const now = state.clock.elapsedTime;
      const hunting =
        frameState.target !== null ||
        sim.hunt.shots.length > 0 ||
        sim.hunt.clouds.length > 0 ||
        sim.hunt.wild.some(
          (d) => d.mode !== 'sleep' && Math.hypot(d.x - hero.x, d.z - hero.z) < GUN_NEAR,
        );
      if (hunting) gunAt.current = now;
      // Crouching for a moment to pick up a caught dinosaur.
      const since = now - crouchAt.current;
      const crouch = since < CROUCH_TIME ? Math.sin((since / CROUCH_TIME) * Math.PI) : 0;
      const h = heroHandle(g);
      if (h)
        driveHero(h, {
          dt,
          time: now,
          moving: hero.moving,
          running: hero.running,
          riding: seat > 0,
          // The legs round the back as wide as it is; low along the neck in the air.
          ride: sat ? { width: rider.seat.width, low: flying ? 1 : 0 } : null,
          aim: now - gunAt.current < GUN_KEEP ? 1 : 0,
          crouch,
          work: workOf(sim),
        });
    }
    frameState.insideBuilding = flying ? null : (world.buildingAt(hero)?.id ?? null);

    // Camera follows from behind and above, and comes closer when trees or walls are in the way.
    // Inside a house it comes close by itself (the far views show only walls there).
    // Looking around (right mouse button / right stick) turns the camera around the hero and
    // tilts it to the sky; walking, riding or flying brings it back behind the back.
    settleLook(look, dt, hero.moving, hero.running || flying);
    const fx = Math.sin(hero.angle + look.yaw);
    const fz = Math.cos(hero.angle + look.yaw);
    // In a mine's tunnel too: the rock all round leaves room only close behind.
    const indoors =
      frameState.insideBuilding !== null || (!flying && inMine(world.mineAt(hero), hero));
    const view =
      indoors && cameraView.mode !== 'first' && cameraView.mode !== 'close'
        ? { mode: 'close' as const, zoom: Math.min(1, cameraView.zoom) }
        : cameraView;
    // Photo mode looks through the hero's eyes too, so the hero is not in the picture.
    const first = view.mode === 'first' || frameState.photo.on;
    if (g) g.visible = !first;
    if (m) m.visible = !first;
    // Up in the sky trees and walls are below: nothing comes between the camera and the hero.
    const usual = flying ? viewSpot(view) : cameraSpot(world, hero, hero.angle + look.yaw, view);
    const wanted = first ? usual : tiltSpot(usual, look.pitch);
    const current = camSpot.current;
    if (snapCamera.current) Object.assign(current, wanted);
    const closer = wanted.distance < current.distance || wanted.height > current.height;
    const ease = closer ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 2);
    current.distance += (wanted.distance - current.distance) * ease;
    current.height += (wanted.height - current.height) * ease;
    const cam = state.camera;
    const ride = seat * 0.8;
    // Through the eyes: a little in front of the face, so the hat does not get in the way.
    // From the sky the camera hangs farther back and higher, to see the land below.
    const sky = flying ? Math.min(1, alt / FLY_ALT) : 0;
    const back = first ? -0.25 : current.distance + ride * 0.6 + sky * 7;
    camTarget.set(
      hero.x - fx * back,
      groundY + (first ? EYE_HEIGHT + seat * 1.1 : current.height + ride + sky * 4),
      hero.z - fz * back,
    );
    if (look.pitch > 0 && !first) {
      // Low behind the hero to look up: never under the ground.
      camTarget.setY(Math.max(camTarget.y, world.height(camTarget.x, camTarget.z) + 0.45));
    }
    // Out of the museum's door: on from where the museum's camera was.
    const fromMuseum = museumPass.back;
    if (fromMuseum) {
      cam.position.copy(fromMuseum.pos);
      museumPass.back = null;
      snapCamera.current = false;
    }
    if (snapCamera.current || cam.position.distanceTo(camTarget) > 30) {
      cam.position.copy(camTarget);
      snapCamera.current = false;
    } else cam.position.lerp(camTarget, 1 - Math.exp(-dt * (first ? 20 : 8)));
    // In a mine the following camera keeps off the rock and under the beams on the bends.
    if (indoors && !first) keepInTunnel(world, hero, cam.position);
    if (first) {
      lookAt.set(hero.x + fx * 10, camTarget.y - 0.6, hero.z + fz * 10);
    } else
      lookAt.set(
        hero.x + fx * (2 + sky * 8),
        groundY + 1.4 + seat * 0.7 - sky * 3,
        hero.z + fz * (2 + sky * 8),
      );
    // The finale show: the camera flies around the freed Dark Town.
    const showing = showCamera(world);
    if (showing) {
      cam.position.set(...showing.from);
      lookAt.set(...showing.at);
      snapCamera.current = true;
    }
    // Tilted up or down: the same direction around, higher or lower above the horizon.
    if (look.pitch !== 0 && !showing) {
      const dx = lookAt.x - cam.position.x;
      const dz = lookAt.z - cam.position.z;
      const flat = Math.hypot(dx, dz) || 1;
      const e = lookElevation(Math.atan2(lookAt.y - cam.position.y, flat), look.pitch);
      lookAt.set(
        cam.position.x + (dx / flat) * Math.cos(e) * 10,
        cam.position.y + Math.sin(e) * 10,
        cam.position.z + (dz / flat) * Math.cos(e) * 10,
      );
    }
    // Tests can tilt the view up to the sky (`__dino.lookUp`, in metres).
    cam.lookAt(lookAt.x, lookAt.y + ((debugApi.lookUp as number | undefined) ?? 0), lookAt.z);
    if (onMuseum && active && !flying) museumDoor(world, hero, cam.position, lookAt, onMuseum);
    // An eruption near by: the ground trembles a little (the camera only).
    const shake = frameState.volcano.shake;
    if (shake > 0.01) {
      const tt = state.clock.elapsedTime;
      cam.rotateX(Math.sin(tt * 37) * 0.006 * shake);
      cam.rotateY(Math.sin(tt * 29 + 1.3) * 0.005 * shake);
    }
    // Tests: how far up the camera looks (the y of its direction, 1 = straight up).
    debugApi.cameraUp ??= () => cam.getWorldDirection(new Vector3()).y;
    // Tests: where the camera is.
    debugApi.cameraAt ??= () => cam.position.toArray();
    sharedUniforms.uSeeCam.value.copy(cam.position);
    sharedUniforms.uSeeHero.value.set(hero.x, groundY + 1.2, hero.z);

    // Day and night.
    const light = dayLight(sim.time);
    frameState.daylight = light.daylight;
    const [sx, sy, sz] = light.sun;
    const sun = sunRef.current;
    if (sun) {
      sun.position.set(hero.x + sx * 50, groundY + sy * 50, hero.z + sz * 50);
      sun.target.position.set(hero.x, groundY, hero.z);
      sun.target.updateMatrixWorld();
    }
    // The light, sky and haze of the places around, at the game's hour (see WorldAir).
    sunVec.set(sx, sy, sz);
    airFrame(
      world,
      hero.x,
      hero.z,
      light.hour,
      sunVec,
      isAirborne(hero),
      haze,
      state.scene.fog instanceof FogExp2 ? state.scene.fog : null,
      dt,
    );
    if (sun) {
      sun.color.copy(airLook.sun);
      sun.intensity = airLook.sunIntensity;
    }
    const hemi = hemiRef.current;
    if (hemi) {
      hemi.color.copy(airLook.hemiSky);
      hemi.groundColor.copy(airLook.hemiGround);
      hemi.intensity = airLook.hemiIntensity;
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = (0.18 + 0.12 * light.daylight) * (1 - airGloom() * 0.4);
    }
    const w = frameState.weather;
    sharedUniforms.uWind.value +=
      (1 +
        w.strength * (w.kind === 'storm' ? 1.4 : w.kind === 'rain' ? 0.6 : 0) -
        sharedUniforms.uWind.value) *
      Math.min(1, dt);
    const st = storm.current;
    if (w.kind === 'storm' && w.strength > 0.5 && active) {
      st.next -= dt;
      if (st.next <= 0) {
        st.next = 6 + Math.random() * 9;
        frameState.flash = 1;
        st.thunderIn = 0.8 + Math.random() * 2;
      }
    }
    if (st.thunderIn > 0) {
      st.thunderIn -= dt;
      if (st.thunderIn <= 0) soundEngine.onEvents([{ type: 'thunder' }]);
    }
    if (frameState.flash > 0) frameState.flash = Math.max(0, frameState.flash - dt * 5);
    // A rainbow came out: say so, once.
    const spell = Math.floor(sim.time / SPELL);
    if (w.rainbow > 0.3 && st.rainbowSaid !== spell && active) {
      st.rainbowSaid = spell;
      onEvents([{ type: 'rainbow' }]);
    }
    state.scene.background = airLook.fog;

    const live = farmRef.current;
    const preview = live?.build ? previewBuild(live.state, live.plot, live.build, hero) : null;
    const build = preview ? { ok: preview.ok, text: preview.text } : null;
    const prompt =
      build || isAirborne(sim.hero)
        ? null
        : interactionLabel(
            nearestInteraction(
              world,
              sim,
              liveLink(live),
              getGear().labs,
              getGear().diary,
              getGear().places,
              getGear().digs,
            ),
          );
    const hour = Math.floor(light.hour * 6) / 6;
    // No darts from the sky, so nothing to aim at up there.
    const aimed = isAirborne(hero) ? null : aimTarget(sim.hunt, hero, getGear());
    frameState.target = aimed?.id ?? null;
    const target = aimed
      ? {
          species: aimed.species,
          color: aimed.color,
          sleepiness: aimed.sleepiness,
          need: needOf(aimed),
        }
      : null;
    const courage = sim.hunt.courage;
    const weather = frameState.weather.strength > 0.4 ? frameState.weather.kind : 'clear';
    const key = `${JSON.stringify(prompt)}|${hour}|${courage}|${aimed?.id ?? ''}|${aimed?.sleepiness ?? ''}|${JSON.stringify(build?.text)}|${weather}`;
    if (key !== hudKey.current) {
      hudKey.current = key;
      onHud({ prompt, hour, courage, target, build, weather });
    }
    const flasks = getGear().labs;
    const diary = getGear().diary;
    const places = getGear().places;
    const vk = viewKeyOf(sim, flasks, diary, places);
    if (vk !== viewKey.current) {
      viewKey.current = vk;
      onView(dynamicView(sim, flasks, diary, places));
    }
  });

  return (
    <>
      <Hero ref={heroRef} outfit={outfit} name="valley-hero" />
      {mount && mountKind && (
        <Mount
          key={mount.id}
          ref={mountRef}
          species={mountKind}
          color={mount.color}
          parts={mount.hybrid?.parts}
        />
      )}
      <group name="gfx-sky">
        <WorldSky world={world} followRef={followRef} />
      </group>
      {(import.meta.env.DEV || import.meta.env.VITE_DEBUG_API) && (
        <GfxProbe sun={() => sunRef.current} />
      )}
      <hemisphereLight ref={hemiRef} args={['#dff3ff', '#5d7a3a', 0.9]} />
      <ambientLight ref={ambientRef} intensity={0.25} />
      <directionalLight
        ref={sunRef}
        intensity={2.2}
        color="#fff4dc"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-radius={softShadows ? 4 : 1}
        shadow-blurSamples={softShadows ? 16 : 8}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
    </>
  );
}

interface World3DProps {
  world: World;
  /** The live simulation; the game loop writes to it every frame. */
  simRef: RefObject<SimState | null>;
  /** Where to start (a loaded save), or null for a new world. */
  initialSim: SimState | null;
  getGear: () => Gear;
  active: boolean;
  /** The hero is in the museum (its own scene): the valley is not drawn and waits. */
  paused?: boolean;
  /** Walked in through the museum's front door. */
  onMuseum?: () => void;
  onEvents: (events: SimEvent[]) => void;
  onHud: (hud: HudInfo) => void;
  /** What the farm looks like (changes when something is built or moves in). */
  farm: FarmSceneData;
  /** The poachers' camps: which are freed and who sits in the cages. */
  camps: CampScene;
  /** The open dig sites. */
  digs: readonly DigSite[];
  /** The farm for the game loop, read every frame. */
  farmRef: RefObject<FarmLive | null>;
  build: FarmLive['build'];
  onBuildPress: (hero: Vec2 & { angle: number }) => void;
  /** The gamepad's part of the input (walking and button presses). */
  readPad: () => { move: PadMove; presses: PadPresses };
  /** A photo was taken (photo mode, P). */
  onPhoto: (url: string, shot: Shot) => void;
}

interface QualityLook {
  view: number;
  fog: number;
  /**
   * Between these distances from the camera each tuft melts away at its own point (the grass
   * field is laid out around the hero, a few metres off the camera: it ends a bit past this).
   */
  grassFade: [number, number];
  /** Small things (flowers, decor) melt away between these distances. */
  smallFade: [number, number];
  /** Bloom, tone mapping and multisampling. */
  effects: boolean;
  shadowSize: number;
  softShadows: boolean;
  dpr: [number, number];
  flakes: number;
  /** The places' haze times this (the land reaches less far on lower quality). */
  haze: number;
  rain: number;
  /** Beams of sunlight through the jungle leaves. */
  shafts: boolean;
}

const QUALITY: Record<Quality, QualityLook> = {
  ultra: {
    view: 280,
    fog: 0.0065,
    grassFade: [130, 190],
    smallFade: [32, 56],
    effects: true,
    shadowSize: 4096,
    softShadows: true,
    dpr: [1, 2],
    flakes: 800,
    haze: 1,
    rain: 2400,
    shafts: true,
  },
  high: {
    view: 210,
    fog: 0.0085,
    grassFade: [38, 58],
    smallFade: [24, 44],
    effects: true,
    shadowSize: 2048,
    softShadows: false,
    dpr: [1, 1.5],
    flakes: 500,
    haze: 1.1,
    rain: 1600,
    shafts: false,
  },
  low: {
    view: 150,
    fog: 0.012,
    grassFade: [18, 24],
    smallFade: [12, 24],
    effects: false,
    shadowSize: 2048,
    softShadows: false,
    dpr: [1, 1.5],
    flakes: 180,
    haze: 1.5,
    rain: 700,
    shafts: false,
  },
};

/** The quality look with the measuring bench's switches on top (tests only). */
function withGfx(base: QualityLook, gfx: GfxOverride): QualityLook {
  return {
    ...base,
    ...(gfx.dpr !== undefined ? { dpr: [gfx.dpr, gfx.dpr] as [number, number] } : {}),
    ...(gfx.effects !== undefined ? { effects: gfx.effects } : {}),
    ...(gfx.shadowSize !== undefined ? { shadowSize: gfx.shadowSize } : {}),
    ...(gfx.softShadows !== undefined ? { softShadows: gfx.softShadows } : {}),
    ...(gfx.view !== undefined ? { view: gfx.view } : {}),
    ...(gfx.fog !== undefined ? { fog: gfx.fog } : {}),
    ...(gfx.shafts !== undefined ? { shafts: gfx.shafts } : {}),
    ...(gfx.rain !== undefined ? { rain: gfx.rain } : {}),
  };
}

/** A mystery place is noticed (a message about it) this close. */
const MYSTERY_NOTICE = 14;

const WARMUP_SECONDS = 6;
const MEASURE_SECONDS = 4;

/** The land, the plants and the creatures near the start are all there. */
const worldSettled = () =>
  landInfo.settled && plantStreamInfo.settled && dinoAssets.settled && hybridsRead();

/**
 * "Auto": once the world near the start has loaded (loading frames say nothing of the speed),
 * after a warm-up, counts the frames for a few seconds and moves a step up or down
 * (tests can pretend a speed with `__dino.fakeFps`). The F1 panel shows the countdown and the
 * result.
 */
function AutoQuality({ level, onStep }: { level: Quality; onStep: (q: Quality) => void }) {
  const s = useRef({ elapsed: 0, frames: 0, done: false, shownLeft: -1 });
  useFrame((_, dt) => {
    const m = s.current;
    if (m.done || !worldSettled()) return;
    m.elapsed += dt;
    const left = Math.ceil(WARMUP_SECONDS + MEASURE_SECONDS - m.elapsed);
    if (left !== m.shownLeft) {
      m.shownLeft = left;
      publishStats({ measure: { kind: 'wait', left: Math.max(0, left) } });
    }
    if (m.elapsed < WARMUP_SECONDS) return;
    m.frames++;
    const measured = m.elapsed - WARMUP_SECONDS;
    if (measured < MEASURE_SECONDS) return;
    m.done = true;
    const fake = debugApi.fakeFps;
    const fps = typeof fake === 'number' ? fake : m.frames / measured;
    const next = autoStep(level, fps);
    publishStats({ measure: { kind: 'done', fps: Math.round(fps), to: next } });
    if (next) onStep(next);
  });
  return null;
}

/** Twice a second: how the drawing goes, for the F1 panel. */
const PROBE_SECONDS = 0.5;

function StatsProbe({ level, auto }: { level: Quality; auto: boolean }) {
  const get = useThree((st) => st.get);
  const acc = useRef({ time: 0, frames: 0, worst: 0, triangles: 0, calls: 0 });
  useEffect(() => {
    // Count every pass of a frame (shadows, effects), not only the last one.
    const { info } = get().gl;
    info.autoReset = false;
    return () => {
      info.autoReset = true;
    };
  }, [get]);
  useEffect(() => {
    publishStats({ level, auto });
  }, [level, auto]);
  useEffect(() => {
    // For the speed bench: which things use the given shaders (by the shader's number).
    debugApi.shaderUsers = (ids: number[]) => {
      const { gl, scene } = get();
      const out: string[] = [];
      scene.traverse((o) => {
        const { material: m, geometry } = o as {
          material?: Material | Material[];
          geometry?: { type: string };
        };
        if (!m) return;
        for (const mat of Array.isArray(m) ? m : [m]) {
          const prog = (gl.properties.get(mat) as { currentProgram?: { id: number } })
            .currentProgram;
          if (!prog || !ids.includes(prog.id)) continue;
          const path: string[] = [];
          for (let p: Object3D | null = o; p; p = p.parent) {
            if (p.name) path.push(p.name);
          }
          out.push(
            `#${String(prog.id)} ${o.type} ${mat.type} ${geometry?.type ?? '-'} in ${path.join('<') || '?'}`,
          );
        }
      });
      return [...new Set(out)].slice(0, 20);
    };
  }, [get]);
  useEffect(() => {
    // For the speed bench: which shaders exist (to see what a hitch had to build).
    debugApi.programFull = () => (get().gl.info.programs ?? []).map((p) => p.cacheKey);
    debugApi.programNames = () =>
      (get().gl.info.programs ?? []).map((p) =>
        `${p.name} #${String(p.id)} ${p.cacheKey.length > 600 ? `${p.cacheKey.slice(0, 60)} … ${p.cacheKey.slice(-90)}` : p.cacheKey}`.replace(
          /\s+/g,
          ' ',
        ),
      );
  }, [get]);
  useFrame((_, dt) => {
    const { info } = get().gl;
    const a = acc.current;
    a.time += dt;
    a.frames++;
    a.worst = Math.max(a.worst, dt);
    a.triangles = info.render.triangles;
    a.calls = info.render.calls;
    info.reset();
    if (a.time < PROBE_SECONDS) return;
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    publishStats({
      fps: a.frames / a.time,
      frameAvg: (a.time / a.frames) * 1000,
      frameWorst: a.worst * 1000,
      triangles: a.triangles,
      calls: a.calls,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      heapMb: memory ? memory.usedJSHeapSize / 1048576 : null,
      chunks: getChunks(),
      draw: { w: get().gl.domElement.width, h: get().gl.domElement.height },
    });
    a.time = 0;
    a.frames = 0;
    a.worst = 0;
  });
  return null;
}

export function World3D({
  world,
  simRef,
  initialSim,
  getGear,
  active,
  paused = false,
  onMuseum,
  onEvents,
  onHud,
  farm,
  camps,
  digs,
  farmRef,
  build,
  onBuildPress,
  readPad,
  onPhoto,
}: World3DProps) {
  const [start] = useState(() => initialSim ?? createSim(world));
  const [view, setView] = useState(() => dynamicView(start));
  // Start with the chunks right around the hero, the rest stream in.
  const [slots, setSlots] = useState<ChunkSlot[]>(() => wantedChunks(start.hero).slice(0, 9));
  const followRef = useRef<Vec2>({ x: start.hero.x, z: start.hero.z });
  const keyboard = useKeyboardInput(active);
  const readKeys = keyboard.read;
  const readInput = useCallback(() => {
    const { move, presses } = readPad();
    return mergeInput(readKeys(), move, presses);
  }, [readKeys, readPad]);
  const quality = useQuality();
  const gfx = useGfx();
  const q = withGfx(QUALITY[quality.level], gfx);
  // Set before the chunks mount (their shaders are built ahead for the same output).
  setDrawsIntoPicture(q.effects);
  // Small things come where the fog hides them, and melt away a little before that.
  const detail = Math.min(q.view, hiddenAt(q.fog));
  const riding = useCallback(() => getGear().mount !== null, [getGear]);
  const [fadeFrom, fadeTo] = q.grassFade;
  const [smallFrom, smallTo] = q.smallFade;
  useEffect(() => {
    sharedUniforms.uFadeGrass.value.set(fadeFrom, fadeTo);
    sharedUniforms.uFadeSmall.value.set(smallFrom, smallTo);
    sharedUniforms.uFadeMedium.value.set(detail - 70, detail - 25);
  }, [fadeFrom, fadeTo, smallFrom, smallTo, detail]);
  useEffect(() => {
    debugApi.quality = () => quality.level;
    dinoDetail.on = quality.level !== 'low';
    debugApi.graphicsInfo = getStats;
    debugApi.gpu = getGpuState;
    debugApi.sound = () => soundEngine.info();
    debugApi.weather = () => frameState.weather;
    debugApi.sky = () => frameState.sky;
    debugApi.footprints = () => frameState.prints;
    debugApi.flock = () => frameState.flock;
  }, [quality.level]);
  useLayoutEffect(() => {
    setDrawLevel(quality.level);
  }, [quality.level]);

  return (
    <Canvas
      className="world-canvas"
      frameloop={paused ? 'never' : 'always'}
      // (PCF: the soft kind is gone from three; asked for, it turns into PCF at the first
      // shadow, and every shader warmed up before is built again)
      shadows="percentage"
      dpr={q.dpr}
      camera={{
        fov: 55,
        near: 0.1,
        far: 600,
        position: [start.hero.x - 8, world.height(start.hero.x, start.hero.z) + 5, start.hero.z],
      }}
      gl={{
        antialias: !q.effects,
        // Kept for photos and test pictures; `?pdb=0` turns it off to measure what it costs.
        preserveDrawingBuffer: new URLSearchParams(location.search).get('pdb') !== '0',
      }}
      onCreated={({ gl }) => {
        // Checking each new shader for errors makes the game wait until it is built: a jerk
        // whenever a new place appears. Only the tests (a robot browser) keep the check, but
        // not when they measure speed (?nocheck).
        gl.debug.checkShaderErrors =
          navigator.webdriver && !new URLSearchParams(location.search).has('nocheck');
      }}
    >
      <fogExp2 attach="fog" args={['#cfe6f2', q.fog]} />
      {slots.map((s) => (
        <ChunkView
          key={s.key}
          world={world}
          cx={s.cx}
          cz={s.cz}
          lod={s.lod}
          shown={s.shown}
          close={s.close}
          empty={view.empty}
        />
      ))}
      {/* The one warm light of the nearest camp fire ("Beautiful" only, always there). */}
      <LandLight clouds={quality.level === 'ultra' || quality.level === 'high'} />
      <group name="gfx-places">
        <Places world={world} camps={camps} />
        <DigSites world={world} sites={digs} />
        <MuseumFacade world={world} rich={quality.level !== 'low'} />
        <Bridges bridges={world.bridges()} />
      </group>
      <WorldLand seed={world.seed} detail={LAND_DETAIL[quality.level]} />
      <WorldPlants world={world} view={Math.min(600, detail + 60)} />
      <WorldWonders world={world} />
      <GameMines world={world} simRef={simRef} />
      <CutTrees world={world} simRef={simRef} />
      <group name="gfx-farm">
        <FarmView world={world} scene={farm} build={build} simRef={simRef} farmRef={farmRef} />
      </group>
      <NewKindShow world={world} simRef={simRef} />
      {farm.buddy && (
        <Buddy
          key={`${farm.buddy.id}-${farm.buddy.baby ? 'b' : 'a'}`}
          world={world}
          simRef={simRef}
          farmRef={farmRef}
          info={farm.buddy}
          getGear={getGear}
          onEvents={onEvents}
        />
      )}
      <FinaleShow world={world} />
      <PhotoCamera world={world} simRef={simRef} onPhoto={onPhoto} />
      <WorldAir share={q.flakes / 800} rain={q.rain} />
      {q.shafts && <WorldShafts world={world} followRef={followRef} />}
      <group name="gfx-dinos">
        <WildDinos world={world} simRef={simRef} wild={view.wild} traps={view.traps} />
      </group>
      <WorldCritters world={world} followRef={followRef} rich={q.effects} />
      <WorldSteps world={world} simRef={simRef} riding={riding} />
      <Volcanoes
        world={world}
        drops={quality.level === 'ultra' ? 280 : quality.level === 'high' ? 160 : 60}
        ash={quality.level === 'ultra'}
        heroAt={() => followRef.current}
      />
      <GameLoop
        world={world}
        simRef={simRef}
        active={active}
        readInput={readInput}
        onEvents={onEvents}
        onHud={onHud}
        onView={setView}
        onSlots={setSlots}
        slots={slots}
        followRef={followRef}
        start={start}
        viewDistance={q.view}
        flyView={quality.level === 'low' ? q.view : Math.round(q.view * (gfx.flyFactor ?? 1.35))}
        detail={detail}
        getGear={getGear}
        farmRef={farmRef}
        onBuildPress={onBuildPress}
        mount={farm.riding}
        outfit={farm.outfit}
        shadowSize={q.shadowSize}
        softShadows={q.softShadows}
        haze={q.haze}
        onMuseum={onMuseum}
      />
      {q.effects && <Effects msaa={gfx.msaa ?? 4} bloom={gfx.bloom ?? true} />}
      <StatsProbe level={quality.level} auto={quality.choseAuto} />
      <GpuWatch />
      <ShadowWarmers />
      <MaterialWarmers />
      {quality.auto && (
        <AutoQuality key={quality.level} level={quality.level} onStep={quality.step} />
      )}
    </Canvas>
  );
}
