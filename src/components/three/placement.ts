import type { Color } from 'three';

export interface Placement {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rot: number;
  color: Color;
}

export const placement = (
  x: number,
  y: number,
  z: number,
  scale: number,
  rot: number,
  color: Color,
  sy = scale,
): Placement => ({ x, y, z, sx: scale, sy, sz: scale, rot, color });
