import {
  Color,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';

import { patchLight } from '../jungleLight';
import { live } from '../timeOfDay';

import type { Coloring, CreatureDesc } from './species';

/**
 * The creatures' materials, all lit like the rest of the scene (cartoon steps of light, the
 * crowns' shade, the haze):
 * - skin: a physical material with everything drawn in the shader on the resting body (so the
 *   pattern stays on the skin as it moves): scales as Voronoi cells (big on the back, small on
 *   the belly) with a dome each and dark gaps, folds where the body bends in, a dark back and
 *   a light belly, stripes / spots / blotches, a warm glow through thin skin (membranes,
 *   crests) when the sun is behind, and a soft rim so the dinosaur stands out of the green;
 * - eyes: whites, iris, pupil and a highlight, with eyelids that blink and look around;
 * - ivory: teeth and claws.
 */

/** Shared by all creatures, fed each frame from the time of day. */
export const creatureLight = {
  uSunColor: { value: new Color(1, 1, 1) },
  uRimColor: { value: new Color(0.6, 0.75, 0.9) },
} satisfies Record<string, IUniform>;

const MOON_RIM = new Color(0.45, 0.55, 0.95);

/** Each frame: the sun on the animals, and a rim of sky light (moonlight at night). */
export function syncCreatureLight(): void {
  creatureLight.uSunColor.value.copy(live.sun).multiplyScalar(Math.min(1.2, live.sunIntensity / 2));
  // The rim keeps an animal readable against the land, at night too.
  creatureLight.uRimColor.value
    .copy(live.skyTop)
    .lerp(live.skyHorizon, 0.5)
    .lerp(MOON_RIM, live.night * 0.8);
}

const SKIN_PARS_VERT = /* glsl */ `
attribute vec4 aSkin;
attribute float aWingSkin;
uniform float uFold;
uniform vec3 uArms[10];
vec3 jOnSeg(vec3 p, vec3 a, vec3 b) {
  vec3 ab = b - a;
  return a + ab * clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
}
vec4 jToward(vec3 p, vec3 a, vec3 b, vec4 acc) {
  vec3 q = jOnSeg(p, a, b);
  vec3 d = p - q;
  float w = 1.0 / pow(dot(d, d) + 1e-5, 2.0);
  return acc + vec4(q * w, w);
}
varying vec3 vBind;
varying vec3 vBindN;
varying vec4 vSkin;
varying float vWingSkin;
`;

const SKIN_PARS_FRAG = /* glsl */ `
uniform vec3 uBack;
uniform vec3 uBelly;
uniform vec3 uPattern;
uniform vec3 uAccent;
uniform vec4 uLook;   // pattern kind, pattern size, big scales, small scales
uniform vec3 uHead;   // where the head starts (z), head in the accent colour (0/1), limbs' top (y)
uniform vec3 uSunColor;
uniform vec3 uRimColor;
uniform float uFold;
varying vec3 vBind;
varying vec3 vBindN;
varying vec4 vSkin;
varying float vWingSkin;
float jScaleEdge = 1.0;
float jScaleH = 0.0;
float jScaleFade = 0.0;
float jScaleBig = 0.0;

vec3 jHash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)),
           dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}

// F1, F2 - F1 (how far from the cell's edge), the cell's random number.
vec3 jVoronoi(vec3 x) {
  vec3 n = floor(x);
  vec3 f = fract(x);
  float f1 = 8.0;
  float f2 = 8.0;
  float id = 0.0;
  for (int k = -1; k <= 1; k++)
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k));
    vec3 h = jHash3(n + g);
    vec3 r = g + 0.15 + 0.7 * h - f;
    float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; id = h.x; }
    else if (d < f2) { f2 = d; }
  }
  f1 = sqrt(f1);
  return vec3(f1, sqrt(f2) - f1, id);
}

// One size of scales: edge (0 in the crevice), height, the cell's random number.
vec4 jScales(float size) {
  vec3 vo = jVoronoi(vBind / size);
  float edge = smoothstep(0.0, 0.11, vo.y);
  return vec4(edge, edge * (1.0 - vo.x * vo.x * 0.7) * size, vo.z, 0.0);
}
float jScaleFw(float size) { return length(fwidth(vBind / size)); }

vec3 jPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  // At a triangle's very edge the derivatives can blow up (or be NaN): keep the normal.
  if (!(abs(det) > 1e-6)) return surfNorm;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  // Never tilt more than about 30 degrees: a flipped normal shows as a black pixel.
  float g = length(grad);
  float gMax = 0.55 * abs(det);
  if (g > gMax) grad *= gMax / g;
  vec3 n = normalize(abs(det) * surfNorm - grad);
  return n == n ? n : surfNorm;
}
`;

const SKIN_COLOR = /* glsl */ `
{
  vec3 bn = normalize(vBindN);
  float dorsal = smoothstep(-0.35, 0.55, bn.y);
  vec3 col = mix(uBelly, uBack, dorsal);
  // The pattern, on the back and sides.
  float kind = uLook.x;
  float size = uLook.y;
  float pat = 0.0;
  if (kind > 0.5 && kind < 1.5) {
    float s = sin((vBind.z + 0.3 * size * sin(vBind.y * 2.7 / size + vBind.x)) * 6.2832 / size);
    pat = smoothstep(0.3, 0.7, s) * smoothstep(0.15, 0.75, dorsal);
  } else if (kind > 1.5 && kind < 2.5) {
    vec3 v = jVoronoi(vBind / size + 17.0);
    pat = (1.0 - smoothstep(0.24, 0.36, v.x)) * step(0.3, v.z) * smoothstep(0.1, 0.6, dorsal);
  } else if (kind > 2.5) {
    vec3 v = jVoronoi(vBind / size);
    pat = smoothstep(0.08, 0.16, v.y) * smoothstep(0.2, 0.7, dorsal);
  }
  col = mix(col, uPattern, pat);
  // Thin limbs (the arms most) are lighter underneath, as if lit by the ground: against the
  // shaded chest and belly they would otherwise read as dark sticks.
  float limb = smoothstep(0.3, 0.65, 1.0 - vSkin.y) * (1.0 - vWingSkin) * step(vBind.y, uHead.z);
  col = mix(col, uBelly * 1.6 + 0.08, limb * (1.0 - smoothstep(-0.1, 0.7, bn.y)) * 0.9);
  // The head (and crests) in the accent colour where the species has one.
  float head = smoothstep(uHead.x - 0.02 * size, uHead.x + 0.05 * size, vBind.z) * uHead.y;
  col = mix(col, uAccent, head);
  col = mix(col, uAccent, vSkin.w * 0.55);
  // Scales: big on the back, small on the belly; faded out where they'd shimmer.
  // Two fixed sizes blended (a size that changes over the skin would squash the cells
  // into stripes and pepper where back meets belly).
#ifndef J_FAR
  float wBig = smoothstep(0.3, 0.7, dorsal);
  vec4 sB = wBig > 0.01 ? jScales(uLook.z) : vec4(0.0);
  vec4 sS = wBig < 0.99 ? jScales(uLook.w) : vec4(0.0);
  vec4 sc4 = mix(sS, sB, wBig);
  float fw = mix(jScaleFw(uLook.w), jScaleFw(uLook.z), wBig);
  jScaleFade = (1.0 - smoothstep(0.15, 0.45, fw)) * (1.0 - 0.85 * vWingSkin);
  jScaleEdge = sc4.x;
  jScaleBig = wBig;
  jScaleH = sc4.y;
  col *= 1.0 + (sc4.z - 0.5) * 0.14 * jScaleFade;
  col *= mix(1.0, mix(0.66, 1.0, jScaleEdge), jScaleFade);
#else
  // Far away the scales can't be seen (and cost the most): left out.
  jScaleFade = 0.0;
  jScaleEdge = 1.0;
  jScaleBig = 0.0;
  jScaleH = 0.0;
#endif
  // Folds where the body bends in.
  col *= mix(0.6, 1.0, smoothstep(0.14, 0.46, vSkin.x));
  // Wing skin: lighter, thin; the mouth: pink inside.
  col = mix(col, mix(col, uAccent, 0.2) * 1.05, vWingSkin);
  col = mix(col, vec3(0.5, 0.22, 0.24), smoothstep(0.45, 0.9, vSkin.z));
  diffuseColor.rgb = col;
}
`;

const SKIN_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
if (jScaleFade > 0.01) {
  // The small belly scales bump only a little: at the toon light's sharp edge between sun and
  // shade their tiny slopes would flip pixels to and fro (a grainy ripple).
  vec2 dh = vec2(dFdx(jScaleH), dFdy(jScaleH)) * 2.2 * jScaleFade * mix(0.3, 1.0, jScaleBig);
  normal = jPerturb(-vViewPosition, normal, dh, faceDirection);
}
`;

const SKIN_GLOW = /* glsl */ `
{
  vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  float thin = 1.0 - vSkin.y;
  float through = max(dot(-normal, L), 0.0);
  float glow = thin * thin * (0.25 + 0.75 * through) * jSunLit;
  // A folded wing is a thick bundle, not a sheet the sun shines through.
  glow *= 1.0 - 0.85 * uFold * vWingSkin;
  vec3 warm = vec3(1.0, 0.5, 0.32) * mix(0.5, 1.6, vWingSkin);
  reflectedLight.directDiffuse += diffuseColor.rgb * warm * glow * uSunColor;
  float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
  reflectedLight.indirectDiffuse += rim * 0.5 * uRimColor * diffuseColor.rgb;
}
#include <aomap_fragment>
`;

export interface Skin {
  material: MeshPhysicalMaterial;
  /** The same skin for the far body, without the scales. */
  far: MeshPhysicalMaterial;
  set: (c: Coloring) => void;
  /**
   * The folded wing (pterodactyl): how folded (0..1), and each side's shoulder, elbow, wrist,
   * wing fingertip and hip in the creature's own space (left, then right). The membrane is drawn
   * in to the arm, the finger and the body's side.
   */
  fold: { value: number };
  arms: Vector3[];
}

/** The skin of one creature (its own colours; the code is shared by all). */
export function skinMaterial(d: CreatureDesc, c: Coloring): Skin {
  const head = d.joints.find((j) => j.name === 'head');
  const u = {
    uBack: { value: new Color() },
    uBelly: { value: new Color() },
    uPattern: { value: new Color() },
    uAccent: { value: new Color() },
    uLook: { value: new Vector4(0, 1, d.scaleBig, d.scaleSmall) },
    uHead: {
      value: new Vector3(
        (head?.at[2] ?? 0) - d.scaleBig * 0.5,
        d.headAccent ? 1 : 0,
        // Limbs end well below the head (the jaw is thin too, but stays as it is).
        (head?.at[1] ?? 1) * 0.8,
      ),
    },
    uFold: { value: 0 },
    uArms: { value: Array.from({ length: 10 }, () => new Vector3()) },
  };
  const set = (k: Coloring) => {
    u.uBack.value.set(k.back);
    u.uBelly.value.set(k.belly);
    u.uPattern.value.set(k.pattern);
    u.uAccent.value.set(k.accent);
    u.uLook.value.x = k.kind;
    u.uLook.value.y = k.size;
  };
  set(c);
  const make = (far: boolean) => {
    const material = new MeshPhysicalMaterial({
      roughness: 0.6,
      metalness: 0,
      specularIntensity: 0.35,
    });
    if (far) material.defines = { J_FAR: '' };
    material.customProgramCacheKey = () =>
      far ? 'jungle-creature-skin-far' : 'jungle-creature-skin';
    material.onBeforeCompile = (shader) => {
      patchLight(shader, { canopy: true, physical: true });
      Object.assign(shader.uniforms, u, creatureLight);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${SKIN_PARS_VERT}`)
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvBind = position;\nvBindN = normal;\nvSkin = aSkin;\nvWingSkin = aWingSkin;',
        )
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${WING_FOLD}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${SKIN_PARS_FRAG}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN_COLOR}`)
        .replace('#include <normal_fragment_maps>', SKIN_NORMAL)
        .replace('#include <aomap_fragment>', SKIN_GLOW);
    };
    return material;
  };
  const material = make(false);
  const far = make(true);
  return { material, far, set, fold: u.uFold, arms: u.uArms.value };
}

/**
 * A folded wing: the skin of the membrane is drawn in to its arm (the nearest point on the
 * line from shoulder to wrist), so on the ground it lies as a narrow fold along the arm, not a
 * cape hanging between the arm, the body and the leg.
 */
const WING_FOLD = /* glsl */ `
if (uFold > 0.0 && aWingSkin > 0.0) {
  int k = position.x > 0.0 ? 0 : 5;
  vec3 sh = uArms[k], el = uArms[k + 1], wr = uArms[k + 2], tip = uArms[k + 3], hip = uArms[k + 4];
  // A soft nearest point on the arm, the finger and the body's side (the edge the skin grows
  // from): a smooth blend, so neighbouring points never jump to different bones and tear.
  vec4 acc = jToward(transformed, sh, el, vec4(0.0));
  acc = jToward(transformed, el, wr, acc);
  acc = jToward(transformed, wr, tip, acc);
  acc = jToward(transformed, sh, hip, acc);
  vec3 near = acc.xyz / acc.w;
  transformed = mix(transformed, near, uFold * smoothstep(0.0, 0.4, aWingSkin) * 0.9);
}`;

// ---------- eyes ----------

const EYE_PARS_VERT = /* glsl */ `
attribute vec4 aEye;    // eye centre (in the head bone), radius
attribute vec4 aLocal;  // unit point in the eye's own frame (x right, y up, z out), part
attribute vec3 aFwd;    // where the eye looks at rest
uniform vec2 uLookAt;   // eyeball turn: yaw, pitch
uniform vec2 uLid;      // upper lid angle open / closed mix (blink), lid tilt
varying vec4 vLocal;
mat3 jEyeFrame(vec3 f) {
  // Right-handed (r × u = f): a mirrored frame would flip the winding and cull the eye.
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  vec3 u = normalize(cross(f, r));
  return mat3(r, u, f);
}
vec3 jRotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}
vec3 jRotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}
vec3 jEyePoint(vec3 l) {
  if (aLocal.w < 0.5) return jRotY(jRotX(l, -uLookAt.y), uLookAt.x);
  // The lid: a shell over the top that swings down over the eye to blink.
  float a = mix(-0.75 + uLid.y, 1.75, uLid.x);
  return jRotX(l, a);
}
`;

const EYE_FRAG_PARS = /* glsl */ `
uniform vec3 uIris;
uniform vec3 uLidColor;
varying vec4 vLocal;
`;

const EYE_COLOR = /* glsl */ `
{
  vec3 col;
  if (vLocal.w > 0.5) {
    col = uLidColor;
  } else {
    float d = vLocal.z;
    col = vec3(0.96, 0.93, 0.86);
    float iris = smoothstep(0.74, 0.77, d);
    col = mix(col, uIris * (0.75 + 0.5 * smoothstep(0.78, 0.93, d)), iris);
    col = mix(col, vec3(0.03), smoothstep(0.91, 0.925, d));
  }
  diffuseColor.rgb = col;
}
`;

const EYE_SHINE = /* glsl */ `
#include <aomap_fragment>
if (vLocal.w < 0.5) {
  // A bright highlight, as if from the sky: the eyes look alive.
  float h = dot(normal, normalize(vec3(-0.35, 0.55, 0.75)));
  reflectedLight.indirectDiffuse += vec3(1.6) * smoothstep(0.955, 0.97, h);
}
`;

export interface EyeLook {
  material: MeshLambertMaterial;
  uniforms: { uLookAt: { value: Vector2 }; uLid: { value: Vector2 } };
  set: (c: Coloring) => void;
}

export function eyeMaterial(c: Coloring): EyeLook {
  const u = {
    uLookAt: { value: new Vector2() },
    uLid: { value: new Vector2() },
    uIris: { value: new Color() },
    uLidColor: { value: new Color() },
  };
  const set = (k: Coloring) => {
    u.uIris.value.set(k.iris);
    u.uLidColor.value.set(k.back).multiplyScalar(0.9);
  };
  set(c);
  const material = new MeshLambertMaterial();
  material.customProgramCacheKey = () => 'jungle-creature-eye';
  material.onBeforeCompile = (shader) => {
    patchLight(shader, { canopy: true });
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${EYE_PARS_VERT}`)
      .replace(
        '#include <beginnormal_vertex>',
        'mat3 jF = jEyeFrame(normalize(aFwd));\nvec3 objectNormal = jF * jEyePoint(aLocal.xyz);',
      )
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed = aEye.xyz + jF * jEyePoint(aLocal.xyz) * aEye.w * (aLocal.w > 0.5 ? 1.07 : 1.0);\nvLocal = aLocal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${EYE_FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${EYE_COLOR}`)
      .replace('#include <aomap_fragment>', EYE_SHINE);
  };
  return { material, uniforms: u, set };
}

// ---------- teeth and claws ----------

let ivory: MeshLambertMaterial | null = null;

export function ivoryMaterial(): MeshLambertMaterial {
  if (ivory) return ivory;
  const m = new MeshLambertMaterial({ color: new Color('#efe4c8') });
  m.customProgramCacheKey = () => 'jungle-creature-ivory';
  m.onBeforeCompile = (shader) => {
    patchLight(shader, { canopy: true });
  };
  ivory = m;
  return m;
}
