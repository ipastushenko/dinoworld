/**
 * Where the dinosaurs' bodies are this frame (circles on the ground), so the walking eye
 * cannot pass through them. Filled by the herd each frame.
 */
export interface Body {
  x: number;
  z: number;
  r: number;
}

let list: readonly Body[] = [];

export function setBodies(b: readonly Body[]): void {
  list = b;
}

/** Is this spot inside an animal (with a little room for the eye)? */
export function hitsBody(x: number, z: number): boolean {
  for (const b of list) {
    const r = b.r + 0.6;
    if ((x - b.x) ** 2 + (z - b.z) ** 2 < r * r) return true;
  }
  return false;
}
