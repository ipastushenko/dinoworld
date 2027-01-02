import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three';

import { landLightPatch } from './landLight';
import { warmLater } from './warmList';

const std = (color: string, extra: Partial<MeshStandardMaterial> = {}) =>
  warmLater(
    Object.assign(
      new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 }),
      { onBeforeCompile: landLightPatch },
      extra,
    ),
  );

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
  glow: std('#e8b860', { emissive: new Color('#e08a2a'), emissiveIntensity: 0.4 }),
  sign: std('#e8d2a0'),
  path: std('#c9b48a'),
  /** The lab's flasks and its glass dome. */
  potion: std('#7dff8a', { emissive: new Color('#3aff7a'), emissiveIntensity: 0.8 }),
  // Not too smooth: a mirror-like dome caught the moon in a blinding spot.
  glass: std('#bfe8ff', { roughness: 0.45, metalness: 0, transparent: true, opacity: 0.55 }),
  /** The blinking light on the lab's antenna. */
  alarm: std('#ff5a4a', { emissive: new Color('#ff2a1a'), emissiveIntensity: 1.2 }),
  flagBlue: std('#3e7cb1', { side: DoubleSide }),
  flagYellow: std('#f2c234', { side: DoubleSide }),
  jeans: std('#3d4a63'),
  skin: std('#f1c9a0'),
};

/** Shirts of the visitors standing in line at the ticket booth. */
export const SHIRT_MATS = ['#e0533a', '#3a7be0', '#7bc043'].map((c) => std(c));

export const PETALS = ['#ff6fa8', '#ffd23f', '#b48cff', '#ff8a3d', '#ffffff'].map((c) => std(c));

/**
 * Lamps and windows glow in the dark: softly, below the bloom threshold, so a window at night
 * is warm and lit, not a blinding spot.
 */
export function setFarmNight(daylight: number) {
  FM.glow.emissiveIntensity = 0.4 + (1 - daylight) * 0.6;
  FM.potion.emissiveIntensity = 0.6 + (1 - daylight) * 0.5;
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
