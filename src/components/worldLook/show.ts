/**
 * The showcase's clock and what the page shows over the scene (shared by the show in the 3D
 * scene, the page's buttons and the look spec). Seconds; `playing` runs it on.
 */
export const show = {
  t: 0,
  playing: false,
  /** A line over the scene: 0 none, else the day the young tree is growing (1..3). */
  label: 0,
};

export function play(from = 0): void {
  show.t = from;
  show.playing = true;
}

/** Stops the clock at a moment (for pictures). */
export function freeze(t: number): void {
  show.t = t;
  show.playing = false;
}
