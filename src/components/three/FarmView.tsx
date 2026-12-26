import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { Mesh as ThreeMesh, type Group, type Mesh, type Sprite } from 'three';

import { walkingBuddy } from '@/game/buddy';
import { isTool, previewBuild, type BuildMode } from '@/game/farm/buildMode';
import { isPen, PEN_CAPACITY, PEN_EMOJI, type FarmKind } from '@/game/farm/catalog';
import { alertEmoji, happiness, moodEmoji, penAlerts } from '@/game/farm/farm';
import { isStar, jobOf } from '@/game/farm/jobs';
import {
  boardPoint,
  centerOf,
  gridSize,
  isInside,
  worldRect,
  type FarmBuilding,
} from '@/game/farm/layout';
import { visitorRoute } from '@/game/farm/visitors';
import { SPECIES } from '@/game/species';
import type { FarmPlot } from '@/game/world3d/landmarks';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';
import { useText } from '@/i18n/lang';

import { dinoGeometry, dinoMaterial } from './dinoShapes';
import type { FarmDinoInfo, FarmLive, FarmSceneData } from './farmLive';
import { FM, GHOST_BAD, GHOST_OK, gridMaterial, setFarmNight } from './farmMaterials';
import { FarmModel } from './FarmModels';
import { frameState } from './frameState';
import { alertTexture, emojiTexture, labelTexture } from './sprites';

const turnOf = (rot: number) => (rot * Math.PI) / 2;

