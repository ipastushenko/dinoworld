/** Raindrops on the "glass" of the screen (see ScreenFeel). */

export interface Drop {
  x: number;
  y: number;
  r: number;
  speed: number;
  wait: number;
  /** How far it may still slide (px) before it dries up. */
  slide: number;
  /** 1 = a fresh drop, 0 = dried up. */
  wet: number;
}

/**
 * A new drop on the left or right edge of the screen (a little into the top corners), never
 * over the middle where the game is.
 */
export function newDrop(w: number, h: number): Drop {
  const band = 0.13;
  const left = Math.random() < 0.5;
  const x = left ? Math.random() * w * band : w - Math.random() * w * band;
  return {
    x,
    y: Math.random() * h * 0.92,
    r: 3 + Math.random() * 4,
    speed: 0,
    wait: Math.random() * 3,
    slide: 40 + Math.random() * 110,
    wet: 1,
  };
}
