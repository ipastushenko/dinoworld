import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';

import { SHAFT_FRAG, SHAFT_VERT } from '@/components/jungle/life';
import { live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import type { Vec2 } from '@/game/world3d/geometry';
import type { Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

/**
 * Sunbeams slanting down through the crowns, as in the jungle and the forest showcases: each
 * beam stands under the leaves and is turned to the camera, slanted with the sun and faded near
 * and far in its shader (life.ts); only where the place's own look has beams (the jungle, the
 * forests, the taiga, the swamp) and as strongly as that look says at this hour and weather.
 * The beams' spots are worked out only when the explorer comes into another cell.
 */

const CELL = 7;
const REACH = 6;
const COUNT = 64;
/** How high the leaves are over the ground, by place. */
const CROWN: Partial<Record<Biome, number>> = { jungle: 16, forest: 14, pine: 18, swamp: 10 };
/** Frames at the start when the beams are drawn once, unseen (their shader is built then). */
const WARM_FRAMES = 4;

const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function WorldShafts({ world, followRef }: { world: World; followRef: RefObject<Vec2> }) {
  const data = useMemo(() => new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4), []);
  const u = useMemo(
    () => ({
      uSunDir: { value: new Vector3(0, 1, 0) },
      uTime: { value: 0 },
      uSunColor: { value: new Color() },
      uShafts: { value: 0 },
    }),
    [],
  );
  const mesh = useMemo(() => {
    const plane = new PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
    const g = new InstancedBufferGeometry();
    g.index = plane.index;
    for (const [k, v] of Object.entries(plane.attributes)) g.setAttribute(k, v);
    g.setAttribute('aShaft', data);
    g.instanceCount = 0;
    const m = new ShaderMaterial({
      vertexShader: SHAFT_VERT,
      fragmentShader: SHAFT_FRAG,
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const x = new Mesh(g, m);
    x.frustumCulled = false;
    x.renderOrder = 5;
    x.name = 'world-shafts';
    return x;
  }, [data, u]);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh],
  );
  const st = useRef({ ci: Number.NaN, cj: Number.NaN, warm: WARM_FRAMES });

  useFrame(({ clock }) => {
    const s = st.current;
    const hero = followRef.current;
    const ci = Math.floor(hero.x / CELL);
    const cj = Math.floor(hero.z / CELL);
    if (ci !== s.ci || cj !== s.cj) {
      s.ci = ci;
      s.cj = cj;
      place(world, ci, cj, data, mesh.geometry);
    }
    const strength = frameState.insideBuilding === null ? live.shafts : 0;
    setLight(u, strength, clock.elapsedTime);
    const warm = s.warm > 0;
    if (warm) s.warm--;
    show(mesh, warm || strength > 0.01);
  });

  return <primitive object={mesh} />;
}

/** The beams round a cell: under the crowns of the places that have them. */
function place(
  world: World,
  ci: number,
  cj: number,
  data: InstancedBufferAttribute,
  g: InstancedBufferGeometry,
): void {
  let n = 0;
  for (let i = ci - REACH; i <= ci + REACH && n < COUNT; i++) {
    for (let j = cj - REACH; j <= cj + REACH && n < COUNT; j++) {
      if (hash(i, j) > 0.3) continue;
      const x = (i + 0.2 + hash(j, i) * 0.6) * CELL;
      const z = (j + 0.2 + hash(i + 7, j - 3) * 0.6) * CELL;
      const ground = world.height(x, z);
      const crown = CROWN[world.biome(x, z, ground)];
      if (crown === undefined) continue;
      data.setXYZW(n++, x, z, ground + crown * (0.85 + hash(i - 3, j + 5) * 0.3), ground);
    }
  }
  data.needsUpdate = true;
  // At least one (far under the ground) so the shader is there from the start.
  if (n === 0) data.setXYZW(n++, 0, 0, -2000, -2010);
  g.instanceCount = n;
}

function setLight(
  u: {
    uSunDir: { value: Vector3 };
    uTime: { value: number };
    uSunColor: { value: Color };
    uShafts: { value: number };
  },
  strength: number,
  time: number,
): void {
  u.uSunDir.value.copy(live.sunDir);
  u.uTime.value = time;
  u.uSunColor.value.copy(live.sun).multiplyScalar(Math.min(1.2, live.sunIntensity / 2));
  u.uShafts.value = strength;
}

function show(mesh: Mesh, on: boolean): void {
  mesh.visible = on;
}
