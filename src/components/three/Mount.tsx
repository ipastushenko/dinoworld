import { forwardRef } from 'react';
import type { Group } from 'three';

import { SPECIES } from '@/game/species';
import type { DinoColor, Species } from '@/game/types';
import type { Mount as MountKind } from '@/game/world3d/hunt';

import { dinoGeometry, dinoMaterial } from './dinoShapes';
import { MOUNT_FORWARD, MOUNT_SCALE, SADDLE_SIZE, SADDLE_Y } from './mountSeat';

interface MountProps {
  species: MountKind;
  color: DinoColor;
  /** A lab kind with this body: the head and features of `parts`. */
  parts?: Species | undefined;
}

/** The farm dinosaur under the hero. Its parent moves it; legs are "leg0"…, wings "wing-1"/"wing1". */
export const Mount = forwardRef<Group, MountProps>(function Mount({ species, color, parts }, ref) {
  const geometry = dinoGeometry(species, color, parts);
  const material = dinoMaterial(color);
  const scale = SPECIES[species].size * MOUNT_SCALE[species];
  return (
    <group ref={ref}>
      <group scale={scale} position={[0, 0, MOUNT_FORWARD[species]]}>
        <mesh geometry={geometry.body} material={material} castShadow />
        {geometry.legs.map((l, i) => (
          <mesh
            key={i}
            name={`leg${i}`}
            geometry={l.geometry}
            material={material}
            position={[l.x, l.y, l.z]}
            castShadow
          />
        ))}
        {geometry.wings.map((w) => (
          <mesh
            key={`w${w.side}`}
            name={`wing${w.side}`}
            geometry={w.geometry}
            material={material}
            position={[w.x, w.y, w.z]}
            castShadow
          />
        ))}
        {/* A little saddle. */}
        <mesh position={[0, SADDLE_Y[species], -0.05]} scale={SADDLE_SIZE[species]}>
          <boxGeometry args={[0.5, 0.08, 0.55]} />
          <meshStandardMaterial color="#8a3b2a" />
        </mesh>
      </group>
    </group>
  );
});
