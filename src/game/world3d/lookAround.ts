/**
 * Looking around: the right mouse button (or the right stick) turns the camera around the
 * hero and tilts it up to the sky. When the hero moves and nothing is held, the view slides
 * back behind the hero's back; standing still, it stays where the child left it.
 */

/** Highest look up (radians above the usual view, about 75° above the horizon). */
export const PITCH_UP = 1.3;
/** Lowest look down below the usual view. */
export const PITCH_DOWN = -0.45;
/** How fast the view slides back while walking, and while running or flying (per second). */
export const SETTLE_WALK = 6;
export const SETTLE_RUN = 9;
/** Mouse: radians per pixel moved. */
export const MOUSE_TURN = 0.006;

export interface Look {
  /** Turn around the hero (radians, 0 = from behind). */
  yaw: number;
  /** Tilt (radians, 0 = the usual view, more = higher up to the sky). */
  pitch: number;
  /** A mouse button is held over the world: the view does not slide back. */
  mouse: boolean;
  /** The right stick is tilted. */
  pad: boolean;
}

/** The look of the running game: read by the 3D loop every frame. */
export const look: Look = { yaw: 0, pitch: 0, mouse: false, pad: false };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const clampPitch = (p: number) => Math.min(PITCH_UP, Math.max(PITCH_DOWN, p));

/** Turns the view by a mouse or stick move (`dx` to the right, `dy` up). */
export function turnLook(l: Look, dx: number, dy: number) {
  l.yaw = wrap(l.yaw - dx);
  l.pitch = clampPitch(l.pitch + dy);
}

/**
 * One frame: while the hero walks, runs, rides or flies and nothing is held, the view slides
 * back to the usual one (about half a second; faster when running or flying).
 */
export function settleLook(l: Look, dt: number, moving: boolean, fast: boolean) {
  if (!moving || l.mouse || l.pad) return;
  const k = 1 - Math.exp(-dt * (fast ? SETTLE_RUN : SETTLE_WALK));
  l.yaw = wrap(l.yaw * (1 - k));
  l.pitch *= 1 - k;
  if (Math.abs(l.yaw) < 1e-3) l.yaw = 0;
  if (Math.abs(l.pitch) < 1e-3) l.pitch = 0;
}

export function resetLook(l: Look = look) {
  l.yaw = 0;
  l.pitch = 0;
  l.mouse = false;
  l.pad = false;
}

/**
 * Where the camera stands when the view is tilted up: it comes down towards the ground behind
 * the hero (and a little closer), so the sky fills the picture above the hero.
 */
export function tiltSpot(
  spot: { distance: number; height: number },
  pitch: number,
): { distance: number; height: number } {
  if (pitch <= 0) return spot;
  const t = Math.min(1, pitch / 0.8);
  const low = 0.7;
  return {
    distance: spot.distance * (1 - 0.3 * t),
    height: spot.height + (Math.min(spot.height, low) - spot.height) * t,
  };
}

/** Angle above the horizon to look at (radians), from the usual one and the tilt. */
export const lookElevation = (usual: number, pitch: number) =>
  Math.min(1.35, Math.max(-1.2, usual + pitch));
