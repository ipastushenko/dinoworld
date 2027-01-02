import { useFrame } from '@react-three/fiber';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Group, Mesh, Vector3 } from 'three';

import type { DinoMotion } from '@/components/world/dinoAssets';
import { DinoBody } from '@/components/world/DinoBody';
import { saddleBuilder } from '@/components/worldLook/heroModel';
import type { DinoColor, Species } from '@/game/types';
import type { Mount as MountKind } from '@/game/world3d/hunt';

import { heroMaterial } from './heroMaterial';
import { MOUNT_GROW, SADDLE_SIZE, type MountHandle } from './mountSeat';

interface MountProps {
  species: MountKind;
  color: DinoColor;
  /** A lab kind with this body (it rides in the body of its kind). */
  parts?: Species | undefined;
}

/**
 * The farm dinosaur under the explorer, in its new body and a bit bigger, so a rider fits on
 * its back, with a red saddle over its spine. The parent moves and turns the group; the legs
 * step as fast as it goes, a flyer beats its wings.
 */
export const Mount = forwardRef<Group, MountProps>(function Mount({ species, color, parts }, ref) {
  const group = useMemo(() => {
    const g = new Group();
    g.name = 'valley-mount';
    return g;
  }, []);
  useImperativeHandle(ref, () => group, [group]);
  const motion = useRef<DinoMotion>({ speed: 0, mode: 'stand' });
  const seat = useRef(new Vector3(0, -1, 0));
  const saddle = useMemo(() => {
    const m = new Mesh(saddleBuilder().geometry(true), heroMaterial());
    m.castShadow = true;
    m.scale.setScalar(SADDLE_SIZE[species]);
    m.visible = false;
    return m;
  }, [species]);
  useEffect(() => {
    const g = group;
    const handle: MountHandle = { motion: motion.current, seat: seat.current };
    g.userData.mount = handle;
    return () => {
      delete g.userData.mount;
      saddle.geometry.dispose();
    };
  }, [saddle, group]);
  useFrame(() => {
    placeSaddle(saddle, seat.current);
  });
  return (
    <primitive object={group}>
      <DinoBody
        species={species}
        color={color}
        grow={MOUNT_GROW[species]}
        motion={motion}
        seat={seat}
        parts={parts}
      />
      <primitive object={saddle} />
    </primitive>
  );
});

function placeSaddle(saddle: Mesh, seat: Vector3) {
  saddle.visible = seat.y > 0;
  saddle.position.set(seat.x, seat.y - 0.04, seat.z);
}