/** The farm sign at the side facing home, and posts at the corners. */
function PlotMarks({ world, plot }: { world: World; plot: FarmPlot }) {
  const { entrance, rect } = plot;
  const alongZ = Math.abs(entrance.x - plot.x) > 1;
  const { t } = useText();
  const sign = labelTexture(t('ui.farmSign'));
  const corners: [number, number][] = [
    [rect.minX, rect.minZ],
    [rect.maxX, rect.minZ],
    [rect.minX, rect.maxZ],
    [rect.maxX, rect.maxZ],
  ];
  const y = world.height(entrance.x, entrance.z);
  const board = boardPoint(plot);
  const boardSign = labelTexture(t('ui.farmBoard'));
  return (
    <>
      <group
        position={[board.x, world.height(board.x, board.z), board.z]}
        rotation={[0, alongZ ? Math.PI / 2 : 0, 0]}
      >
        {[-0.7, 0.7].map((x) => (
          <mesh key={x} position={[x, 0.8, 0]} material={FM.wood} castShadow>
            <boxGeometry args={[0.15, 1.6, 0.15]} />
          </mesh>
        ))}
        <mesh position={[0, 1.55, 0]} material={FM.darkWood} castShadow>
          <boxGeometry args={[1.8, 1.1, 0.12]} />
        </mesh>
        {boardSign && (
          <sprite position={[0, 2.6, 0]} scale={[2.6, 0.73, 1]}>
            <spriteMaterial map={boardSign} transparent depthWrite={false} />
          </sprite>
        )}
      </group>
      <group position={[entrance.x, y, entrance.z]} rotation={[0, alongZ ? Math.PI / 2 : 0, 0]}>
        {[-1.8, 1.8].map((x) => (
          <mesh key={x} position={[x, 1.6, 0]} material={FM.wood} castShadow>
            <boxGeometry args={[0.3, 3.2, 0.3]} />
          </mesh>
        ))}
        <mesh position={[0, 3.1, 0]} material={FM.darkWood} castShadow>
          <boxGeometry args={[4.2, 0.35, 0.3]} />
        </mesh>
        {sign && (
          <sprite position={[0, 3.9, 0]} scale={[3.6, 1, 1]}>
            <spriteMaterial map={sign} transparent depthWrite={false} />
          </sprite>
        )}
      </group>
      {corners.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, world.height(x, z), z]}>
          <mesh position={[0, 0.7, 0]} material={FM.wood} castShadow>
            <boxGeometry args={[0.25, 1.4, 0.25]} />
          </mesh>
          <mesh position={[0.3, 1.25, 0]} material={FM.roofRed}>
            <boxGeometry args={[0.6, 0.3, 0.05]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Grid({ world, plot, visible }: { world: World; plot: FarmPlot; visible: boolean }) {
  const n = gridSize(plot);
  const material = useMemo(() => gridMaterial(n), [n]);
  if (!material || !visible) return null;
  return (
    <mesh
      position={[plot.x, world.height(plot.x, plot.z) + 0.08, plot.z]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={material}
      renderOrder={2}
    >
      <planeGeometry args={[plot.half * 2, plot.half * 2]} />
    </mesh>
  );
}

function BuildingView({
  world,
  plot,
  b,
  label,
  eggs,
}: {
  world: World;
  plot: FarmPlot;
  b: FarmBuilding;
  label: string;
  eggs: number;
}) {
  const c = centerOf(plot, b);
  return (
    <group position={[c.x, world.height(c.x, c.z), c.z]} rotation={[0, turnOf(b.rot), 0]}>
      <FarmModel kind={b.kind} stock={b.stock} timer={b.timer} label={label} eggs={eggs} />
    </group>
  );
}

/** Shows where the chosen building would go (green: fine, red: not here). */
function BuildGhost({
  world,
  plot,
  mode,
  ghostKind,
  simRef,
  farmRef,
}: {
  world: World;
  plot: FarmPlot;
  mode: BuildMode;
  /** What is about to be built or put down (nothing while removing or picking up). */
  ghostKind: FarmKind | null;
  simRef: RefObject<SimState | null>;
  farmRef: RefObject<FarmLive | null>;
}) {
  const ghost = useRef<Group>(null);
  const marker = useRef<Mesh>(null);
  const okRef = useRef<boolean | null>(null);
  useFrame(() => {
    const sim = simRef.current;
    const live = farmRef.current;
    const g = ghost.current;
    const m = marker.current;
    if (!sim || !live || !g || !m) return;
    const preview = previewBuild(live.state, plot, mode, sim.hero);
    if (preview.spot) {
      const c = centerOf(plot, preview.spot);
      g.visible = true;
      g.position.set(c.x, world.height(c.x, c.z) + 0.02, c.z);
      g.rotation.y = turnOf(preview.spot.rot);
      if (okRef.current !== preview.ok) {
        okRef.current = preview.ok;
        const material = preview.ok ? GHOST_OK : GHOST_BAD;
        g.traverse((o) => {
          if (o instanceof ThreeMesh) o.material = material;
        });
      }
    } else g.visible = false;
    if (preview.target) {
      const r = worldRect(plot, preview.target);
      const c = { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 };
      m.visible = true;
      m.position.set(c.x, world.height(c.x, c.z) + 1.2, c.z);
      m.scale.set(r.maxX - r.minX + 0.3, 2.4, r.maxZ - r.minZ + 0.3);
    } else m.visible = false;
  });
  return (
    <>
      <group ref={ghost}>
        {ghostKind && <FarmModel key={ghostKind} kind={ghostKind} mat={GHOST_OK} />}
      </group>
      <mesh ref={marker} material={GHOST_BAD} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
    </>
  );
}

interface Walk {
  x: number;
  z: number;
  angle: number;
  tx: number;
  tz: number;
  wait: number;
  phase: number;
  moodAt: number;
  /** The job count last seen, and until when the "+🥕" sign floats. */
  made: number;
  popAt: number;
}

const POP_SECONDS = 2.5;

/** A dinosaur strolling around its pen. Only for the eyes: the game does not need where it is. */
function FarmDino({
  world,
  plot,
  dino,
  farmRef,
}: {
  world: World;
  plot: FarmPlot;
  dino: FarmDinoInfo;
  farmRef: RefObject<FarmLive | null>;
}) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const mood = useRef<Sprite>(null);
  const pop = useRef<Sprite>(null);
  const walk = useRef<Walk | null>(null);
  const geometry = dinoGeometry(dino.species, dino.color, dino.hybrid?.parts);
  const material = dinoMaterial(dino.color);
  const size = SPECIES[dino.species].size * (dino.baby ? 0.5 : 1);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const live = farmRef.current;
    const g = group.current;
    const b = body.current;
    if (!live || !g || !b) return;
    const pen = live.state.farm.buildings.find((x) => x.id === dino.pen);
    if (!pen || live.state.riding === dino.id) {
      g.visible = false;
      live.dinoPos.delete(dino.id);
      return;
    }
    // Out walking with the hero (Buddy.tsx draws it and says where it is).
    if (walkingBuddy(live.state)?.id === dino.id) {
      g.visible = false;
      walk.current = null;
      return;
    }
    g.visible = true;
    const r = worldRect(plot, pen);
    const margin = 1 + size * 0.6;
    const inner = live.state.farm.buildings.filter((x) => x !== pen && isInside(x, pen));
    const free = (x: number, z: number) =>
      inner.every((o) => {
        const q = worldRect(plot, o);
        return x < q.minX - 0.8 || x > q.maxX + 0.8 || z < q.minZ - 0.8 || z > q.maxZ + 0.8;
      });
    const pick = (): [number, number] => {
      for (let k = 0; k < 8; k++) {
        const x = r.minX + margin + Math.random() * (r.maxX - r.minX - margin * 2);
        const z = r.minZ + margin + Math.random() * (r.maxZ - r.minZ - margin * 2);
        if (free(x, z)) return [x, z];
      }
      return [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2];
    };
    let w = walk.current;
    if (!w || w.x < r.minX || w.x > r.maxX || w.z < r.minZ || w.z > r.maxZ) {
      const [x, z] = pick();
      const [tx, tz] = pick();
      const made = live.state.dinos.find((x) => x.id === dino.id)?.made ?? 0;
      w = { x, z, angle: 0, tx, tz, wait: Math.random() * 2, phase: 0, moodAt: 0, made, popAt: -9 };
      walk.current = w;
    }
    let speed = 0;
    if (w.wait > 0) w.wait -= dt;
    else {
      const dx = w.tx - w.x;
      const dz = w.tz - w.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        [w.tx, w.tz] = pick();
        w.wait = 1 + Math.random() * 4;
      } else {
        speed = 1.1 + size * 0.3;
        const step = Math.min(d, speed * dt);
        w.x += (dx / d) * step;
        w.z += (dz / d) * step;
        const want = Math.atan2(dx, dz);
        w.angle +=
          Math.atan2(Math.sin(want - w.angle), Math.cos(want - w.angle)) * Math.min(1, dt * 5);
      }
    }
    // Sea reptiles swim half under the water of their pool.
    const sink = SPECIES[dino.species].water ? -0.3 * size : 0;
    g.position.set(w.x, world.height(w.x, w.z) + sink, w.z);
    live.dinoPos.set(dino.id, { x: w.x, z: w.z });
    g.rotation.y = w.angle;
    b.scale.setScalar(size);
    w.phase += speed * dt * (3.2 / Math.max(0.6, size));
    const swing = speed > 0 ? Math.sin(w.phase) * 0.45 : 0;
    for (const child of b.children) {
      if (child.name.startsWith('leg')) {
        const odd = child.name.endsWith('1') || child.name.endsWith('2') ? 1 : -1;
        child.rotation.x = swing * odd;
      } else if (child.name.startsWith('wing')) {
        child.rotation.z =
          Math.sin(state.clock.elapsedTime * 3 + dino.id) *
          0.25 *
          (child.name === 'wing-1' ? -1 : 1);
      }
    }
    // The mood bubble: how this dinosaur feels about its home.
    const s = mood.current;
    const now = state.clock.elapsedTime;
    if (s && now >= w.moodAt) {
      w.moodAt = now + 1;
      const me = live.state.dinos.find((x) => x.id === dino.id);
      if (me && me.made > w.made) {
        w.made = me.made;
        w.popAt = now;
      }
      if (me) {
        const h = happiness(me, live.state.farm, live.state.dinos);
        const map = emojiTexture(moodEmoji(h.score, h.fed));
        if (map && s.material.map !== map) {
          s.material.map = map;
          s.material.needsUpdate = true;
        }
      }
    }
  });

  const top = geometry.top * size;
  const popMap = labelTexture(jobOf(dino).popup || '+');
  return (
    <group ref={group}>
      <group ref={body}>
        <mesh geometry={geometry.body} material={material} castShadow />
        {geometry.legs.map((l, i) => (
          <mesh
            key={i}
            name={`leg${i}`}
            geometry={l.geometry}
            material={material}
            position={[l.x, l.y, l.z]}
            castShadow
          />
        ))}
        {geometry.wings.map((wg) => (
          <mesh
            key={wg.side}
            name={`wing${wg.side}`}
            geometry={wg.geometry}
            material={material}
            position={[wg.x, wg.y, wg.z]}
            castShadow
          />
        ))}
      </group>
      <sprite ref={mood} position={[0, top + 0.6, 0]} scale={[0.8, 0.8, 1]}>
        <spriteMaterial transparent depthWrite={false} />
      </sprite>
      {popMap && <Pop spriteRef={pop} walk={walk} base={Math.min(top + 1.2, 4.2)} map={popMap} />}
    </group>
  );
}

