import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type IUniform,
} from 'three';

/**
 * The big world's small life, for the eyes only, each kind one instanced draw that moves in its
 * vertex shader: flocks of birds circling high, pterosaurs gliding far off. Their wings beat
 * from the shoulder, the outer half more (a real bird's stroke), and they glide now and then.
 */

const FLOCKS = 3;
export const PER_FLOCK = 9;
export const PTEROS = 3;

const BIRD_VERT = /* glsl */ `
attribute vec3 aBird; // flock (0..2, 3 = a pterosaur), place in the flock, seed
attribute vec4 aPart; // x across (-1..1), z along, how far out on the wing (0..1), part
uniform float uTime;
uniform vec4 uFlock[${FLOCKS}]; // centre x, height, centre z, radius
uniform vec4 uFlockMove[${FLOCKS}]; // speed (turns/s, signed), -, -, -
uniform vec3 uEye;
uniform float uShow;
varying float vShade;
#include <fog_pars_vertex>
void main() {
  float f = aBird.x;
  float b = aBird.y;
  float s = aBird.z;
  vec3 centre;
  float a;
  float size;
  float beat;
  float glide;
  if (f < 2.5) {
    vec4 fl = f < 0.5 ? uFlock[0] : f < 1.5 ? uFlock[1] : uFlock[2];
    float speed = f < 0.5 ? uFlockMove[0].x : f < 1.5 ? uFlockMove[1].x : uFlockMove[2].x;
    a = uTime * speed + b * 0.16 + sin(uTime * 0.5 + b) * 0.05;
    float r = fl.w + sin(b * 2.3 + uTime * 0.7) * 3.0;
    centre = vec3(fl.x + cos(a) * r, fl.y + sin(b * 1.7 + uTime * 1.1) * 1.5, fl.z + sin(a) * r);
    a = -a + (speed > 0.0 ? 0.0 : 3.14159);
    size = 0.55 + s * 0.2;
    beat = uTime * (9.0 + s * 3.0) + b * 1.9;
    // Now and then the flock glides a moment on still wings.
    glide = smoothstep(0.6, 0.9, sin(uTime * 0.4 + f * 2.0));
  } else {
    a = uTime * (0.05 + b * 0.012) + b * 2.1;
    float r = 150.0 + b * 45.0;
    centre = uEye + vec3(cos(a) * r, 0.0, sin(a) * r);
    centre.y = 70.0 + b * 12.0 + sin(uTime * 0.3 + b) * 4.0 + uEye.y * 0.3;
    a = -a;
    size = 4.5;
    beat = uTime * 2.6 + b;
    glide = 1.0 - smoothstep(0.55, 0.75, sin(uTime * 0.35 + b * 1.3));
  }
  // The wing: the inner half lifts a little, the outer half more and later.
  vec3 p = vec3(aPart.x, 0.0, aPart.y);
  float out_ = aPart.z;
  float flap = sin(beat) * (1.0 - glide) + glide * 0.12;
  float lift = flap * (0.45 * min(out_, 0.5) + 1.0 * max(out_ - 0.5, 0.0))
             + sin(beat - 0.6) * (1.0 - glide) * 0.25 * max(out_ - 0.5, 0.0);
  p.y += lift * 1.2;
  p.x *= 1.0 - abs(flap) * 0.12 * out_;
  float c = cos(a);
  float sn = sin(a);
  // Bank into the turn.
  p.y += p.x * 0.18;
  p = vec3(p.x * c + p.z * sn, p.y, -p.x * sn + p.z * c) * size * uShow;
  vShade = aPart.w;
  vec4 mvPosition = viewMatrix * vec4(centre + p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const BIRD_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uBelly;
uniform float uLight;
varying float vShade;
#include <fog_pars_fragment>
void main() {
  vec3 col = mix(uColor, uBelly, vShade);
  gl_FragColor = vec4(col * uLight, 1.0);
  #include <fog_fragment>
}`;

/**
 * A bird from below and the side: a body (head forward, a fanned tail) and two wings of two
 * halves each (inner and outer), the tips swept back. Shade 0 on the back, 1 on the belly.
 */
