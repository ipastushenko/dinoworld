import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BackSide, ShaderMaterial, type Mesh } from 'three';

import { skyColors } from './skyColors';

const VERTEX = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const FRAGMENT = `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uSunStrength;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, -1.0, 1.0);
  vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.55, h));
  col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.2, h));
  float d = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
  col += uSun * (pow(d, 900.0) * 2.2 + pow(d, 24.0) * 0.18) * uSunStrength;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A simple gradient sky with a soft sun; brightness stays under control for the bloom. */
export function SkyDome() {
  const ref = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: skyColors.top },
          uHorizon: { value: skyColors.horizon },
          uSun: { value: skyColors.sun },
          uSunDir: { value: skyColors.sunDir },
          uSunStrength: { value: 1 },
        },
      }),
    [],
  );
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
    setStrength(material, skyColors.sunStrength);
  });
  return (
    <mesh ref={ref} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[400, 24, 16]} />
    </mesh>
  );
}

function setStrength(material: ShaderMaterial, value: number) {
  const u = material.uniforms.uSunStrength;
  if (u) u.value = value;
}
