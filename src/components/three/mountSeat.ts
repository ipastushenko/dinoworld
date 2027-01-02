import type { Group, Vector3 } from 'three';

import type { DinoMotion } from '@/components/world/dinoAssets';
import type { Mount } from '@/game/world3d/hunt';

/** What the game loop moves on a mount: how it steps or flies, and where the saddle is. */
export interface MountHandle {
  motion: DinoMotion;
  /** The saddle's top in the mount group's space (y < 0 until the body is made). */
  seat: Vector3;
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

/** The saddle's size (1 = a blanket about a metre across), to the width of the back. */
export const SADDLE_SIZE: Record<Mount, number> = {
  raptor: 0.9,
  longneck: 1.25,
  quetzal: 0.8,
  ptero: 0.8,
};
