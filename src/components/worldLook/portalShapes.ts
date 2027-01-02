import {
  Color,
  DoubleSide,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  type BufferGeometry,
  type Texture,
  type Vector3,
} from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { GLYPHS, glyphPoint } from '@/game/glyphs';

import { box, block, faceted, mix, V } from './build';

/**
 * The ancient people's portal arch, in the ruins' own stone: a stepped base, two pillars of
 * rough blocks, a round arch of wedge stones with a big keystone, and their signs carved over
 * it (both faces). Facing +z, standing on y = 0, the opening's middle on x = 0.
 * - `stone`: the blocks (one merged shape, lit like the showcases' buildings);
 * - `signs`: the carved signs, apart (an unlit material that glows when the arch wakes);
 * - the veil: the shimmering sheet in the opening (see veilMaterial).
 * Sizes in metres; shared by the showcase and the game.
 */

/** The opening: half its width, and the height where its round top starts. */
export const OPEN_HALF = 1.65;
export const OPEN_SPRING = 3.2;
/** The arch's centre line (the pillars' middle), its top, and how deep the stones are. */
const PILLAR_X = 2.15;
const PILLAR_W = 1.0;
const DEPTH = 1.0;
const BASE_H = 0.5;
/** How tall the whole arch stands (for the camera and the map). */
export const ARCH_TOP = BASE_H + OPEN_SPRING + PILLAR_X + 0.55;
/** Where one stands to step through: this far in front of the arch (either side). */
export const ARCH_STEP = 1.6;

export interface ArchStone {
  stone: RGB;
  moss: RGB | null;
}

/** A few signs carved in a row along `side` from `c`, facing `n`, each `size` high. */
function carve(
  glow: Builder,
  c: Vector3,
  side: Vector3,
  up: Vector3,
  n: Vector3,
  ids: readonly number[],
  size: number,
) {
  const w = size * 0.12;
  const lift = n.clone().multiplyScalar(0.012);
  ids.forEach((id, k) => {
    const sign = GLYPHS[id % GLYPHS.length];
    if (!sign) return;
    const o = c
      .clone()
      .addScaledVector(side, (k - (ids.length - 1) / 2) * size * 1.35)
      .add(lift);
    const at = (p: number) => {
      const { x, y } = glyphPoint(p);
      return o
        .clone()
        .addScaledVector(side, (x - 0.5) * size)
        .addScaledVector(up, (0.5 - y) * size);
    };
    const stroke = (a: Vector3, b: Vector3) => {
      const d = b.clone().sub(a);
      const len = d.length();
      const across = len < 1e-4 ? side.clone() : d.clone().normalize().cross(n).normalize();
      const ext =
        len < 1e-4
          ? side.clone().multiplyScalar(w)
          : d
              .clone()
              .normalize()
              .multiplyScalar(w * 0.5);
      const p0 = a.clone().sub(ext);
      const p1 = b.clone().add(ext);
      const v = [
        p0.clone().addScaledVector(across, -w / 2),
        p0.clone().addScaledVector(across, w / 2),
        p1.clone().addScaledVector(across, -w / 2),
        p1.clone().addScaledVector(across, w / 2),
      ].map((p) => glow.vertex(p.x, p.y, p.z, [1, 1, 1], 1));
      glow.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
      glow.quad(v[1] ?? 0, v[0] ?? 0, v[3] ?? 0, v[2] ?? 0);
    };
    for (const line of sign.lines) {
      if (line.length === 1) stroke(at(line[0] ?? 4), at(line[0] ?? 4));
      for (let i = 0; i + 1 < line.length; i++) stroke(at(line[i] ?? 0), at(line[i + 1] ?? 0));
    }
    for (const p of sign.rings) {
      const m = at(p);
      const r = size * 0.13;
      for (let s = 0; s < 8; s++) {
        const a0 = (s / 8) * Math.PI * 2;
        const a1 = ((s + 1) / 8) * Math.PI * 2;
        stroke(
          m
            .clone()
            .addScaledVector(side, Math.cos(a0) * r)
            .addScaledVector(up, Math.sin(a0) * r),
          m
            .clone()
            .addScaledVector(side, Math.cos(a1) * r)
            .addScaledVector(up, Math.sin(a1) * r),
        );
      }
    }
  });
}

