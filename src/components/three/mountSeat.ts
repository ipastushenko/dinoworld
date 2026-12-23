import type { Mount } from '@/game/world3d/hunt';

/** A ridden dinosaur is drawn a bit bigger, so the hero fits on its back. */
export const MOUNT_SCALE: Record<Mount, number> = { raptor: 1.6, longneck: 1 };

/** Height of the saddle above the ground, in metres (after MOUNT_SCALE). */
export const MOUNT_SEAT: Record<Mount, number> = { raptor: 1.7, longneck: 4.1 };

/** How far forward of the saddle the dinosaur's middle is. */
export const MOUNT_FORWARD: Record<Mount, number> = { raptor: 0.1, longneck: 0.1 };