/** "+🥕" rising over a dinosaur that just brought something with its job. */
function Pop({
  spriteRef,
  walk,
  base,
  map,
}: {
  spriteRef: RefObject<Sprite | null>;
  walk: RefObject<Walk | null>;
  base: number;
  map: NonNullable<ReturnType<typeof labelTexture>>;
}) {
  useFrame((state) => {
    const s = spriteRef.current;
    const w = walk.current;
    if (!s || !w) return;
    const age = state.clock.elapsedTime - w.popAt;
    s.visible = age >= 0 && age < POP_SECONDS;
    if (!s.visible) return;
    s.position.y = base + age * 0.6;
    // Bright for most of the time, then it fades away.
    s.material.opacity = Math.min(1, (POP_SECONDS - age) / 0.8);
  });
  return (
    <sprite
      ref={spriteRef}
      visible={false}
      position={[0, base, 0]}
      scale={[2.2, 0.62, 1]}
      renderOrder={10}
    >
      <spriteMaterial map={map} transparent depthWrite={false} depthTest={false} />
    </sprite>
  );
}

/** Lamps and windows on the farm get brighter at night. */
function FarmNight() {
  useFrame(() => {
    setFarmNight(frameState.daylight);
  });
  return null;
}

const MAX_WALKERS = 6;
const WALK_SPEED = 1.7;
const STOP_SECONDS = 2.2;
const SHIRTS = ['#e0533a', '#3a7be0', '#f2b134', '#7bc043', '#b05cc6', '#f07aa8'];
const shirt = (k: number) => SHIRTS[k % SHIRTS.length] ?? '#e0533a';