/**
 * The arch's stone and signs. `seed` varies the stones' shades and which signs are carved, so
 * no two arches are quite alike.
 */
export function archGeometry(
  look: ArchStone,
  seed: number,
): { stone: BufferGeometry; signs: BufferGeometry } {
  const b = new Builder();
  const glow = new Builder();
  const shade = (k: number) => mix(look.stone, [0.25, 0.24, 0.22], hash2(k, seed, 41) * 0.35);

  // The base: two broad steps, a little worn.
  block(b, 0, BASE_H * 0.25, 0, PILLAR_X * 2 + 2.6, BASE_H * 0.5, DEPTH + 3.4, shade(1));
  block(b, 0, BASE_H * 0.75, 0, PILLAR_X * 2 + 1.6, BASE_H * 0.5, DEPTH + 1.6, shade(2));

  // The pillars: rough blocks, each a touch out of line, a wider foot and a capital.
  const rows = 4;
  const rowH = OPEN_SPRING / rows;
  for (const s of [-1, 1]) {
    const x = s * PILLAR_X;
    block(b, x, BASE_H + 0.18, 0, PILLAR_W + 0.35, 0.36, DEPTH + 0.35, shade(3 + s));
    for (let r = 0; r < rows; r++) {
      const j = (hash2(r, s * 7 + seed, 42) - 0.5) * 0.08;
      block(
        b,
        x + j,
        BASE_H + 0.36 + rowH * (r + 0.5) - 0.18 * ((r + 0.5) / rows),
        j * 0.5,
        PILLAR_W - 0.02 * r,
        rowH - 0.05,
        DEPTH - 0.02 * r,
        shade(10 + r * 2 + s),
        j,
      );
    }
    block(b, x, BASE_H + OPEN_SPRING + 0.05, 0, PILLAR_W + 0.25, 0.22, DEPTH + 0.2, shade(20 + s));
  }

  // The round top: wedge stones round the opening, the keystone bigger.
  const cy = BASE_H + OPEN_SPRING + 0.16;
  const stones = 9;
  const r0 = OPEN_HALF;
  const r1 = PILLAR_X + PILLAR_W / 2;
  for (let k = 0; k < stones; k++) {
    const a0 = Math.PI - (k / stones) * Math.PI;
    const a1 = Math.PI - ((k + 1) / stones) * Math.PI;
    const am = (a0 + a1) / 2;
    const key = k === (stones - 1) / 2;
    const out = key ? r1 + 0.35 : r1;
    const rad = V(Math.cos(am), Math.sin(am), 0);
    const tan = V(-Math.sin(am), Math.cos(am), 0);
    const half = ((a0 - a1) / 2) * ((r0 + out) / 2) - 0.03;
    const c = V(0, cy, 0).addScaledVector(rad, (r0 + out) / 2);
    box(
      b,
      c,
      tan.clone().multiplyScalar(key ? half * 1.15 : half),
      rad.clone().multiplyScalar((out - r0) / 2),
      V(0, 0, (DEPTH + (key ? 0.15 : 0)) / 2),
      shade(30 + k),
    );
  }
  // Moss on the top and the steps, where the place has it.
  if (look.moss) {
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (0.15 + 0.7 * hash2(k, seed, 43));
      const p = V(0, cy, 0).addScaledVector(V(Math.cos(a), Math.sin(a), 0), r1 + 0.02);
      block(b, p.x, p.y, (hash2(k, seed, 44) - 0.5) * 0.5, 0.5, 0.1, 0.6, look.moss, -a);
    }
  }

  // The signs: up each pillar's face and round the arch, on both faces; the keystone's own
  // sign bigger.
  const pick = (k: number) => Math.floor(hash2(k, seed, 45) * GLYPHS.length);
  for (const face of [1, -1]) {
    const n = V(0, 0, face);
    const side = V(face, 0, 0);
    const up = V(0, 1, 0);
    for (const s of [-1, 1])
      for (let r = 0; r < 3; r++)
        carve(
          glow,
          V(s * PILLAR_X, BASE_H + 0.75 + r * 0.95, face * (DEPTH / 2)),
          side,
          up,
          n,
          [pick(s * 10 + r)],
          0.5,
        );
    for (let k = 0; k < stones; k++) {
      const am = Math.PI - ((k + 0.5) / stones) * Math.PI;
      const rad = V(Math.cos(am), Math.sin(am), 0);
      const tan = V(-Math.sin(am), Math.cos(am), 0).multiplyScalar(face);
      const key = k === (stones - 1) / 2;
      const c = V(0, cy, face * (DEPTH / 2 + (key ? 0.075 : 0))).addScaledVector(
        rad,
        (r0 + r1) / 2 + (key ? 0.15 : 0),
      );
      carve(glow, c, tan.clone().multiplyScalar(-1), rad, n, [pick(50 + k)], key ? 0.6 : 0.4);
    }
  }
  return { stone: faceted(b), signs: glow.geometry(false) };
}

