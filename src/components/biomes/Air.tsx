import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

import { hash2 } from '@/components/jungle/noise';
import { live } from '@/components/jungle/timeOfDay';

/**
 * Something moving in the air round the eye: falling leaves, snowflakes, ash, sparks, blown
 * sand, fireflies, bubbles, mist. A fixed set of points whose places the shader works out from
 * the time (each point loops through a box round the camera), so the main thread does nothing
 * per frame but set two numbers; one draw for the whole kind.
 */
export interface AirSpec {
  key: string;
  count: number;
  /** The box round the eye the points live in: half width, height (from the ground up). */
  half: number;
  height: number;
  /** How far below the eye the box starts (sparks rise from the lava below). */
  below?: number;
  colors: readonly string[];
  /** Point size in metres. */
  size: number;
  /** Metres a second: down (+), or up (-). */
  fall: number;
  /** Drift with the wind, metres a second (x, z). */
  wind: readonly [number, number];
  /** Swinging side to side, metres, and how fast. */
  sway: number;
  swaySpeed: number;
  shape: 'leaf' | 'flake' | 'dot' | 'puff' | 'streak';
  /** Shines (adds light): fireflies, sparks. */
  glow?: boolean;
  /** Seen by day (1) and at night (1); 0 hides it then. */
  day: number;
  night: number;
  /** Opacity. */
  alpha?: number;
  /** Fade out closer than this to the eye, metres (big puffs); default 1.5. */
  near?: number;
  /** Blinks (fireflies). */
  blink?: boolean;
}

const VERT = /* glsl */ `
attribute vec4 aSeed;
attribute vec3 aColor;
uniform float uTime;
uniform vec3 uEye;
uniform vec4 uBox; // half, height, below, size
uniform vec4 uMove; // fall, windX, windZ, sway
uniform float uNear;
uniform float uSwaySpeed;
uniform float uPixel;
varying vec3 vColor;
varying float vFade;
varying float vTurn;
varying float vBlink;
void main() {
  float half_ = uBox.x;
  float h = uBox.y;
  float t = uTime + aSeed.w * 100.0;
  vec3 p = vec3(aSeed.x * 2.0 - 1.0, aSeed.y, aSeed.z * 2.0 - 1.0) * vec3(half_, h, half_);
  p.y -= uMove.x * t;
  p.x += uMove.y * t + sin(t * uSwaySpeed + aSeed.w * 6.28) * uMove.w;
  p.z += uMove.z * t + cos(t * uSwaySpeed * 0.8 + aSeed.x * 6.28) * uMove.w;
  // Loop through the box round the eye.
  vec3 base = vec3(uEye.x - half_, uEye.y - uBox.z, uEye.z - half_);
  vec3 size = vec3(2.0 * half_, h, 2.0 * half_);
  vec3 w = base + mod(p - base, size);
  vec4 mv = modelViewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  gl_PointSize = uBox.w * uPixel / max(dist, 0.5);
  // Thin out near the box's walls (no popping) and very close to the eye.
  vec3 e = min(w - base, base + size - w) / size;
  vFade = smoothstep(0.0, 0.12, min(min(e.x, e.z), e.y)) * smoothstep(uNear * 0.3, uNear, dist);
  vColor = aColor;
  vTurn = t * (0.6 + aSeed.x) + aSeed.z * 6.28;
  vBlink = 0.5 + 0.5 * sin(t * (1.1 + aSeed.y) + aSeed.x * 20.0);
}`;

const FRAG = (shape: AirSpec['shape'], glow: boolean, blink: boolean) => /* glsl */ `
uniform float uShow;
uniform float uAlpha;
varying vec3 vColor;
varying float vFade;
varying float vTurn;
varying float vBlink;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float a;
  ${
    shape === 'leaf'
      ? `float c = cos(vTurn), s = sin(vTurn);
         q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
         // A leaf turning over: narrow when edge-on.
         q.x /= 0.25 + 0.75 * abs(sin(vTurn * 1.7));
         a = 1.0 - smoothstep(0.75, 0.95, length(vec2(q.x * 1.6, q.y)));`
      : shape === 'flake'
        ? `float r = length(q); a = (1.0 - smoothstep(0.35, 0.9, r));`
        : shape === 'puff'
          ? `q.y *= 3.0; float r2 = dot(q, q); a = exp(-r2 * 3.0) * (1.0 - smoothstep(0.5, 1.0, r2));`
          : shape === 'streak'
            ? `a = (1.0 - smoothstep(0.1, 0.25, abs(q.x))) * (1.0 - smoothstep(0.5, 1.0, abs(q.y)));`
            : `float r = length(q); a = 1.0 - smoothstep(0.2, 1.0, r);`
  }
  a *= vFade * uShow * uAlpha${blink ? ' * smoothstep(0.35, 0.9, vBlink)' : ''};
  if (a < 0.02) discard;
  vec3 col = vColor;
  ${glow ? 'gl_FragColor = vec4(col * a, 1.0);' : 'gl_FragColor = vec4(col, a);'}
  #include <colorspace_fragment>
}`;

function airPoints(spec: AirSpec): { points: Points; material: ShaderMaterial } {
  const n = spec.count;
  const seeds = new Float32Array(n * 4);
  const cols = new Float32Array(n * 3);
  const c = new Color();
  for (let i = 0; i < n; i++) {
    seeds.set([hash2(i, 1, 7), hash2(i, 2, 7), hash2(i, 3, 7), hash2(i, 4, 7)], i * 4);
    c.set(spec.colors[i % spec.colors.length] ?? '#ffffff');
    cols.set([c.r, c.g, c.b], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new Float32BufferAttribute(seeds, 4));
  g.setAttribute('aColor', new Float32BufferAttribute(cols, 3));
  const material = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG(spec.shape, !!spec.glow, !!spec.blink),
    transparent: true,
    depthWrite: false,
    blending: spec.glow ? AdditiveBlending : NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uEye: { value: new Vector3() },
      uBox: { value: [spec.half, spec.height, spec.below ?? 2, spec.size] },
      uMove: { value: [spec.fall, spec.wind[0], spec.wind[1], spec.sway] },
      uSwaySpeed: { value: spec.swaySpeed },
      uNear: { value: spec.near ?? 1.5 },
      uPixel: { value: 600 },
      uShow: { value: 1 },
      uAlpha: { value: spec.alpha ?? 1 },
    },
  });
  const points = new Points(g, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  return { points, material };
}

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
