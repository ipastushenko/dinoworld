import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { BufferAttribute, BufferGeometry, type Points, type PointsMaterial } from 'three';

import { isAirborne, type SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { DOT } from './dot';
import { frameState } from './frameState';

const BITS = 7;
/** A breath every few seconds; it lives this long. */
const EVERY = 2.6;
const LIFE = 1.6;

/** In the cold snow a little cloud of breath puffs out in front of the explorer's face. */
export function BreathMist({
  world,
  simRef,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
}) {
  const ref = useRef<Points>(null);
  const mat = useRef<PointsMaterial>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(BITS * 3), 3));
    return g;
  }, []);
  const puff = useRef({ age: LIFE, wait: 1, x: 0, y: 0, z: 0, dx: 0, dz: 0 });
  useFrame((_, dt) => {
    const points = ref.current;
    const m = mat.current;
    const sim = simRef.current;
    if (!points || !m || !sim) return;
    const cold = frameState.sky.snow > 0.55 && frameState.insideBuilding === null;
    const p = puff.current;
    p.wait -= dt;
    p.age += dt;
    if (p.wait <= 0 && cold && !isAirborne(sim.hero)) {
      const { hero } = sim;
      p.wait = EVERY * (0.85 + Math.random() * 0.3);
      p.age = 0;
      p.dx = Math.sin(hero.angle);
      p.dz = Math.cos(hero.angle);
      p.x = hero.x + p.dx * 0.32;
      p.z = hero.z + p.dz * 0.32;
      p.y = world.height(hero.x, hero.z) + 1.5;
    }
    const k = p.age / LIFE;
    points.visible = k < 1;
    if (!points.visible) return;
    const pos = geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < BITS; i++) {
      const a = i * 2.4;
      const spread = 0.05 + k * 0.22;
      pos.setXYZ(
        i,
        p.x + p.dx * k * 0.5 + Math.cos(a) * spread,
        p.y + k * 0.18 + Math.sin(a * 1.3) * spread * 0.6,
        p.z + p.dz * k * 0.5 + Math.sin(a) * spread,
      );
    }
    pos.needsUpdate = true;
    m.size = 0.16 + k * 0.3;
    m.opacity = 0.55 * Math.sin(Math.min(1, k * 1.4) * Math.PI) * (1 - k * 0.5);
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false} visible={false}>
      <pointsMaterial
        ref={mat}
        color="#ffffff"
        map={DOT}
        transparent
        depthWrite={false}
        size={0.2}
      />
    </points>
  );
}