interface Walker {
  /** Distance along the route, in route points (fractional). */
  at: number;
  wait: number;
  stopped: number;
  phase: number;
}

/** What a visitor thinks of a pen: 😍 for happy dinosaurs, 😕 for an empty or sad one. */
function penFeeling(live: FarmLive, penId: number): string {
  const dinos = live.state.dinos.filter((d) => d.pen === penId && d.id !== live.state.riding);
  if (dinos.length === 0) return '😕';
  const avg =
    dinos.reduce((s, d) => s + happiness(d, live.state.farm, live.state.dinos).score, 0) /
    dinos.length;
  const star = dinos.some((d) => isStar(d));
  if (star && avg >= 50) return '🤩';
  return avg >= 65 ? '😍' : avg >= 45 ? '🙂' : '😕';
}

/**
 * People who came to see the dinosaurs: they walk from the entrance to the ticket booth and
 * past the pens (on the paths when they can), then leave. Only for the eyes.
 */
function Visitors({
  world,
  plot,
  buildings,
  farmRef,
}: {
  world: World;
  plot: FarmPlot;
  buildings: FarmBuilding[];
  farmRef: RefObject<FarmLive | null>;
}) {
  const route = useMemo(() => visitorRoute(plot, buildings), [plot, buildings]);
  const groups = useRef<(Group | null)[]>([]);
  const bubbles = useRef<(Sprite | null)[]>([]);
  const walkers = useRef<(Walker | null)[]>([]);
  const seen = useRef<number | null>(null);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const live = farmRef.current;
    if (!live) return;
    const count = live.state.farm.visitors;
    // A new visitor walks in for every one counted by the game (not the old ones of a save).
    seen.current ??= count;
    if (count > seen.current && route.length > 1) {
      const free = Array.from({ length: MAX_WALKERS }, (_, k) => k).find(
        (k) => !walkers.current[k],
      );
      if (free !== undefined) walkers.current[free] = { at: 0, wait: 0, stopped: -1, phase: 0 };
    }
    seen.current = count;

    for (let k = 0; k < MAX_WALKERS; k++) {
      const g = groups.current[k];
      const w = walkers.current[k];
      if (!g) continue;
      if (!w || route.length < 2) {
        g.visible = false;
        continue;
      }
      let moving = false;
      if (w.wait > 0) w.wait -= dt;
      else {
        const i = Math.floor(w.at);
        const a = route[i];
        const b = route[i + 1];
        if (!a || !b) {
          walkers.current[k] = null;
          g.visible = false;
          continue;
        }
        const len = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
        w.at += (WALK_SPEED * dt) / len;
        moving = true;
        const reached = Math.floor(w.at);
        const stop = route[reached]?.stop;
        if (reached !== i && stop && reached !== w.stopped) {
          w.stopped = reached;
          w.wait = STOP_SECONDS;
          w.at = reached;
          const map = emojiTexture(stop.kind === 'kassa' ? '🎟️' : penFeeling(live, stop.id));
          const s = bubbles.current[k];
          if (s && map) {
            s.material.map = map;
            s.material.needsUpdate = true;
          }
        }
      }
      const i = Math.floor(w.at);
      const a = route[i];
      const b = route[i + 1] ?? a;
      if (!a || !b) continue;
      const f = w.at - i;
      const x = a.x + (b.x - a.x) * f;
      const z = a.z + (b.z - a.z) * f;
      g.visible = true;
      g.position.set(x, world.height(x, z), z);
      if (moving && (b.x !== a.x || b.z !== a.z)) g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      w.phase += moving ? dt * 9 : 0;
      const swing = moving ? Math.sin(w.phase) * 0.5 : 0;
      const legL = g.getObjectByName('legL');
      const legR = g.getObjectByName('legR');
      if (legL) legL.rotation.x = swing;
      if (legR) legR.rotation.x = -swing;
      const s = bubbles.current[k];
      if (s) s.visible = w.wait > 0;
    }
  });

  return (
    <>
      {Array.from({ length: MAX_WALKERS }, (_, k) => (
        <group
          key={k}
          visible={false}
          ref={(g) => {
            groups.current[k] = g;
          }}
        >
          <mesh name="legL" position={[-0.11, 0.35, 0]} castShadow>
            <boxGeometry args={[0.15, 0.7, 0.16]} />
            <meshStandardMaterial color="#3d4a63" />
          </mesh>
          <mesh name="legR" position={[0.11, 0.35, 0]} castShadow>
            <boxGeometry args={[0.15, 0.7, 0.16]} />
            <meshStandardMaterial color="#3d4a63" />
          </mesh>
          <mesh position={[0, 0.98, 0]} castShadow>
            <boxGeometry args={[0.46, 0.6, 0.28]} />
            <meshStandardMaterial color={shirt(k)} flatShading />
          </mesh>
          <mesh position={[0, 1.47, 0]} castShadow>
            <sphereGeometry args={[0.19, 10, 8]} />
            <meshStandardMaterial color="#f1c9a0" />
          </mesh>
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[0.2, 0.22, 0.12, 10]} />
            <meshStandardMaterial color={shirt(k + 3)} />
          </mesh>
          <sprite
            ref={(s) => {
              bubbles.current[k] = s;
            }}
            visible={false}
            position={[0, 2.2, 0]}
            scale={[0.7, 0.7, 1]}
          >
            <spriteMaterial transparent depthWrite={false} />
          </sprite>
        </group>
      ))}
    </>
  );
}

