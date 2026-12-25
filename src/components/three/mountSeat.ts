import type { Mount } from '@/game/world3d/hunt';

/** A ridden dinosaur is drawn a bit bigger, so the hero fits on its back. */
export const MOUNT_SCALE: Record<Mount, number> = {
  raptor: 1.6,
  longneck: 1,
  quetzal: 1.25,
  ptero: 2.6,
};

/** Height of the saddle above the ground, in metres (after MOUNT_SCALE). */
export const MOUNT_SEAT: Record<Mount, number> = {
  raptor: 1.7,
  longneck: 4.1,
  quetzal: 1.75,
  ptero: 1.45,
};

/** How far forward of the saddle the dinosaur's middle is. */
export const MOUNT_FORWARD: Record<Mount, number> = {
  raptor: 0.1,
  longneck: 0.1,
  quetzal: 0.05,
  ptero: 0.05,
};

/** Where the little saddle sits on the model (before scaling). */
export const SADDLE_Y: Record<Mount, number> = {
  raptor: 1.08,
  longneck: 2.02,
  quetzal: 0.58,
  ptero: 0.58,
};

/** The saddle's size on the model: flyers are drawn much bigger, so theirs is smaller. */
export const SADDLE_SIZE: Record<Mount, number> = {
  raptor: 1,
  longneck: 1,
  quetzal: 0.45,
  ptero: 0.45,
};
