import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three';

const std = (color: string, extra: Partial<MeshStandardMaterial> = {}) =>
  Object.assign(new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 }), extra);

/** Materials shared by every farm building. */
export const FM = {
  wood: std('#9a6b3f'),
  darkWood: std('#5e3d22'),
  metal: std('#8a9099', { metalness: 0.5, roughness: 0.45 }),
  dirt: std('#a8875a'),
  soil: std('#6b4a2d'),
  leaf: std('#4f9a3a'),
  carrot: std('#f08a24'),
  meat: std('#c24a3a'),
  water: std('#3f8fd8', { roughness: 0.25, transparent: true, opacity: 0.85 }),
  stone: std('#a7a59c'),
  white: std('#f3ecdc'),
  roofRed: std('#c8503f'),
  ball: std('#e0453a'),
  trunk: std('#7a5233'),
  /** Warm windows and lamps: brighter at night (see setFarmNight). */
  glow: std('#ffd27a', { emissive: new Color('#ffb347'), emissiveIntensity: 0.4 }),
  sign: std('#e8d2a0'),
  path: std('#c9b48a'),
  /** The lab's flasks and its glass dome. */
  potion: std('#7dff8a', { emissive: new Color('#3aff7a'), emissiveIntensity: 0.8 }),
  glass: std('#bfe8ff', { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 }),
};

export const PETALS = ['#ff6fa8', '#ffd23f', '#b48cff', '#ff8a3d', '#ffffff'].map((c) => std(c));

/** Lamps and windows glow in the dark. */
export function setFarmNight(daylight: number) {
  FM.glow.emissiveIntensity = 0.4 + (1 - daylight) * 2.6;
}

/** See-through green or red copies used to show where a building would go. */
export const GHOST_OK = new MeshStandardMaterial({
  color: '#7dff8a',
  emissive: new Color('#2a8a35'),
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
export const GHOST_BAD = new MeshStandardMaterial({
  color: '#ff7b6b',
  emissive: new Color('#8a2a20'),
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});

/** Thin white lines on every farm cell, shown while building. */
export function gridMaterial(cells: number): MeshBasicMaterial | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(cells, cells);
  return new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}
