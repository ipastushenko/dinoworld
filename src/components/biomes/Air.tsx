import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import type { Vector3 } from 'three';

import { live } from '@/components/jungle/timeOfDay';

import { airPoints, type AirSpec } from './airPoints';

export type { AirSpec } from './airPoints';

/** The air's moving things for a biome (one or two kinds). */
export function Air({ specs }: { specs: readonly AirSpec[] }) {
  const parts = useMemo(() => specs.map(airPoints), [specs]);
  useFrame((root, dt) => {
    const eye = root.camera.position;
    const px =
      (root.size.height * root.viewport.dpr * 0.5) /
      Math.tan((((root.camera as { fov?: number }).fov ?? 60) * Math.PI) / 360);
    parts.forEach((p, i) => {
      const spec = specs[i];
      if (!spec) return;
      const u = p.material.uniforms;
      if (u.uTime) u.uTime.value = (u.uTime.value as number) + dt;
      (u.uEye?.value as Vector3 | undefined)?.copy(eye);
      if (u.uPixel) u.uPixel.value = px;
      if (u.uShow) u.uShow.value = spec.day + (spec.night - spec.day) * live.night;
      p.points.visible = (u.uShow?.value as number) > 0.01;
    });
  });
  return (
    <>
      {parts.map((p, i) => (
        <primitive key={specs[i]?.key ?? i} object={p.points} />
      ))}
    </>
  );
}
