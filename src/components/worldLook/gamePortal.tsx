import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { Color, MeshBasicMaterial, type BufferGeometry } from 'three';

import { warmLater } from '@/components/three/warmList';
import { SCENE_OF } from '@/components/towns/sceneOf';
import { townMaterial } from '@/components/towns/townMaterial';
import type { PortalSite } from '@/game/world3d/portals';

import type { BiomeId } from '../biomes/world';

import {
  archGeometry,
  signColor,
  veilGeometry,
  veilMaterial,
  type ArchStone,
} from './portalShapes';

/**
 * A portal arch in the game, in the stone of its land: asleep (grey, its signs faint) or awake
 * (the signs alight, the veil shimmering in the opening). The arch sits on its levelled step,
 * a little sunk so its base steps are flush with the ground.
 */

const STONE: Partial<Record<BiomeId, ArchStone>> = {
  forest: { stone: [0.6, 0.58, 0.52], moss: [0.3, 0.5, 0.2] },
  meadow: { stone: [0.66, 0.62, 0.56], moss: [0.4, 0.56, 0.26] },
  swamp: { stone: [0.5, 0.52, 0.46], moss: [0.32, 0.42, 0.2] },
  desert: { stone: [0.82, 0.62, 0.42], moss: null },
  rocks: { stone: [0.56, 0.56, 0.58], moss: null },
  snow: { stone: [0.62, 0.64, 0.7], moss: null },
  volcano: { stone: [0.36, 0.33, 0.33], moss: null },
};
const STONE_DEFAULT: ArchStone = { stone: [0.6, 0.58, 0.52], moss: [0.3, 0.5, 0.2] };

/** How far the arch sinks into its step (its base steps flush with the ground). */
export const ARCH_SINK = 0.38;

const shapes = new Map<string, { stone: BufferGeometry; signs: BufferGeometry }>();
function shapeOf(site: PortalSite): { stone: BufferGeometry; signs: BufferGeometry } {
  const scene = SCENE_OF[site.biome];
  // A few kinds of carving per land: arches of one land differ, the shapes stay few.
  const kind = Math.abs(Math.round(site.x * 7 + site.z * 13)) % 3;
  const key = `${scene}:${kind}`;
  let s = shapes.get(key);
  if (!s) {
    s = archGeometry(STONE[scene] ?? STONE_DEFAULT, 3 + kind);
    shapes.set(key, s);
  }
  return s;
}

// Made when the module loads, so the world's warm-up builds their shaders at the start.
const mats = {
  stone: townMaterial('portal', { doubleSide: true }),
  asleep: warmLater(
    new MeshBasicMaterial({ color: new Color(0.22, 0.2, 0.18), toneMapped: false }),
  ),
  awake: warmLater(new MeshBasicMaterial({ color: new Color(1, 1, 1), toneMapped: false })),
  veil: warmLater(veilMaterial()),
};
mats.veil.uniforms.uWake.value = 1;
let veilGeo: BufferGeometry | null = null;

/** The awake arches' signs and veils shimmer together (one clock for all). */
function AwakeClock() {
  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    signColor(mats.awake.color, 0.85 + 0.15 * Math.sin(now * 2.2), 0);
    mats.veil.uniforms.uTime.value = now;
  });
  return null;
}

export function GamePortal({
  site,
  ground,
  awake,
}: {
  site: PortalSite;
  ground: number;
  awake: boolean;
}) {
  const shape = useMemo(() => shapeOf(site), [site]);
  veilGeo ??= veilGeometry();
  return (
    <group position={[site.x, ground - ARCH_SINK, site.z]} rotation={[0, site.angle, 0]}>
      <mesh geometry={shape.stone} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={shape.signs} material={awake ? mats.awake : mats.asleep} />
      {awake && (
        <>
          <mesh geometry={veilGeo} material={mats.veil} renderOrder={2} />
          <AwakeClock />
        </>
      )}
    </group>
  );
}