/** The opening's shape: straight sides, a round top (in the arch's own plane, z = 0). */
export function veilGeometry(): BufferGeometry {
  const s = new Shape();
  const y0 = BASE_H;
  const spring = BASE_H + OPEN_SPRING + 0.16;
  s.moveTo(-OPEN_HALF, y0);
  s.lineTo(OPEN_HALF, y0);
  s.lineTo(OPEN_HALF, spring);
  s.absarc(0, spring, OPEN_HALF, 0, Math.PI, false);
  s.lineTo(-OPEN_HALF, y0);
  const g = new ShapeGeometry(s, 24);
  // uv over the opening's box: 0..1 across and up.
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  if (pos && uv) {
    const top = spring + OPEN_HALF;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + OPEN_HALF) / (OPEN_HALF * 2), (pos.getY(i) - y0) / (top - y0));
    }
    uv.needsUpdate = true;
  }
  return g;
}

export interface VeilUniforms {
  [name: string]: { value: unknown };
  uMap: { value: Texture | null };
  /** 0 asleep (nothing drawn) .. 1 awake. */
  uWake: { value: number };
  /** 0..1: how much of the far place shows through the shimmer. */
  uShow: { value: number };
  uTime: { value: number };
  uTint: { value: Color };
  /** A flash: the sheet turns to white light. */
  uFlash: { value: number };
}

/**
 * The veil: a shimmering sheet of light that swirls round the middle, the far place showing
 * through it (a picture taken once, not drawn live). Unlit, see-through, one draw.
 */
export function veilMaterial(): ShaderMaterial & { uniforms: VeilUniforms } {
  const uniforms: VeilUniforms = {
    uMap: { value: null },
    uWake: { value: 0 },
    uShow: { value: 0 },
    uTime: { value: 0 },
    uTint: { value: new Color(0.45, 0.75, 1.0) },
    uFlash: { value: 0 },
  };
  const m = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uWake;
      uniform float uShow;
      uniform float uTime;
      uniform float uFlash;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        if (uWake <= 0.001) discard;
        vec2 c = vUv - vec2(0.5, 0.45);
        float r = length(c * vec2(1.0, 0.75));
        float a = atan(c.y, c.x);
        // A slow swirl, stronger near the edge; ripples running inward.
        float swirl = sin(a * 3.0 + r * 10.0 - uTime * 1.6) * 0.5 + 0.5;
        float ripple = sin(r * 26.0 - uTime * 3.2) * 0.5 + 0.5;
        vec2 bend = c * (0.04 * sin(r * 18.0 - uTime * 2.4));
        vec3 far = texture2D(uMap, vUv + bend).rgb;
        float edge = smoothstep(0.25, 0.62, r);
        vec3 light = uTint * (0.55 + 0.45 * swirl) + vec3(0.25) * ripple * edge;
        float through = uShow * (1.0 - edge * 0.8);
        vec3 col = mix(light, far, through);
        col += uTint * edge * 0.6;
        col = mix(col, vec3(1.6, 1.6, 1.5), uFlash);
        float alpha = uWake * mix(0.55 + 0.35 * edge, 1.0, max(through, uFlash));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  }) as ShaderMaterial & { uniforms: VeilUniforms };
  return m;
}

/** The colour of the signs: dark carving asleep, bright light awake (0..1). */
export function signColor(out: Color, wake: number, night: number): Color {
  const k = wake * (1.4 + 0.8 * night);
  return out.setRGB(0.22 + 0.5 * k, 0.2 + 0.85 * k, 0.18 + 1.1 * k);
}
