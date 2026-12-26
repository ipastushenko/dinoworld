import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type Points,
  type PointsMaterial,
} from 'three';

import type { Vec2 } from '@/game/world3d/geometry';
import type { World } from '@/game/world3d/world';

import { DOT } from './dot';
import {
  fireflyKind,
  FLUTTER_STEP,
  type FlutterCache,
  flutterCapacity,
  type FlutterHome,
  homesAround,
} from './flutterCells';
import { frameState } from './frameState';

const CAP = flutterCapacity();
const KIND = fireflyKind(0.7);

/**
 * Little lights that float at night. Each one hovers around its own place in the world
 * (an even grid out to the fog), so they do not gather in a ring around the hero.
 */
export function Fireflies({ world, followRef }: { world: World; followRef: RefObject<Vec2> }) {
  const ref = useRef<Points>(null);
  const matRef = useRef<PointsMaterial>(null);
  const state = useRef({
    at: { x: Infinity, z: Infinity },
    homes: [] as FlutterHome[],
    cache: new Map() as FlutterCache,
  });
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(CAP * 3), 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  useFrame(({ clock }) => {
    const night = 1 - frameState.daylight;
    const mat = matRef.current;
    if (mat) mat.opacity = Math.min(1, Math.max(0, (night - 0.7) * 4));
    const points = ref.current;
    if (!points) return;
    points.visible = night > 0.72;
    if (!points.visible) return;
    const hero = followRef.current;
    const st = state.current;
    if (Math.hypot(hero.x - st.at.x, hero.z - st.at.z) > FLUTTER_STEP) {
      st.at = { x: hero.x, z: hero.z };
      homesAround(world, KIND, hero, st.cache, st.homes);
    }
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const t = clock.elapsedTime;
    const n = Math.min(st.homes.length, CAP);
    for (let i = 0; i < n; i++) {
      const h = st.homes[i];
      if (!h) continue;
      const p = h.shade * 100;
      const x = h.x + Math.sin(t * 0.3 + p) * 2;
      const z = h.z + Math.cos(t * 0.27 + p * 1.3) * 2;
      const y = h.y + 0.6 + ((h.shade * 13) % 1) * 2 + Math.sin(t * 1.3 + p) * 0.3;
      pos.setXYZ(i, x, y, z);
    }
    geometry.setDrawRange(0, n);
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={matRef}
        color="#fff27a"
        size={0.25}
        map={DOT}
        alphaTest={0.01}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}
