import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Points, ShaderMaterial, Vector3 } from 'three';

import { airPoints, type AirSpec } from '@/components/biomes/airPoints';
import { live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { engine as soundEngine } from '@/game/audio/engine';
import type { Biome } from '@/game/world3d/noise';

import { BIOMES, placeWeight } from './airFrame';
import { PLACE_AIR } from './biomeAir';

/** Frames at the start when every kind is drawn once, unseen (its shader is built then). */
const WARM_FRAMES = 4;

/** Rain: long streaks round the eye, as thick as the rain is. */
const RAIN: AirSpec = {
  key: 'rain',
  count: 1600,
  half: 16,
  height: 16,
  below: 5,
  colors: ['#cfd9e8', '#dfe6f2'],
  size: 0.3,
  fall: 14,
  wind: [1.5, 0.6],
  sway: 0,
  swaySpeed: 0,
  shape: 'streak',
  alpha: 0.35,
  near: 3,
  day: 1,
  night: 1,
};

interface Part {
  spec: AirSpec;
  place: Biome | null;
  points: Points;
  material: ShaderMaterial;
}

/** Shows each kind as much as its place counts, and plays the places' calls. */
function airParts(
  parts: readonly Part[],
  eye: Vector3,
  px: number,
  dt: number,
  /** The first frames: every kind is drawn (unseen, uShow 0) so all shaders are ready. */
  warm: boolean,
) {
  const w = frameState.weather;
  const raining = w.kind === 'rain' || w.kind === 'storm';
  const wet = raining ? w.strength * (w.kind === 'storm' ? 1 : 0.75) : 0;
  const inside = frameState.insideBuilding !== null;
  // The places' own calls, as often as the place counts here (quiet in the rain).
  if (!inside) {
    for (const place of BIOMES) {
      const weight = placeWeight(place);
      if (weight < 0.05) continue;
      for (const c of PLACE_AIR[place].sound.calls ?? []) {
        const rate = (c.day + (c.night - c.day) * live.night) * weight * (1 - wet * 0.7);
        if (Math.random() < rate * dt) soundEngine.playCall(c.play, 0.8);
      }
    }
  }
  for (const p of parts) {
    const u = p.material.uniforms;
    const time = p.spec.day + (p.spec.night - p.spec.day) * live.night;
    // Rain and storms keep the small flyers away; indoors nothing of it shows.
    const show = inside ? 0 : p.place ? time * placeWeight(p.place) * (1 - wet * 0.8) : wet;
    if (u.uShow) u.uShow.value = show;
    p.points.visible = warm || show > 0.01;
    if (!p.points.visible) continue;
    if (u.uTime) u.uTime.value = ((u.uTime.value as number) + dt) % 3600;
    (u.uEye?.value as Vector3 | undefined)?.copy(eye);
    if (u.uPixel) u.uPixel.value = px;
  }
}

/**
 * What moves in the air of every place (leaves, fluff, dragonflies, snow, ash, fireflies...)
 * and the rain. All of them are made at the start; each shows as much as its place counts
 * where the hero stands, so they come and go softly at the borders. One draw per kind, moved
 * in the shader: nothing is uploaded per frame.
 */
export function WorldAir({ share, rain }: { share: number; rain: number }) {
  const parts = useMemo(() => {
    const list: Part[] = [];
    for (const place of BIOMES) {
      for (const spec of PLACE_AIR[place].air) {
        const p = airPoints(spec);
        list.push({ spec, place, ...p });
      }
    }
    const r = airPoints({ ...RAIN, count: rain });
    list.push({ spec: RAIN, place: null, ...r });
    for (const p of list) {
      const n = Math.max(1, Math.round(p.spec.count * (p.place ? share : 1)));
      p.points.geometry.setDrawRange(0, n);
      p.points.name = `air-${p.place ?? 'rain'}-${p.spec.key}`;
    }
    return list;
  }, [share, rain]);
  const warmLeft = useRef(WARM_FRAMES);
  // Made anew (the graphics level changed): the new ones are drawn unseen first too.
  useEffect(() => {
    warmLeft.current = WARM_FRAMES;
  }, [parts]);
  useFrame((root, dt) => {
    const warm = warmLeft.current > 0;
    if (warm) warmLeft.current--;
    const px =
      (root.size.height * root.viewport.dpr * 0.5) /
      Math.tan((((root.camera as { fov?: number }).fov ?? 60) * Math.PI) / 360);
    airParts(parts, root.camera.position, px, dt, warm);
  });
  return (
    <group name="gfx-air">
      {parts.map((p) => (
        <primitive key={p.points.name} object={p.points} />
      ))}
    </group>
  );
}
