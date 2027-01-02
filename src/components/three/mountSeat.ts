import { Quaternion, Vector3, type Group } from 'three';

import type { DinoMotion } from '@/components/world/dinoAssets';
import { HIP_Y } from '@/components/worldLook/heroModel';
import type { Mount } from '@/game/world3d/hunt';

/** Where a rider sits this frame, in the mount group's space. */
export interface SeatPose {
  /** The top of the back under the saddle (y < 0 until the body is made). */
  at: Vector3;
  /** How the back is turned there (it bobs, pitches and rolls with the steps and the wings). */
  turn: Quaternion;
  /** Half the back's width under the saddle, metres. */
  width: number;
}

export const newSeat = (): SeatPose => ({
  at: new Vector3(0, -1, 0),
  turn: new Quaternion(),
  width: 0.3,
});

/** What the game loop moves on a mount: how it steps or flies, and where the saddle is. */
export interface MountHandle {
  motion: DinoMotion;
  seat: SeatPose;
}

const _q = new Quaternion();
const _at = new Vector3();
const _hip = new Vector3();

/**
 * Sets the rider (a group in the same space as the mount's) in the saddle: the hips on the top
 * of the back, turned with the mount and with its back. False until the body is made.
 */
export function sitRider(mount: Group, seat: SeatPose, rider: Group): boolean {
  if (seat.at.y <= 0) return false;
  mount.updateMatrix();
  _at.copy(seat.at).applyMatrix4(mount.matrix);
  _q.copy(mount.quaternion).multiply(seat.turn);
  rider.quaternion.copy(_q);
  _hip.set(0, HIP_Y - 0.08, 0).applyQuaternion(_q);
  rider.position.copy(_at).sub(_hip);
  return true;
}

export function mountHandle(g: Group | null): MountHandle | null {
  return (g?.userData.mount as MountHandle | undefined) ?? null;
}

/**
 * A ridden dinosaur is drawn bigger than its wild kin, so the explorer fits on its back: a
 * raptor as big as a horse, a young-sized long-neck, the fliers with wings wide enough to
 * carry a rider.
 */
export const MOUNT_GROW: Record<Mount, number> = {
  raptor: 1.7,
  longneck: 0.34,
  quetzal: 0.5,
  ptero: 3.2,
};
