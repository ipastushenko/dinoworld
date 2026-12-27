/** The detailed dinosaur model is drawn nearer than this (metres from the camera). */
export const DETAIL_NEAR = 25;
/** ...and kept until a little farther, so it does not flicker at the border. */
export const DETAIL_KEEP = 29;

/** Nearer than this the detailed model is built ahead (in idle time). */
export const DETAIL_PREPARE = 45;

/** Detailed dinosaurs up close: off on "Fast" (set by the game from the graphics level). */
export const dinoDetail = { on: true };
