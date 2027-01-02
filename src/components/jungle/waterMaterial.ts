import { ShaderMaterial, UniformsLib, UniformsUtils } from 'three';

import { MASK_GLSL, shared } from './groundMaterial';

export const WATER_VERT = /* glsl */ `
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

/**
 * The water: its colour by depth (clear turquoise at the edge, dark in the middle), a soft edge,
 * foam where it meets the shore, small ripples drifting with the current, the sky mirrored more
 * at a glancing look (Fresnel), and the sun's glint.
 */
export const WATER_FRAG = /* glsl */ `
varying vec3 vWorld;
${MASK_GLSL}
uniform sampler2D uRipples;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSun;
uniform vec3 uSunDir;
#include <fog_pars_fragment>
void main() {
  vec2 xz = vWorld.xz;
  vec4 w = mapAt(uWaterPlot, uWaterNear, xz);
  float depth = w.r * DEPTH_RANGE;
  vec2 flow = w.gb * 2.0 - 1.0;
  float t = uTime;
  // Two layers of ripples, both carried by the current, crossing each other.
  vec2 uv1 = xz / 6.0 - flow * t * 0.35 + vec2(t * 0.012, t * 0.007);
  vec2 uv2 = xz / 9.7 - flow * t * 0.22 - vec2(t * 0.009, -t * 0.011);
  vec4 r1 = texture2D(uRipples, uv1);
  vec4 r2 = texture2D(uRipples, uv2);
  vec2 slope = (r1.xy - 0.5) + (r2.xy - 0.5);
  vec3 n = normalize(vec3(slope.x * 0.35, 1.0, slope.y * 0.35));

  vec3 toEye = cameraPosition - vWorld;
  float dist = length(toEye);
  vec3 v = toEye / dist;
  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 water = mix(uShallow, uDeep, smoothstep(0.0, 2.2, depth));
  vec3 r = reflect(-v, n);
  vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(r.y * 1.6, 0.0, 1.0));
  vec3 col = mix(water, sky, fresnel * 0.85);
  float glint = pow(max(dot(r, normalize(uSunDir)), 0.0), 220.0);
  col += uSun * glint * 2.5;

  // Foam: a broken white line at the edge, a little more where the current runs.
  float edge = 1.0 - smoothstep(0.02, 0.2, depth);
  float bubbles = texture2D(uDetail, xz / 2.6 - flow * t * 0.4 + vec2(t * 0.03, 0.0)).a;
  float foam = smoothstep(0.5, 0.85, edge * (0.35 + bubbles * 0.9 + length(flow) * 0.15));
  foam *= 1.0 - smoothstep(60.0, 160.0, dist);
  col = mix(col, vec3(0.92, 0.96, 0.95) * (0.25 + 0.75 * uSun), foam * 0.7);

  float alpha = mix(0.45, 0.93, smoothstep(0.0, 1.4, depth));
  alpha = max(alpha, fresnel);
  alpha = max(alpha, foam);
  // At the very edge the water fades into the wet sand.
  alpha *= smoothstep(0.0, 0.06, depth);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function waterMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    uniforms: UniformsUtils.merge([UniformsLib.fog, {}]),
    transparent: true,
    depthWrite: false,
    fog: true,
  });
}

/** The shared uniforms are joined after merge (merge would copy them, cutting the link). */
export function linkWater(m: ShaderMaterial): void {
  Object.assign(m.uniforms, shared);
}
