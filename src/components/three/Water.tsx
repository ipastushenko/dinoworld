import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { Color, MeshStandardMaterial, type Mesh } from 'three';

import type { Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';

import { sharedUniforms } from './seeThrough';

const SIZE = 520;

/** One big lake surface that follows the hero; ground hides it everywhere except in hollows. */
export function Water({ followRef, shiny }: { followRef: RefObject<Vec2>; shiny: boolean }) {
  const ref = useRef<Mesh>(null);
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({
      color: new Color('#2f86c4'),
      // "Very beautiful": a smoother surface with sun glints (soft ones, see below).
      roughness: shiny ? 0.14 : 0.3,
      metalness: 0,
      transparent: true,
      opacity: 0.82,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vWaterPos;\nuniform float uTime;',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            vec2 p = vWaterPos.xz;
            float t = uTime;
            vec2 w = vec2(
              sin(p.x * 0.9 + t * 1.3) + 0.6 * sin(p.y * 1.7 - t * 1.1) + 0.3 * sin((p.x + p.y) * 3.1 + t * 2.3),
              cos(p.y * 0.8 - t * 1.2) + 0.6 * cos(p.x * 1.5 + t * 0.9) + 0.3 * cos((p.x - p.y) * 2.9 - t * 2.0)
            ) * 0.07;
            vec3 waveNormal = normalize(vec3(w.x, 1.0, w.y));
            normal = normalize((viewMatrix * vec4(waveNormal, 0.0)).xyz);
          }`,
        )
        // The sun on the water glitters but never blinds: weaker, and capped under the bloom.
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          reflectedLight.directSpecular = min(reflectedLight.directSpecular * 0.05, vec3(0.1));`,
        );
    };
    return m;
  }, [shiny]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.position.set(
      Math.round(followRef.current.x / 16) * 16,
      WATER_LEVEL - 0.15,
      Math.round(followRef.current.z / 16) * 16,
    );
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} material={material} receiveShadow>
      <planeGeometry args={[SIZE, SIZE]} />
    </mesh>
  );
}