/** Orange bubbles over pens that need help: 🥕 food, 💧 water, 😢 someone sad, 🏠 no room. */
function PenAlertSign({
  world,
  plot,
  pen,
  farmRef,
}: {
  world: World;
  plot: FarmPlot;
  pen: FarmBuilding;
  farmRef: RefObject<FarmLive | null>;
}) {
  const sprite = useRef<Sprite>(null);
  const next = useRef(0);
  const shown = useRef('');
  useFrame((state) => {
    const s = sprite.current;
    const live = farmRef.current;
    if (!s || !live) return;
    const now = state.clock.elapsedTime;
    if (now < next.current) return;
    next.current = now + 1;
    const current = live.state.farm.buildings.find((b) => b.id === pen.id) ?? pen;
    const text = penAlerts(live.state, current)
      .map((a) => alertEmoji(a, current))
      .join(' ');
    if (text === shown.current) return;
    shown.current = text;
    const map = text ? alertTexture(text) : null;
    s.visible = map !== null;
    if (map) {
      s.material.map = map;
      s.material.needsUpdate = true;
    }
  });
  const c = centerOf(plot, pen);
  return (
    <sprite
      ref={sprite}
      position={[c.x, world.height(c.x, c.z) + 4.6, c.z]}
      scale={[4.4, 1.375, 1]}
      visible={false}
    >
      <spriteMaterial transparent depthWrite={false} />
    </sprite>
  );
}

