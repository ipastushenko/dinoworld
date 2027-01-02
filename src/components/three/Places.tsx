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

/**
 * The places people made: the home camp, the Dark Town with the last poachers' camp before its
 * gate, and the poachers' camps in the wild, each in its new look.
 */
export function Places({ world, camps }: { world: World; camps: CampScene }) {
  const { home, dark } = world.landmarks;
  return (
    <group>
      <GameCamp
        city={home}
        biome={SCENE_OF[world.biome(home.x, home.z)]}
        ground={world.height(home.x, home.z)}
      />
      <GameDarkTown
        city={dark}
        ground={world.height(dark.x, dark.z)}
        campAt={campCenter(world, 3)}
        camp={camps.camps[3]}
        won={camps.won}
      />
      {world.landmarks.camps.map((camp) => {
        const state = camps.camps[camp.id];
        return state ? (
          <GamePoacherCamp
            key={camp.id}
            x={camp.x}
            z={camp.z}
            ground={world.height(camp.x, camp.z)}
            camp={state}
          />
        ) : null;
      })}
    </group>
  );
}
