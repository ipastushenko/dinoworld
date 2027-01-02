import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
  type Matrix4,
  type CubeTexture,
  type Group,
  type Object3D,
} from 'three';

import { DOOR_HIGH, VESTIBULE, VESTIBULE_HALF } from '@/game/museumLayout';
import { frontMatrix, PODIUM, toWorld } from '@/game/world3d/museumFront';
import type { World } from '@/game/world3d/world';

import { facadeGrowthGeometry, flameGeometry } from './museumDecay';
import { flameMaterial, growthMaterial, stoneMaterial } from './museumMaterials';
import {
  facadeGeometry,
  frontTorches,
  frontTorchGeometry,
  vestibuleGeometry,
} from './museumShapes';
import { CubeShooter, matrixOf, museumPass, showShot, snapshotMaterial } from './museumSnapshots';
import { useShadersFirst } from './shadersFirst';

const FACADE_MATERIAL = stoneMaterial(1);
const HALL_MATERIAL = new MeshBasicMaterial({ vertexColors: true });
const IRON_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const FLAME_MATERIAL = flameMaterial();
const GROWTH_MATERIAL = growthMaterial();
const WINDOW_MATERIAL = snapshotMaterial();
/** How near the hero the valley is photographed for the museum's way out, and how often. */
const SHOOT_NEAR = 45;
const SHOOT_EVERY = 90;
const SHOT_SIZE = 384;

/**
 * The old museum in the valley: only its front and the ruined walls, with a torch burning on
 * each side of the door; through the door the vestibule going in, and at its end the round
 * hall (its snapshot: inside is its own scene). Coming near, it photographs the valley all
 * round its door, for the museum's way out. `rich`: the torches' sparks and smoke.
 */
export function MuseumFacade({ world, rich }: { world: World; rich: boolean }) {
  const m = world.landmarks.museum;
  const ground = useMemo(() => world.height(m.x, m.z), [world, m]);
  const geometry = facadeGeometry(m.w, m.d);
  const hall = vestibuleGeometry(m.d);
  const holders = frontTorchGeometry(m.d);
  const flames = useMemo(() => flameGeometry(frontTorches(m.d)), [m.d]);
  const ivy = useMemo(() => facadeGrowthGeometry(m.w, m.d), [m.w, m.d]);
  const ref = useRef<Group>(null);
  useShadersFirst(ref);
  useEffect(() => {
    museumPass.front = { site: m, ground };
    matrixOf(frontMatrix(m, ground), WINDOW_MATERIAL.uniforms.uToShot?.value as Matrix4);
  }, [m, ground]);
  const shooter = useMemo(() => new CubeShooter(SHOT_SIZE), []);
  useEffect(
    () => () => {
      shooter.dispose();
    },
    [shooter],
  );
  const shot = useRef({ at: -1e9, busy: false, seen: 0, cube: null as CubeTexture | null });
  const hide = useRef<(Object3D | null)[] | null>(null);
  const spot = useMemo(() => {
    const p = toWorld(m, { x: 0, z: m.d / 2 - 4 + 1.3 });
    return new Vector3(p.x, ground + PODIUM + 1.7, p.z);
  }, [m, ground]);
  useFrame((state) => {
    const u = FLAME_MATERIAL.uniforms.uTime;
    if (u) u.value = state.clock.elapsedTime;
    // Sparks and smoke only above the plainest graphics.
    const r = FLAME_MATERIAL.uniforms.uRich;
    if (r) r.value = rich ? 1 : 0;
    // The round hall's snapshot, once the museum has taken it.
    const s = shot.current;
    const rot = museumPass.rotunda;
    if (rot && rot.version !== s.seen) {
      s.seen = rot.version;
      s.cube = showShot(WINDOW_MATERIAL, rot, s.cube);
    }
    // The valley round the door, a face a frame, when the hero is near (again now and then).
    const t = state.clock.elapsedTime;
    const cam = state.camera.position;
    if (s.busy || Math.hypot(cam.x - spot.x, cam.z - spot.z) > SHOOT_NEAR) return;
    if (shooter.done && t - s.at < SHOOT_EVERY) return;
    if (shooter.done) {
      shooter.restart(spot);
      // The hero (and whoever goes with them) stays out of the picture, and so does the ivy
      // hanging right in front of the door.
      hide.current = ['valley-hero', 'valley-mount', 'valley-buddy', 'museum-ivy'].map(
        (n) => state.scene.getObjectByName(n) ?? null,
      );
    }
    if (!shooter.step(state.gl, state.scene, hide.current ?? [])) return;
    s.busy = true;
    s.at = t;
    void shooter
      .read(state.gl, {
        // The valley drawn on a big ball a little out in front of the door.
        centre: [spot.x + m.face.x * 8, spot.y, spot.z + m.face.z * 8],
        radius: 45,
      })
      .then((v) => {
        if (v) museumPass.valley = v;
        s.busy = false;
      });
  });
  const wallZ = m.d / 2 - 4;
  return (
    <group
      ref={ref}
      name="museum-facade"
      position={[m.x, ground, m.z]}
      rotation={[0, Math.atan2(m.face.x, m.face.z), 0]}
    >
      <mesh
        name="museum-facade"
        geometry={geometry}
        material={FACADE_MATERIAL}
        castShadow
        receiveShadow
      />
      <mesh geometry={hall} material={HALL_MATERIAL} />
      {/* The round hall at the end of the vestibule (its snapshot). */}
      <mesh
        material={WINDOW_MATERIAL}
        position={[0, PODIUM + DOOR_HIGH / 2, wallZ - 0.45 - VESTIBULE]}
        name="museum-window"
      >
        <planeGeometry args={[VESTIBULE_HALF * 2, DOOR_HIGH]} />
      </mesh>
      <mesh geometry={ivy} material={GROWTH_MATERIAL} castShadow name="museum-ivy" />
      <mesh geometry={holders} material={IRON_MATERIAL} castShadow />
      <mesh geometry={flames} material={FLAME_MATERIAL} renderOrder={4} frustumCulled={false} />
    </group>
  );
}
