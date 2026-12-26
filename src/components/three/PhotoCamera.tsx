import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';

import type { Shot } from '@/game/photos';
import { PHOTO_REACH } from '@/game/photos';
import { SPECIES } from '@/game/species';
import { dayLight } from '@/game/world3d/dayNight';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';

/** The camera's normal view and the zoomed one in photo mode (degrees). */
const FOV = 55;
const PHOTO_FOV = 30;
export const PHOTO_W = 320;
export const PHOTO_H = 200;
/** How near the middle of the frame (in screen halves) a dinosaur must be to count. */
const AIM_X = 0.4;
const AIM_Y = 0.5;

const at = new Vector3();

/**
 * Photo mode: the camera zooms in smoothly; when a picture is asked for it copies the last
 * frame (small, as a JPEG) and tells which wild dinosaur is in the middle of it.
 */
export function PhotoCamera({
  world,
  simRef,
  onPhoto,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
  onPhoto: (url: string, shot: Shot) => void;
}) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  useFrame(({ gl, camera }, dt) => {
    if (camera instanceof PerspectiveCamera) {
      const want = frameState.photo.on ? PHOTO_FOV : FOV;
      if (Math.abs(camera.fov - want) > 0.05) {
        camera.fov += (want - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      }
    }
    if (!frameState.photo.snap) return;
    frameState.photo.snap = false;
    frameState.photo.on = false;
    const sim = simRef.current;
    if (!sim) return;
    canvas.current ??= document.createElement('canvas');
    const pic = canvas.current;
    pic.width = PHOTO_W;
    pic.height = PHOTO_H;
    const src = gl.domElement;
    // What is inside the viewfinder (64% of the screen's width, 76% of its height).
    const scale = Math.min((src.width * 0.64) / PHOTO_W, (src.height * 0.76) / PHOTO_H);
    const w = PHOTO_W * scale;
    const h = PHOTO_H * scale;
    pic
      .getContext('2d')
      ?.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, PHOTO_W, PHOTO_H);
    const url = pic.toDataURL('image/jpeg', 0.8);
    const { hero } = sim;
    let best: Shot['species'] = null;
    let bestD = Infinity;
    let pickDino: (typeof sim.hunt.wild)[number] | null = null;
    for (const d of sim.hunt.wild) {
      const dist = Math.hypot(d.x - hero.x, d.z - hero.z);
      if (dist > PHOTO_REACH) continue;
      const size = SPECIES[d.species].size * (d.baby ? 0.5 : 1);
      at.set(d.x, world.height(d.x, d.z) + size, d.z).project(camera);
      if (at.z > 1 || Math.abs(at.x) > AIM_X || Math.abs(at.y) > AIM_Y) continue;
      const off = Math.hypot(at.x, at.y);
      if (off < bestD) {
        bestD = off;
        best = d.species;
        pickDino = d;
      }
    }
    onPhoto(url, {
      species: best,
      color: pickDino ? pickDino.color : null,
      sleep: pickDino?.mode === 'sleep',
      night: dayLight(sim.time).isNight,
      biome: world.biome(hero.x, hero.z),
    });
  });
  return null;
}