function birdGeometry(): BufferGeometry {
  const pos: number[] = [];
  const part: number[] = [];
  const tri = (pts: [number, number, number, number][]) => {
    for (const [x, z, out, shade] of pts) {
      pos.push(0, 0, 0);
      part.push(x, z, out, shade);
    }
  };
  for (const side of [-1, 1]) {
    // Inner wing: from the body to the wrist.
    tri([
      [side * 0.08, 0.18, 0, 0],
      [side * 0.5, 0.08, 0.5, 0],
      [side * 0.08, -0.12, 0, 0],
    ]);
    tri([
      [side * 0.5, 0.08, 0.5, 0],
      [side * 0.5, -0.16, 0.5, 0],
      [side * 0.08, -0.12, 0, 0],
    ]);
    // Outer wing: the hand, swept back to a point.
    tri([
      [side * 0.5, 0.08, 0.5, 0],
      [side * 1.0, -0.18, 1, 0],
      [side * 0.5, -0.16, 0.5, 0],
    ]);
  }
  // The body: head, a thicker middle and a fanned tail, lighter underneath.
  tri([
    [0, 0.42, 0, 1],
    [0.09, 0.05, 0, 1],
    [-0.09, 0.05, 0, 1],
  ]);
  tri([
    [0.09, 0.05, 0, 1],
    [0.05, -0.3, 0, 1],
    [-0.09, 0.05, 0, 1],
  ]);
  tri([
    [-0.09, 0.05, 0, 1],
    [0.05, -0.3, 0, 1],
    [-0.05, -0.3, 0, 1],
  ]);
  tri([
    [0.05, -0.28, 0, 0.6],
    [0.16, -0.5, 0, 0.6],
    [-0.16, -0.5, 0, 0.6],
  ]);
  tri([
    [0.05, -0.28, 0, 0.6],
    [-0.16, -0.5, 0, 0.6],
    [-0.05, -0.28, 0, 0.6],
  ]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new Float32BufferAttribute(part, 4));
  return g;
}

/**
 * A pterosaur: long narrow wings of skin from the finger to the ankle, a long head with a
 * crest and a short body; seen from far off it reads as a big slow bird with a crest.
 */
function pteroGeometry(): BufferGeometry {
  const pos: number[] = [];
  const part: number[] = [];
  const tri = (pts: [number, number, number, number][]) => {
    for (const [x, z, out, shade] of pts) {
      pos.push(0, 0, 0);
      part.push(x, z, out, shade);
    }
  };
  for (const side of [-1, 1]) {
    tri([
      [side * 0.06, 0.12, 0, 0],
      [side * 0.5, 0.1, 0.5, 0],
      [side * 0.08, -0.22, 0, 0],
    ]);
    tri([
      [side * 0.5, 0.1, 0.5, 0],
      [side * 0.45, -0.1, 0.5, 0],
      [side * 0.08, -0.22, 0, 0],
    ]);
    tri([
      [side * 0.5, 0.1, 0.5, 0],
      [side * 1.0, 0.02, 1, 0],
      [side * 0.45, -0.1, 0.5, 0],
    ]);
  }
  // Body, a long beak forward and a crest back over the head.
  tri([
    [0.06, 0.15, 0, 1],
    [0.0, -0.3, 0, 1],
    [-0.06, 0.15, 0, 1],
  ]);
  tri([
    [0.03, 0.15, 0, 1],
    [0.0, 0.62, 0, 1],
    [-0.03, 0.15, 0, 1],
  ]);
  tri([
    [0.0, 0.2, 0, 0],
    [0.02, 0.08, 0, 0],
    [0.0, -0.02, 0, 0],
  ]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new Float32BufferAttribute(part, 4));
  return g;
}

function instanced(base: BufferGeometry, data: Float32Array): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  for (const [k, v] of Object.entries(base.attributes)) g.setAttribute(k, v);
  g.setAttribute('aBird', new InstancedBufferAttribute(data, 3));
  g.instanceCount = data.length / 3;
  return g;
}

function birdMaterial(color: string, belly: string, shared: Record<string, IUniform>) {
  const uniforms: Record<string, IUniform> = UniformsUtils.clone(UniformsLib.fog);
  Object.assign(uniforms, shared, {
    uColor: { value: new Color(color) },
    uBelly: { value: new Color(belly) },
  });
  return new ShaderMaterial({
    vertexShader: BIRD_VERT,
    fragmentShader: BIRD_FRAG,
    uniforms,
    side: DoubleSide,
    fog: true,
  });
}

/** The flocks (three of nine birds) and the far pterosaurs, sharing their uniforms. */
export function makeBirds(shared: Record<string, IUniform>): { birds: Mesh; pteros: Mesh } {
  const flock = new Float32Array(FLOCKS * PER_FLOCK * 3);
  let k = 0;
  for (let f = 0; f < FLOCKS; f++)
    for (let b = 0; b < PER_FLOCK; b++) {
      flock.set([f, b, ((b * 7 + f * 3) % 10) / 10], k);
      k += 3;
    }
  const far = new Float32Array(PTEROS * 3);
  for (let p = 0; p < PTEROS; p++) far.set([3, p, p / PTEROS], p * 3);
  const birds = new Mesh(
    instanced(birdGeometry(), flock),
    birdMaterial('#2e2b33', '#8a8276', shared),
  );
  const pteros = new Mesh(
    instanced(pteroGeometry(), far),
    birdMaterial('#5a4636', '#a8876a', shared),
  );
  for (const m of [birds, pteros]) {
    m.frustumCulled = false;
    m.name = m === birds ? 'critters-birds' : 'critters-pteros';
  }
  return { birds, pteros };
}

export const FLOCK_COUNT = FLOCKS;
