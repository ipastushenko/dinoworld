import { useFrame } from '@react-three/fiber';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { BufferGeometry, Group, Mesh, Vector3 } from 'three';

import type { DinoMotion } from '@/components/world/dinoAssets';
import { DinoBody } from '@/components/world/DinoBody';
import { saddleBuilder } from '@/components/worldLook/heroModel';
import type { DinoColor, Species } from '@/game/types';
import type { Mount as MountKind } from '@/game/world3d/hunt';

import { heroMaterial } from './heroMaterial';
import { MOUNT_GROW, newSeat, type MountHandle, type SeatPose } from './mountSeat';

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
  const seat = useRef(newSeat());
  const saddle = useMemo(() => {
    const m = new Mesh(SADDLE_LATER, heroMaterial());
    m.castShadow = true;
    m.visible = false;
    return m;
  }, []);
  useEffect(() => {
    const g = group;
    const handle: MountHandle = { motion: motion.current, seat: seat.current };
    g.userData.mount = handle;
    return () => {
      delete g.userData.mount;
      if (saddle.geometry !== SADDLE_LATER) saddle.geometry.dispose();
    };
  }, [saddle, group]);
  useFrame(() => {
    // Made to the back's width once the body is there (and again for another body).
    const w = seat.current.width;
    if (
      seat.current.at.y > 0 &&
      Math.abs(w - ((saddle.userData.width as number | undefined) ?? -1)) > 0.02
    ) {
      if (saddle.geometry !== SADDLE_LATER) saddle.geometry.dispose();
      saddle.geometry = saddleBuilder(w).geometry(true);
      saddle.userData.width = w;
    }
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

const _down = new Vector3();
/** (the saddle's shape until the back is known) */
const SADDLE_LATER = new BufferGeometry();

/** The saddle on the top of the back, turned with it, as wide as the back. */
function placeSaddle(saddle: Mesh, seat: SeatPose) {
  saddle.visible = seat.at.y > 0;
  saddle.quaternion.copy(seat.turn);
  saddle.position.copy(seat.at).sub(_down.set(0, 0.04, 0).applyQuaternion(seat.turn));
}
