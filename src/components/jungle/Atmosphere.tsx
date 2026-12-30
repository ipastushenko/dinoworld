import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BackSide,
  Color,
  FogExp2,
  ShaderMaterial,
  Vector3,
  type DirectionalLight,
  type HemisphereLight,
  type Mesh,
  type Scene,
} from 'three';

import { state } from './jungleState';
import { kit } from './kit';
import { blendLook, live, TIME_CHANGE } from './timeOfDay';

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uGlow;
uniform float uDisc;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(up, 0.55));
  // Below the horizon the sky is the haze (hidden behind the hills anyway).
  col = mix(col, uFog, smoothstep(0.08, -0.02, d.y));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSun * (pow(s, 8.0) * 0.35 + pow(s, 64.0) * 0.5) * uGlow;
  col += uSun * smoothstep(0.9993, 0.9996, s) * uDisc * 2.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const setUniform = (m: ShaderMaterial, name: string, value: unknown) => {
  const u = m.uniforms[name];
  if (u) u.value = value;
};

/** How thick the air is on the ground and in flight. */
const FOG_WALK = 0.0026;
const FOG_FLY = 0.0019;

interface Parts {
  fog: FogExp2;
  sky: ShaderMaterial;
  sky3d: Mesh | null;
  sun: DirectionalLight | null;
  hemi: HemisphereLight | null;
}

/** Moves the time of day on and puts its look into the sky, the lights and the haze. */
function applyLook(scene: Scene, cam: Vector3, dt: number, p: Parts) {
  if (state.timeBlend < 1) state.timeBlend = Math.min(1, state.timeBlend + dt / TIME_CHANGE);
  blendLook(state.timeFrom, state.time, state.timeBlend, live);
  if (scene.fog !== p.fog) scene.fog = p.fog;
  p.fog.color.copy(live.fog);
  const walk = kit.fog?.[0] ?? FOG_WALK;
  const fly = kit.fog?.[1] ?? FOG_FLY;
  p.fog.density = walk + (fly - walk) * state.view.air;
  scene.background = live.fog;
  const sky = p.sky;
  setUniform(sky, 'uTop', live.skyTop);
  setUniform(sky, 'uHorizon', live.skyHorizon);
  setUniform(sky, 'uFog', live.fog);
  setUniform(sky, 'uSun', live.sun);
  setUniform(sky, 'uSunDir', live.sunDir);
  setUniform(sky, 'uGlow', live.glow);
  setUniform(sky, 'uDisc', live.disc);
  p.sky3d?.position.copy(cam);
  const sun = p.sun;
  if (sun) {
    sun.color.copy(live.sun);
    sun.intensity = live.sunIntensity;
    sun.position.copy(cam).addScaledVector(live.sunDir, 200);
    sun.target.position.copy(cam);
    sun.target.updateMatrixWorld();
  }
  const hemi = p.hemi;
  if (hemi) {
    hemi.color.copy(live.hemiSky);
    hemi.groundColor.copy(live.hemiGround);
    hemi.intensity = live.hemiIntensity;
  }
}

/** The sky, the sun (or moon), the light from the sky and the haze; changes with the time. */
export function Atmosphere() {
  const sunRef = useRef<DirectionalLight>(null);
  const hemiRef = useRef<HemisphereLight>(null);
  const skyRef = useRef<Mesh>(null);
  const fog = useMemo(() => new FogExp2(new Color('#bcd8d4'), FOG_WALK), []);
  const sky = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new Color() },
          uHorizon: { value: new Color() },
          uFog: { value: new Color() },
          uSun: { value: new Color() },
          uSunDir: { value: new Vector3() },
          uGlow: { value: 0 },
          uDisc: { value: 1 },
        },
      }),
    [],
  );

  useFrame((root, dt) => {
    applyLook(root.scene, root.camera.position, dt, {
      fog,
      sky,
      sky3d: skyRef.current,
      sun: sunRef.current,
      hemi: hemiRef.current,
    });
  });

  return (
    <>
      <mesh ref={skyRef} material={sky} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[1500, 32, 16]} />
      </mesh>
      <directionalLight ref={sunRef} />
      <hemisphereLight ref={hemiRef} />
    </>
  );
}
