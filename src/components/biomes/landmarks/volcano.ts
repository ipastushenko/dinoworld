import {
  BufferAttribute,
  BufferGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { hash2 } from '@/components/jungle/noise';

import { CONE, LAVA, lavaHalf } from '../worlds/volcano';

/**
 * The volcano's own parts beside its cone (the cone is the land itself): the lava — a lake in the
 * crater, three rivers down the slope and a pool at each one's foot, all one shape with a lava
 * shader that flows and glows (one draw) — and a column of smoke from the crater (one draw).
 */

const LAVA_VERTEX = /* glsl */ `
#include <fog_pars_vertex>
attribute vec2 aLava; // flow speed, edge (0 middle .. 1 bank)
varying vec2 vFlow;
varying float vEdge;
uniform float uTime;
void main() {
  vFlow = uv - vec2(uTime * aLava.x, 0.0);
  vEdge = aLava.y;
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const LAVA_FRAGMENT = /* glsl */ `
#include <fog_pars_fragment>
varying vec2 vFlow;
varying float vEdge;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = vFlow * vec2(0.35, 0.9);
  float a = n(p);
  float b = n(p * 2.7 + 3.1);
  // Dark plates of cooling crust with bright cracks between, thicker at the banks.
  float crust = smoothstep(0.5, 0.7, a * 0.6 + b * 0.4 + vEdge * 0.35);
  vec3 hot = mix(vec3(1.0, 0.36, 0.04), vec3(1.0, 0.78, 0.3), b);
  vec3 dark = vec3(0.14, 0.05, 0.03);
  gl_FragColor = vec4(mix(hot * 2.0, dark, crust), 1.0);
  #include <fog_fragment>
}`;

function lavaMaterial(): ShaderMaterial {
  const m = new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: LAVA_VERTEX,
    fragmentShader: LAVA_FRAGMENT,
    fog: true,
    toneMapped: false,
  });
  return m;
}

function lavaGeometry(heightAt: (x: number, z: number) => number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const lava: number[] = [];
  const idx: number[] = [];
  const put = (
    x: number,
    z: number,
    lift: number,
    u: number,
    v: number,
    speed: number,
    e: number,
  ) => {
    pos.push(x, heightAt(x, z) + lift, z);
    uv.push(u, v);
    lava.push(speed, e);
    return pos.length / 3 - 1;
  };

  // The lake in the crater: a flat disc a little above the crater's floor.
  const level = heightAt(CONE.x, CONE.z) + 4;
  const lakeR = CONE.crater * 0.62;
  const mid = pos.length / 3;
  pos.push(CONE.x, level, CONE.z);
  uv.push(CONE.x * 0.6, CONE.z * 0.6);
  lava.push(0.12, 0);
  const sides = 28;
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    const x = CONE.x + Math.cos(a) * lakeR;
    const z = CONE.z + Math.sin(a) * lakeR;
    pos.push(x, level, z);
    uv.push(x * 0.6, z * 0.6);
    lava.push(0.12, 0.8);
  }
  for (let k = 0; k < sides; k++) idx.push(mid, mid + 1 + ((k + 1) % sides), mid + 1 + k);

  // The rivers: ribbons five vertices across laid on the ground of their grooves.
  for (const river of LAVA) {
    const xs = river.line.xs;
    const zs = river.line.zs;
    const n = xs.length;
    let along = 0;
    const start = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const x = xs[i] ?? 0;
      const z = zs[i] ?? 0;
      const nx = xs[Math.min(n - 1, i + 1)] ?? x;
      const nz = zs[Math.min(n - 1, i + 1)] ?? z;
      const px = xs[Math.max(0, i - 1)] ?? x;
      const pz = zs[Math.max(0, i - 1)] ?? z;
      let dx = nx - px;
      let dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      if (i > 0) along += Math.hypot(x - (xs[i - 1] ?? x), z - (zs[i - 1] ?? z));
      const w = lavaHalf(Math.hypot(x - CONE.x, z - CONE.z));
      for (const s of [-1, -0.5, 0, 0.5, 1]) {
        put(x - dz * w * s, z + dx * w * s, 0.45, along, s * w, 1.4, Math.abs(s));
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < 4; k++) {
        const a = start + i * 5 + k;
        idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5);
      }
    }
    // The pool at its foot.
    const fx = xs[n - 1] ?? 0;
    const fz = zs[n - 1] ?? 0;
    const pr = 6.5;
    const centre = put(fx, fz, 0.4, fx * 0.5, fz * 0.5, 0.2, 0);
    const ring: number[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const r = pr * (0.85 + 0.2 * hash2(k, fx, 3));
      const x = fx + Math.cos(a) * r;
      const z = fz + Math.sin(a) * r;
      ring.push(put(x, z, 0.4, x * 0.5, z * 0.5, 0.2, 0.9));
    }
    for (let k = 0; k < 16; k++) idx.push(centre, ring[(k + 1) % 16] ?? 0, ring[k] ?? 0);
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aLava', new BufferAttribute(new Float32Array(lava), 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** A column of smoke: puffs rising from the crater, growing and leaning with the wind. */
function smokeGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    // Each level a cluster of billows that spreads wider as it rises, leaning with the wind.
    const n = 3 + Math.floor(t * 3);
    for (let k = 0; k < n; k++) {
      const r = (7 + t * t * 30) * (0.6 + hash2(i, k, 9) * 0.5);
      const a = hash2(i, k + 3, 9) * Math.PI * 2;
      const off = (3 + t * t * 45) * (0.4 + 0.6 * hash2(i, k + 6, 9));
      const g = new IcosahedronGeometry(r, 1);
      g.scale(1, 0.7, 1);
      g.translate(
        t * t * 110 + Math.cos(a) * off,
        22 + t * 160 + (hash2(i, k + 9, 9) - 0.5) * 10,
        -t * 30 + Math.sin(a) * off,
      );
      g.deleteAttribute('uv');
      parts.push(g);
    }
  }
  const m = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return m;
}

export function volcanoLandmark(heightAt: (x: number, z: number) => number): Object3D {
  const group = new Group();

  const lava = lavaMaterial();
  const lavaMesh = new Mesh(lavaGeometry(heightAt), lava);
  lavaMesh.frustumCulled = false;
  const time = lava.uniforms.uTime;
  lavaMesh.onBeforeRender = () => {
    if (time) time.value = performance.now() / 1000;
  };
  group.add(lavaMesh);

  const smoke = new Mesh(
    smokeGeometry(),
    new MeshLambertMaterial({ color: '#7a7270', flatShading: true }),
  );
  smoke.position.set(CONE.x, heightAt(CONE.x + CONE.crater, CONE.z), CONE.z);
  // The column turns slowly, so its puffs seem to roll.
  smoke.onBeforeRender = () => {
    smoke.rotation.y = performance.now() / 60000;
  };
  group.add(smoke);
  return group;
}
