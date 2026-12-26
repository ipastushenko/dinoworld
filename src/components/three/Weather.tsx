import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  ShaderMaterial,
  RingGeometry,
  type LineSegments,
  type Mesh,
} from 'three';

import { frameState } from './frameState';
import { sharedUniforms } from './seeThrough';
import { skyColors } from './skyColors';

const BOX = 26;
const TOP = 16;

/**
 * Rain around the hero: slanted streaks falling in a box that follows the camera. The falling
 * is done on the graphics card, so many drops cost almost nothing.
 */
export function Rain({ drops }: { drops: number }) {
  const ref = useRef<LineSegments>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const pos = new Float32Array(drops * 2 * 3);
    const seed = new Float32Array(drops * 2);
    for (let i = 0; i < drops; i++) {
      const x = (Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * BOX - BOX / 2;
      const z = (Math.abs(Math.sin(i * 78.233) * 12345.678) % 1) * BOX - BOX / 2;
      const s = (i * 0.618) % 1;
      for (let k = 0; k < 2; k++) {
        pos.set([x, k === 0 ? 0 : 0.9, z], (i * 2 + k) * 3);
        seed[i * 2 + k] = s;
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('seed', new BufferAttribute(seed, 1));
    return g;
  }, [drops]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: sharedUniforms.uTime,
          uCenter: { value: sharedUniforms.uSeeCam.value },
          uStrength: { value: 0 },
        },
        vertexShader: `
          attribute float seed;
          uniform float uTime;
          uniform vec3 uCenter;
          varying float vFade;
          void main() {
            vec3 p = position;
            float fall = mod(seed * ${TOP.toFixed(1)} - uTime * 14.0, ${TOP.toFixed(1)});
            // Drops stay in a box around the camera: wrap them as it moves.
            vec2 o = mod(p.xz - uCenter.xz + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
            vec3 w = vec3(uCenter.x + o.x, uCenter.y - 4.0 + fall + p.y, uCenter.z + o.y);
            w.x += p.y * 0.25;
            vFade = 1.0 - smoothstep(${(BOX * 0.3).toFixed(1)}, ${(BOX * 0.5).toFixed(1)}, length(o));
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: `
          uniform float uStrength;
          varying float vFade;
          void main() {
            gl_FragColor = vec4(0.82, 0.87, 0.95, 0.6 * uStrength * vFade);
          }`,
      }),
    [],
  );
  useFrame(() => {
    const w = frameState.weather;
    const raining = w.kind === 'rain' || w.kind === 'storm';
    const k = raining ? w.strength * (w.kind === 'storm' ? 1 : 0.75) : 0;
    setStrength(material, k);
    if (ref.current) ref.current.visible = k > 0.01;
  });
  return <lineSegments ref={ref} geometry={geometry} material={material} frustumCulled={false} />;
}

const INNER = 112;
const OUTER = 126;
const BANDS = ['#ff4b3e', '#ff9a2e', '#ffe14a', '#5ccf5a', '#4aa8ff', '#7a5cff'];

/** A rainbow far away, on the side away from the sun, after the rain. */
export function Rainbow() {
  const ref = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        fog: false,
        uniforms: { uStrength: { value: 0 } },
        vertexShader: `
          varying vec2 vPos;
          void main() {
            vPos = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform float uStrength;
          varying vec2 vPos;
          vec3 band(float t) {
            ${BANDS.map((c, i) => `if (t < ${((i + 1) / BANDS.length).toFixed(3)}) return vec3(${hexToVec(c)});`).join('\n            ')}
            return vec3(${hexToVec(BANDS[BANDS.length - 1] ?? '#ffffff')});
          }
          void main() {
            // From the outside in: red to violet; soft at both edges.
            float t = 1.0 - (length(vPos) - ${INNER.toFixed(1)}) / ${(OUTER - INNER).toFixed(1)};
            float edge = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.85, t);
            // Fade where the arc meets the ground.
            float a = atan(vPos.y, vPos.x) / 3.14159;
            float ends = smoothstep(0.0, 0.15, a) * smoothstep(1.0, 0.85, a);
            gl_FragColor = vec4(band(t) * 0.7 * uStrength * edge * ends, 1.0);
          }`,
      }),
    [],
  );
  const geometry = useMemo(() => new RingGeometry(INNER, OUTER, 64, 1, 0, Math.PI), []);
  useFrame(() => {
    // A rainbow after the rain, or over the freed Dark Town in the finale.
    const k = Math.max(frameState.weather.rainbow, frameState.show ? 1 : 0);
    setStrength(material, k);
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = k > 0.01;
    if (!mesh.visible) return;
    // Opposite the sun, standing up from the horizon, facing the camera.
    const cam = sharedUniforms.uSeeCam.value;
    const sx = -skyColors.sunDir.x;
    const sz = -skyColors.sunDir.z;
    const len = Math.hypot(sx, sz) || 1;
    mesh.position.set(cam.x + (sx / len) * 300, cam.y - 62, cam.z + (sz / len) * 300);
    mesh.rotation.set(0, Math.atan2(sx, sz), 0);
  });
  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={-1}
    />
  );
}

function hexToVec(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(3)).join(', ');
}

/** Outside the components, so the hooks linter lets a uniform change every frame. */
function setStrength(material: ShaderMaterial, value: number) {
  const u = material.uniforms.uStrength;
  if (u) u.value = value;
}
