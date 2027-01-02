import { useFrame } from '@react-three/fiber';
import { type ReactNode, useRef } from 'react';
import { Box3, FogExp2, type Group } from 'three';

import { SCENE_OF } from '@/components/towns/sceneOf';
import { GameCamp } from '@/components/worldLook/camp';
import { GameDarkTown, GamePoacherCamp } from '@/components/worldLook/dark';
import type { CampState } from '@/game/poachers';
import { campCenter } from '@/game/world3d/hunt';
import type { World } from '@/game/world3d/world';

/** What the 3D world shows of the poachers. */
export interface CampScene {
  camps: CampState[];
  won: boolean;
}

/** Exp² fog hides all but a hundredth of a thing (the eye sees none of it) at this / density. */
const FOG_GONE = Math.sqrt(Math.log(100));

/**
 * A place drawn only while any of it can show through the haze and within the camera's reach:
 * from afar (the Dark Town seen from the forest, 700 m off) the fog hides it wholly, yet its many
 * parts in view would still be drawn. Looked at a few times a second, with the fog as it is now
 * (thinner in the air).
 */
function InSight({
  name,
  x,
  z,
  children,
}: {
  name: string;
  x: number;
  z: number;
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  /** How far its parts reach from its middle: measured once, when it is built. */
  const reach = useRef(-1);
  // Shown for the first second: the shaders get ready unseen while the world loads.
  const wait = useRef(1);
  useFrame(({ camera, scene }, dt) => {
    wait.current -= dt;
    const g = ref.current;
    if (!g || wait.current > 0) return;
    wait.current = 0.25;
    if (reach.current < 0) {
      const b = new Box3().setFromObject(g);
      reach.current = b.isEmpty()
        ? 100
        : Math.max(
            Math.hypot(b.min.x - x, b.min.z - z),
            Math.hypot(b.max.x - x, b.max.z - z),
            Math.hypot(b.min.x - x, b.max.z - z),
            Math.hypot(b.max.x - x, b.min.z - z),
          );
    }
    const fog = scene.fog;
    const far = (camera as { far?: number }).far ?? Infinity;
    const gone = Math.min(
      far,
      fog instanceof FogExp2 && fog.density > 0 ? FOG_GONE / fog.density : Infinity,
    );
    const d = Math.hypot(camera.position.x - x, camera.position.z - z) - reach.current;
    g.visible = d < gone;
  });
  return (
    <group ref={ref} name={name}>
      {children}
    </group>
  );
}

/**
 * The places people made: the home camp, the Dark Town with the last poachers' camp before its
 * gate, and the poachers' camps in the wild, each in its new look.
 */
export function Places({ world, camps }: { world: World; camps: CampScene }) {
  const { home, dark } = world.landmarks;
  return (
    <>
      <InSight name="home-camp" x={home.x} z={home.z}>
        <GameCamp
          city={home}
          biome={SCENE_OF[world.biome(home.x, home.z)]}
          ground={world.height(home.x, home.z)}
        />
      </InSight>
      <InSight name="dark-town" x={dark.x} z={dark.z}>
        <GameDarkTown
          city={dark}
          ground={world.height(dark.x, dark.z)}
          campAt={campCenter(world, 3)}
          camp={camps.camps[3]}
          won={camps.won}
        />
      </InSight>
      {world.landmarks.camps.map((camp) => {
        const state = camps.camps[camp.id];
        return state ? (
          <InSight key={camp.id} name={`poacher-camp-${camp.id}`} x={camp.x} z={camp.z}>
            <GamePoacherCamp
              x={camp.x}
              z={camp.z}
              ground={world.height(camp.x, camp.z)}
              camp={state}
            />
          </InSight>
        ) : null;
      })}
    </>
  );
}
