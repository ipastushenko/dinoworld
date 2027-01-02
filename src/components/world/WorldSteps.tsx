import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Group } from 'three';

import { frameState } from '@/components/three/frameState';
import { isAirborne, type SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { WorldSteps as Steps, worldSteps } from './worldSteps';

/**
 * Prints, puffs, rings and breath of the big world (worldSteps.ts): the explorer's boots and
 * breath from here, the dinosaurs' feet from the herd.
 */
export function WorldSteps({
  world,
  simRef,
  riding,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
  /** On a dinosaur: the explorer's own feet leave nothing. */
  riding: () => boolean;
}) {
  const steps = useMemo(() => new Steps(world), [world]);
  const root = useMemo(() => {
    const g = new Group();
    g.name = 'gfx-steps';
    steps.addTo(g);
    return g;
  }, [steps]);
  const last = useRef({ x: 0, z: 0 });
  useEffect(() => {
    worldSteps.current = steps;
    return () => {
      if (worldSteps.current === steps) worldSteps.current = null;
      steps.dispose();
    };
  }, [steps]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const sim = simRef.current;
    if (sim) {
      const { hero } = sim;
      const l = last.current;
      const moved = Math.hypot(hero.x - l.x, hero.z - l.z);
      const speed = dt > 0 && moved < 5 ? moved / dt : 0;
      l.x = hero.x;
      l.z = hero.z;
      const onFoot = !isAirborne(hero) && frameState.insideBuilding === null && !riding();
      steps.heroAt(hero.x, hero.z, onFoot, speed);
      const cold = frameState.sky.snow > 0.55 && frameState.insideBuilding === null;
      steps.breathe(hero.x, hero.z, hero.angle, cold && !isAirborne(hero), dt);
    }
    steps.update(dt);
  });
  return <primitive object={root} />;
}
