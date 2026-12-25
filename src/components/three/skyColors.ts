import { Color, Vector3 } from 'three';

/** Colours of the sky, changed every frame by the game loop. */
export const skyColors = {
  top: new Color('#4f9fe0'),
  horizon: new Color('#cfe6f2'),
  sun: new Color('#fff3d6'),
  sunDir: new Vector3(0.5, 0.5, 0.3),
  /** 0…1: how strongly the sun disc shines (0 at night). */
  sunStrength: 1,
  /** 0…1: golden hour, a warm glow around the low sun at dawn and dusk. */
  gold: 0,
};
