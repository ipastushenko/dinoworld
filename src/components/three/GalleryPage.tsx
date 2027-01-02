import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ACESFilmicToneMapping } from 'three';

import { TownGallery } from '@/components/towns/TownGallery';
import { AnimGallery } from '@/components/world/AnimGallery';
import { BuildingsGallery } from '@/components/world/BuildingsGallery';
import { EffectsGallery } from '@/components/world/EffectsGallery';
import { LandGallery } from '@/components/world/LandGallery';
import { RideGallery } from '@/components/world/RideGallery';
import { VolcanoGallery } from '@/components/world/VolcanoGallery';
import type { DigSite } from '@/game/arch';
import { boneId, BONE_PARTS, type FindId } from '@/game/finds';
import { HALLS } from '@/game/museum';
import { museumPlan, PASSAGE, ROTUNDA_R, roomToRotunda, WALL } from '@/game/museumLayout';
import { createOutfit } from '@/game/outfit';
import type { Quality } from '@/game/quality';
import { EVERY_SPECIES } from '@/game/species';
import { look } from '@/game/world3d/lookAround';
import { createWorld } from '@/game/world3d/world';

import { RoomPreview } from './Buildings';
import { CrateModel } from './Crates';
import type { CrateKind } from './crateShapes';
import { DigSites } from './DigSites';
import { MuseumScene } from './MuseumScene';
import type { Walker } from './museumWalk';
import { skeletonSize } from './skeletonShapes';
import { TorchGallery } from './TorchGallery';

/**
 * The showcases of single things (?gallery=crates|rooms|digs|museum|torch|land|town|effects|
 * volcano|buildings|ride|anim);
 * without a
 * name, the land.
 */
export function GalleryPage() {
  const asked = new URLSearchParams(location.search).get('gallery');
  if (asked === 'crates') return <CrateGallery />;
  if (asked === 'rooms') return <RoomGallery />;
  if (asked === 'digs') return <DigGallery />;
  if (asked === 'museum') return <MuseumGallery />;
  if (asked === 'torch') return <TorchGallery />;
  if (asked === 'town') return <TownGallery />;
  if (asked === 'effects') return <EffectsGallery />;
  if (asked === 'volcano') return <VolcanoGallery />;
  if (asked === 'buildings') return <BuildingsGallery />;
  if (asked === 'ride') return <RideGallery />;
  if (asked === 'anim') return <AnimGallery />;
  return <LandGallery />;
}

/** ?gallery=rooms: a station and a lost lab of a real world, from above without roofs. */
function RoomGallery() {
  const world = createWorld(7919);
  const found: Partial<
    Record<'center' | 'lab', ReturnType<typeof world.chunk>['buildings'][number]>
  > = {};
  for (let r = 0; r < 14 && !(found.center && found.lab); r++) {
    for (let cx = -r; cx <= r; cx++) {
      for (let cz = -r; cz <= r; cz++) {
        if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
        for (const b of world.chunk(cx, cz).buildings) {
          if (b.kind !== 'house' && !found[b.kind]) found[b.kind] = b;
        }
      }
    }
  }
  const list = [found.center, found.lab].filter((b) => b !== undefined);
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas camera={{ position: [0, 24, 5], fov: 48 }} gl={{ preserveDrawingBuffer: true }}>
        <ambientLight intensity={1.2} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[6, 12, 8]} intensity={2.2} />
        {list.map((b, i) => (
          // Each building moved to its place in the row, its floor at 0, the door towards us.
          <group
            key={b.id}
            position={[(i - 0.5) * 14, 0, 0]}
            rotation={[0, b.doorSide === 1 ? 0 : Math.PI, 0]}
          >
            <group position={[-b.x, -b.floor, -b.z]}>
              <RoomPreview b={b} />
            </group>
          </group>
        ))}
      </Canvas>
    </div>
  );
}

const CRATE_KINDS: CrateKind[] = ['crate', 'case', 'casket', 'bundle', 'chest'];

/** ?gallery=crates: every crate in both builds, full in the front row, opened behind. */
function CrateGallery() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas camera={{ position: [0, 5, 11], fov: 40 }} gl={{ preserveDrawingBuffer: true }}>
        <ambientLight intensity={1.1} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[6, 12, 8]} intensity={2.2} />
        {CRATE_KINDS.flatMap((kind, k) =>
          [0, 1].flatMap((build) =>
            [true, false].map((full) => (
              <group
                key={`${kind}/${build}/${full ? 1 : 0}`}
                position={[(k * 2 + build - 4.5) * 1.35, 0, full ? 1.2 : -1.2]}
              >
                <CrateModel kind={kind} build={build} full={full} turn={-0.4} />
              </group>
            )),
          ),
        )}
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8, fontSize: 14 }}>
        {CRATE_KINDS.join(' · ')} — front: full, back: empty
      </div>
    </div>
  );
}

