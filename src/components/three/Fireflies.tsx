import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  BufferAttribute,
  BufferGeometry,
  type Points,
  type PointsMaterial,
} from 'three';

import type { Vec2 } from '@/game/world3d/geometry';

import { frameState } from './frameState';

const COUNT = 140;

/** A soft round dot, so fireflies are not squares. */
const DOT = (() => {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  return new CanvasTexture(canvas);
})();
const RANGE = 36;

/** Little lights that float around the hero at night. */
export function Fireflies({
  followRef,
  groundAt,
}: {
  followRef: RefObject<Vec2>;
  groundAt: (x: number, z: number) => number;
}) {
  const ref = useRef<Points>(null);
  const matRef = useRef<PointsMaterial>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => [
        (Math.sin(i * 12.9898) * 43758.5453) % 1,
        (Math.sin(i * 78.233) * 12345.678) % 1,
        (i * 0.618) % 1,
      ]),
    [],
  );
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3));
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
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const t = clock.elapsedTime;
    seeds.forEach(([a = 0, b = 0, c = 0], i) => {
      // Positions wrap around the hero, so the fireflies are always nearby.
      const wrap = (v: number, center: number) =>
        center + ((((v - center) % RANGE) + RANGE * 1.5) % RANGE) - RANGE / 2;
      const x = wrap(Math.abs(a) * 1000 + Math.sin(t * 0.3 + i) * 2, followRef.current.x);
      const z = wrap(Math.abs(b) * 1000 + Math.cos(t * 0.27 + i * 1.3) * 2, followRef.current.z);
      pos.setXYZ(i, x, groundAt(x, z) + 0.6 + c * 2 + Math.sin(t * 1.3 + i) * 0.3, z);
    });
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={matRef}
        color="#fff27a"
        size={0.35}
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