export function FarmView({
  world,
  scene,
  build,
  simRef,
  farmRef,
}: {
  world: World;
  scene: FarmSceneData;
  build: BuildMode | null;
  simRef: RefObject<SimState | null>;
  farmRef: RefObject<FarmLive | null>;
}) {
  const { plot } = scene;
  const living = (penId: number) => scene.dinos.filter((d) => d.pen === penId).length;
  return (
    <>
      <PlotMarks world={world} plot={plot} />
      <Grid world={world} plot={plot} visible={build !== null} />
      {scene.buildings.map((b) => (
        <BuildingView
          key={b.id}
          world={world}
          plot={plot}
          b={b}
          eggs={scene.eggs}
          label={isPen(b.kind) ? `${PEN_EMOJI[b.kind] ?? ''} ${living(b.id)}/${PEN_CAPACITY}` : ''}
        />
      ))}
      {scene.buildings
        .filter((b) => isPen(b.kind))
        .map((b) => (
          <PenAlertSign
            key={`${b.id}-${b.i}-${b.j}`}
            world={world}
            plot={plot}
            pen={b}
            farmRef={farmRef}
          />
        ))}
      {scene.dinos
        .filter((d) => d.pen !== null && d.id !== scene.riding?.id)
        .map((d) => (
          <FarmDino key={d.id} world={world} plot={plot} dino={d} farmRef={farmRef} />
        ))}
      {build && (
        <BuildGhost
          world={world}
          plot={plot}
          mode={build}
          ghostKind={
            build.kind === 'move'
              ? (scene.buildings.find((b) => b.id === build.carry)?.kind ?? null)
              : isTool(build.kind)
                ? null
                : build.kind
          }
          simRef={simRef}
          farmRef={farmRef}
        />
      )}
      <Visitors world={world} plot={plot} buildings={scene.buildings} farmRef={farmRef} />
      <FarmNight />
    </>
  );
}
