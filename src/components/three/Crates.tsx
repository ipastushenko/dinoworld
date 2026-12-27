import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshStandardMaterial,
  PerspectiveCamera,
  ShaderMaterial,
  Sphere,
  SpriteMaterial,
  Vector3,
} from 'three';

import type { BoxSpot } from '@/game/world3d/chunk';

import {
  TOPS,
  crateGeometry,
  crateLook,
  seedOf,
  type CrateKind,
  type CratePlace,
} from './crateShapes';
import { glowTexture } from './sprites';

const CRATE_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const CHEST_MATERIAL = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.45,
  metalness: 0.35,
  emissive: '#ffb000',
  emissiveIntensity: 0.12,
  // The rounded lid is half a log: open, its inside faces the camera.
  side: DoubleSide,
});

// The shimmer: a soft breathing glow and little sparks that rise around a full crate and go out.
const tick = { time: { value: 0 }, px: { value: 400 } };
let lastTick = -1;

const SPARK_COUNT = 14;
const SPARKS = (() => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(SPARK_COUNT * 3), 3));
  const seeds = new Float32Array(SPARK_COUNT);
  for (let i = 0; i < SPARK_COUNT; i++) seeds[i] = (i * 0.618034) % 1;
  g.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  g.boundingSphere = new Sphere(new Vector3(0, 0.8, 0), 1.6);
  return g;
})();

const sparkMaterial = (color: [number, number, number]) =>
  new ShaderMaterial({
    uniforms: { uTime: tick.time, uPx: tick.px },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
uniform float uTime;
uniform float uPx;
attribute float aSeed;
varying float vA;
void main() {
  float s = aSeed;
  float life = fract(uTime * (0.18 + 0.12 * fract(s * 7.13)) + s);
  float turn = s * 40.0 + uTime * (0.5 + 0.6 * fract(s * 3.31));
  float r = 0.45 + 0.25 * fract(s * 5.71) - life * 0.15;
  vec3 p = vec3(cos(turn) * r, 0.15 + life * 1.3, sin(turn) * r);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // A spark keeps a few pixels far away, so the shimmer is seen from afar.
  gl_PointSize = max(2.5, 0.07 * uPx / -mv.z);
  float twinkle = 0.6 + 0.4 * sin(uTime * 9.0 + s * 50.0);
  vA = sin(life * 3.14159) * twinkle;
}`,
    fragmentShader: /* glsl */ `
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vec3(${color.join(', ')}) * 1.8, (1.0 - smoothstep(0.1, 0.5, d)) * vA);
}`,
  });

const SPARK_GREEN = sparkMaterial([0.7, 1.0, 0.75]);
const SPARK_GOLD = sparkMaterial([1.0, 0.85, 0.4]);
const GLOW_GREEN = new SpriteMaterial({
  map: glowTexture(),
  color: '#7dffa0',
  transparent: true,
  opacity: 0.5,
  blending: AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});
const GLOW_GOLD = GLOW_GREEN.clone();
GLOW_GOLD.color.set('#ffc94a');

function useShimmerClock() {
  useFrame(({ clock, camera, size }) => {
    const t = clock.elapsedTime;
    if (t === lastTick) return;
    lastTick = t;
    tick.time.value = t;
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 50;
    tick.px.value = size.height / (2 * Math.tan((fov * Math.PI) / 360));
    const breathe = 0.5 + 0.18 * Math.sin(t * 2.2);
    GLOW_GREEN.opacity = breathe;
    GLOW_GOLD.opacity = breathe + 0.1;
  });
}

function Shimmer({ gold, top }: { gold: boolean; top: number }) {
  useShimmerClock();
  return (
    <>
      <points geometry={SPARKS} material={gold ? SPARK_GOLD : SPARK_GREEN} />
      <sprite
        material={gold ? GLOW_GOLD : GLOW_GREEN}
        position={[0, top + 0.15, 0]}
        scale={gold ? [2.4, 2.4, 1] : [1.9, 1.9, 1]}
      />
    </>
  );
}

/** One crate of a given kind and build, full (shut and shimmering) or empty (open). */
export function CrateModel({
  kind,
  build,
  full,
  turn = 0,
}: {
  kind: CrateKind;
  build: number;
  full: boolean;
  turn?: number;
}) {
  return (
    <>
      <mesh
        geometry={crateGeometry(kind, build, full)}
        material={kind === 'chest' ? CHEST_MATERIAL : CRATE_MATERIAL}
        rotation={[0, turn, 0]}
        castShadow
      />
      {full && <Shimmer gold={kind === 'chest'} top={TOPS[kind]} />}
    </>
  );
}

export function CrateView({
  spot,
  full,
  ground,
  place,
}: {
  spot: BoxSpot;
  full: boolean;
  ground: number;
  place: CratePlace;
}) {
  const { kind, build } = crateLook(spot, place);
  return (
    <group position={[spot.x, ground, spot.z]}>
      <CrateModel
        kind={kind}
        build={build}
        full={full}
        turn={(seedOf(spot.id, 2161) - 0.5) * 0.6}
      />
    </group>
  );
}