function LookAt({ x, y, z }: { x: number; y: number; z: number }) {
  const camera = useThree((st) => st.camera);
  useLayoutEffect(() => {
    camera.lookAt(x, y, z);
  }, [camera, x, y, z]);
  return null;
}

/** ?gallery=digs: three dig sites, easy, middle and hard, on flat ground. */
function DigGallery() {
  const flat = useMemo(() => ({ ...createWorld(7919), height: () => 0 }), []);
  const sites: DigSite[] = ([1, 2, 3] as const).map((tier, i) => ({
    id: i + 1,
    spot: `g${i}`,
    x: (i - 1) * 7,
    z: 0,
    biome: 'meadow',
    tier,
    finds: [],
    seed: i,
  }));
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas camera={{ position: [3, 7, 12], fov: 45 }} gl={{ preserveDrawingBuffer: true }}>
        <LookAt x={0} y={0} z={0} />
        <ambientLight intensity={0.9} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[10, 20, 8]} intensity={2.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[60, 30]} />
          <meshStandardMaterial color="#7fa556" />
        </mesh>
        <DigSites world={flat} sites={sites} />
      </Canvas>
    </div>
  );
}

const STILL = {
  forward: 0,
  turn: 0,
  run: false,
  interact: false,
  fire: false,
  cloud: false,
  trap: false,
};

/**
 * ?gallery=museum: the museum's own scene, the hero standing at `&at=` (entrance, rotunda
 * or a hall's name), all halls repaired with `&open`, on `&quality=` (ultra by default).
 */
function MuseumGallery() {
  const params = new URLSearchParams(location.search);
  const plan = museumPlan(skeletonSize);
  const at = params.get('at') ?? 'entrance';
  const quality = (params.get('quality') ?? 'ultra') as Quality;
  const open = params.has('open') ? [...HALLS] : ['entrance' as const];
  const room = plan.rooms.find((r) => r.id === at);
  const spot: Walker = (() => {
    // `dome`: across the hall from the way in, facing the statue (with `&pitch=` to look up).
    if (at === 'dome') return { space: 'rotunda', x: 0, z: ROTUNDA_R - 7, angle: 0, stride: 0 };
    if (at === 'rotunda') return { space: 'rotunda', x: 0, z: -ROTUNDA_R + 6, angle: 0, stride: 0 };
    // A closed hall is seen from the rotunda (its fallen stones), an open one from inside.
    if (room && !params.has('open')) {
      const p = roomToRotunda(room.angle, { x: 0, z: -WALL - 4.5 });
      return { space: 'rotunda', ...p, angle: room.angle, stride: 0 };
    }
    // `&deep=`: that many metres further in (to see the far walls).
    const deep = Number(params.get('deep') ?? 0);
    // `&x=` to one side, `&turn=` the way the hero faces (radians).
    const x = Number(params.get('x') ?? 0);
    const angle = Number(params.get('turn') ?? 0);
    if (room) return { space: room.id, x, z: PASSAGE + 1 + deep, angle, stride: 0 };
    return { ...plan.start, space: 'rotunda', stride: 0 };
  })();
  // `&pitch=1`: the camera looks up (to see the dome), as the mouse would turn it.
  const pitch = Number(params.get('pitch') ?? 0);
  useEffect(() => {
    look.pitch = pitch;
  }, [pitch]);
  const walkerRef = useRef<Walker>(spot);
  // `&bones=all`: every skeleton whole; `none`: only projections; by default a mix (kind after
  // kind with 0, 1, … 5 bones put on), to see bones and chalk side by side.
  // `&grow`: a mix first, then every skeleton whole a moment later (the new figures rising).
  const [grown, setGrown] = useState(false);
  const grow = params.has('grow');
  useEffect(() => {
    if (!grow) return;
    const t = window.setTimeout(() => {
      setGrown(true);
    }, 1200);
    return () => {
      window.clearTimeout(t);
    };
  }, [grow]);
  const bones = grown ? 'all' : (params.get('bones') ?? 'mix');
  const placed = useMemo(() => {
    const out: Partial<Record<FindId, true>> = {};
    if (bones === 'none') return out;
    EVERY_SPECIES.forEach((sp, i) => {
      const n = bones === 'all' ? BONE_PARTS.length : i % (BONE_PARTS.length + 1);
      for (const part of BONE_PARTS.slice(0, n)) out[boneId(sp, part)] = true;
    });
    return out;
  }, [bones]);
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#1d1a17' }} className="gallery">
      <Canvas
        shadows="percentage"
        camera={{ fov: 55, near: 0.1, far: 400 }}
        gl={{
          preserveDrawingBuffer: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <MuseumScene
          plan={plan}
          open={open}
          placed={placed}
          toolsTaken={false}
          quality={quality}
          outfit={createOutfit()}
          walkerRef={walkerRef}
          readInput={() => STILL}
          active={pitch !== 0}
          inside
          keepSpot
          onExit={() => undefined}
          onStep={() => undefined}
        />
      </Canvas>
    </div>
  );
}
