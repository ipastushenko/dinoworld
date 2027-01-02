import {
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  PlaneGeometry,
  ShaderMaterial,
  type Group,
} from 'three';

import { Dust } from '@/components/jungle/creatures/dust';
import { Footprints } from '@/components/jungle/creatures/footprints';
import type { StepEvent } from '@/components/jungle/creatures/motion';
import { live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

/**
 * What feet leave in the big world, as in the showcases: pressed prints that follow the ground
 * (the dinosaurs' own shapes from the atlas, the explorer's boots with their tread), deeper and
 * wet by the water and in the swamp; puffs of dust, snow, sand or ash under heavy feet and a
 * running explorer; rings and drops when wading. Each kind is one draw; every puff and ring moves
 * in its shader from its start time, and a new one writes only its own slot.
 */

/** What flies up from under the feet, by place (jungle and swamp: wet ground, nothing flies). */
export function kickColour(biome: Biome): readonly [number, number, number] | null {
  switch (biome) {
    case 'desert':
      return [0.86, 0.74, 0.52];
    case 'rocky':
    case 'meadow':
      return [0.72, 0.66, 0.54];
    case 'snow':
      return [0.95, 0.97, 1];
    case 'volcano':
      return [0.42, 0.4, 0.4];
    case 'pine':
    case 'forest':
    case 'lake':
      return [0.55, 0.48, 0.36];
    default:
      return null;
  }
}

const WATER_DROPS = [0.82, 0.9, 0.98] as const;

// ---------- rings on the water ----------

const RINGS = 10;
const RING_LIFE = 1.6;

const RING_VERT = /* glsl */ `
attribute vec4 aRing; // x, y, z, start time
uniform float uTime;
varying vec2 vUv;
varying float vAge;
void main() {
  vAge = (uTime - aRing.w) / ${RING_LIFE.toFixed(2)};
  vUv = uv;
  if (vAge < 0.0 || vAge > 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float size = 0.6 + vAge * 2.4;
  vec3 p = aRing.xyz + vec3(position.x * size, 0.0, position.z * size);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const RING_FRAG = /* glsl */ `
varying vec2 vUv;
varying float vAge;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float ring = 1.0 - smoothstep(0.0, 0.12, abs(d - 0.85));
  float a = ring * (1.0 - vAge) * 0.5;
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.92, 0.97, 1.0, a);
}`;

export class Ripples {
  readonly mesh: InstancedMesh;
  private readonly rings: InstancedBufferAttribute;
  private readonly material: ShaderMaterial;
  private next = 0;

  constructor() {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.rings = new InstancedBufferAttribute(new Float32Array(RINGS * 4).fill(-1e4), 4);
    g.setAttribute('aRing', this.rings);
    this.material = new ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new InstancedMesh(g, this.material, RINGS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  add(x: number, y: number, z: number, time: number): void {
    const i = this.next;
    this.next = (i + 1) % RINGS;
    this.rings.setXYZW(i, x, y, z, time);
    this.rings.addUpdateRange(i * 4, 4);
    this.rings.needsUpdate = true;
  }

  update(time: number): void {
    (this.material.uniforms.uTime as { value: number }).value = time;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ---------- breath in the cold ----------

const BREATHS = 3;
const PUFFS = 7;
const BREATH_LIFE = 1.6;

const BREATH_VERT = /* glsl */ `
attribute vec2 aCorner;
attribute float aBit;
attribute vec4 aPuff; // x, y, z (in front of the face), start time
attribute vec2 aDir; // where the face looks
uniform float uTime;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float k = (uTime - aPuff.w) / ${BREATH_LIFE.toFixed(2)};
  vUv = aCorner;
  if (k < 0.0 || k > 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float a = aBit * 2.4;
  float spread = 0.05 + k * 0.22;
  vec3 p = aPuff.xyz + vec3(aDir.x, 0.0, aDir.y) * k * 0.5
         + vec3(cos(a) * spread, k * 0.18 + sin(a * 1.3) * spread * 0.6, sin(a) * spread);
  vec4 view = viewMatrix * vec4(p, 1.0);
  view.xy += aCorner * (0.08 + k * 0.15);
  gl_Position = projectionMatrix * view;
  vAlpha = 0.5 * sin(min(1.0, k * 1.4) * 3.14159) * (1.0 - k * 0.5);
}`;

const BREATH_FRAG = /* glsl */ `
uniform vec3 uLight;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float d = dot(vUv, vUv);
  if (d > 1.0) discard;
  gl_FragColor = vec4(uLight, (1.0 - smoothstep(0.1, 1.0, d)) * vAlpha);
}`;

/** A little cloud of breath in front of the face: a few soft blobs, all moved in the shader. */
export class Breath {
  readonly mesh: InstancedMesh;
  private readonly puff: InstancedBufferAttribute;
  private readonly dir: InstancedBufferAttribute;
  private readonly material: ShaderMaterial;
  private next = 0;

  constructor() {
    const g = new InstancedBufferGeometry();
    const corner: number[] = [];
    const bit: number[] = [];
    const index: number[] = [];
    for (let b = 0; b < PUFFS; b++) {
      corner.push(-1, -1, 1, -1, 1, 1, -1, 1);
      bit.push(b, b, b, b);
      const o = b * 4;
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(PUFFS * 12), 3));
    g.setAttribute('aCorner', new Float32BufferAttribute(corner, 2));
    g.setAttribute('aBit', new Float32BufferAttribute(bit, 1));
    g.setIndex(index);
    this.puff = new InstancedBufferAttribute(new Float32Array(BREATHS * 4).fill(-1e4), 4);
    this.dir = new InstancedBufferAttribute(new Float32Array(BREATHS * 2), 2);
    g.setAttribute('aPuff', this.puff);
    g.setAttribute('aDir', this.dir);
    g.instanceCount = BREATHS;
    this.material = new ShaderMaterial({
      vertexShader: BREATH_VERT,
      fragmentShader: BREATH_FRAG,
      uniforms: { uTime: { value: 0 }, uLight: { value: new Color(1, 1, 1) } },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new InstancedMesh(g, this.material, BREATHS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  add(x: number, y: number, z: number, dx: number, dz: number, time: number): void {
    const i = this.next;
    this.next = (i + 1) % BREATHS;
    this.puff.setXYZW(i, x, y, z, time);
    this.puff.addUpdateRange(i * 4, 4);
    this.puff.needsUpdate = true;
    this.dir.setXY(i, dx, dz);
    this.dir.addUpdateRange(i * 2, 2);
    this.dir.needsUpdate = true;
  }

  update(time: number): void {
    const u = this.material.uniforms;
    (u.uTime as { value: number }).value = time;
    // White in the day, greyish blue at night.
    const k = Math.min(1, 0.35 + live.sunIntensity / 2.6);
    (u.uLight as { value: Color }).value.setRGB(k, k, Math.min(1, k + 0.05));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ---------- all of it ----------

/** The explorer's boot print (m) and the stride between two prints. */
const BOOT = 0.34;
const STRIDE = 0.72;
/** A breath every few seconds in the cold. */
const BREATH_EVERY = 2.6;
/** Dinosaurs leave prints this close to the camera (beyond, nobody would see them made). */
export const STEPS_NEAR = 70;

export class WorldSteps {
  readonly prints: Footprints;
  readonly dust = new Dust();
  readonly ripples = new Ripples();
  readonly breath = new Breath();
  private time = 0;
  private breathIn = 1;
  private readonly hero = { x: 0, z: 0, left: false, set: false, splash: 0 };

  constructor(private readonly world: World) {
    const ground = (x: number, z: number) => world.height(x, z);
    // Wet mud by the water line and in the swamp and the jungle: deeper, shiny prints.
    const wetAt = (x: number, z: number) => {
      const h = world.height(x, z);
      if (h < WATER_LEVEL + 0.35) return 1;
      const b = world.biome(x, z, h);
      return b === 'swamp' ? 0.8 : b === 'jungle' ? 0.6 : 0;
    };
    this.prints = new Footprints(ground, wetAt);
  }

  addTo(root: Group): void {
    root.add(this.prints.mesh, this.dust.mesh, this.ripples.mesh, this.breath.mesh);
  }

  /** A dinosaur's foot came down (from its body's own gait). */
  dinoStep(e: StepEvent, heavy: boolean): void {
    const h = this.world.height(e.x, e.z);
    if (h < WATER_LEVEL - 0.05) {
      if (e.force > 0.4) this.splash(e.x, e.z, e.leg.printSize);
      return;
    }
    this.prints.add(e.leg.print, e.x, e.z, e.yaw, e.leg.printSize, e.side, this.time);
    frameState.prints++;
    if (heavy && e.force > 0.4) {
      const tint = kickColour(this.world.biome(e.x, e.z, h));
      const size = e.leg.printSize * 1.5 * (0.5 + 0.5 * e.force);
      // On wet ground the heavy feet throw up mud.
      if (tint) this.dust.add(e.x, h, e.z, size, false, this.time, tint);
      else this.dust.add(e.x, h, e.z, size * 0.7, true, this.time);
    }
  }

  /**
   * The explorer on foot: a boot print every stride, left and right by turns; a puff on dry
   * ground when running; rings and drops in the water. A jump (a teleport) starts anew.
   */
  heroAt(x: number, z: number, onFoot: boolean, speed: number): void {
    const s = this.hero;
    if (!onFoot || !s.set) {
      s.x = x;
      s.z = z;
      s.set = onFoot;
      return;
    }
    const moved = Math.hypot(x - s.x, z - s.z);
    if (moved > STRIDE * 6) {
      s.x = x;
      s.z = z;
      return;
    }
    if (moved < STRIDE) return;
    const yaw = Math.atan2(x - s.x, z - s.z);
    s.x = x;
    s.z = z;
    s.left = !s.left;
    const h = this.world.height(x, z);
    if (h < WATER_LEVEL - 0.05) {
      if (++s.splash % 2 === 0) this.splash(x, z, 0.4);
      return;
    }
    const side = s.left ? 1 : -1;
    const off = side * 0.12;
    const px = x + Math.cos(yaw) * off;
    const pz = z - Math.sin(yaw) * off;
    this.prints.add('boot', px, pz, yaw, BOOT, side, this.time);
    frameState.prints++;
    const tint = kickColour(this.world.biome(x, z, h));
    if (tint && speed > 4.5) this.dust.add(px, h, pz, 0.35, false, this.time, tint);
  }

  /** In the cold a breath puffs out in front of the face every few seconds. */
  breathe(x: number, z: number, angle: number, cold: boolean, dt: number): void {
    this.breathIn -= dt;
    if (this.breathIn > 0 || !cold) return;
    this.breathIn = BREATH_EVERY * (0.85 + Math.random() * 0.3);
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    const y = this.world.height(x, z) + 1.5;
    this.breath.add(x + dx * 0.32, y, z + dz * 0.32, dx, dz, this.time);
  }

  private splash(x: number, z: number, size: number): void {
    this.ripples.add(x, WATER_LEVEL + 0.03, z, this.time);
    this.dust.add(x, WATER_LEVEL + 0.05, z, size, true, this.time, WATER_DROPS);
  }

  update(dt: number): void {
    this.time += dt;
    this.prints.update(this.time);
    this.dust.update(this.time);
    this.ripples.update(this.time);
    this.breath.update(this.time);
  }

  dispose(): void {
    this.prints.dispose();
    this.dust.dispose();
    this.ripples.dispose();
    this.breath.dispose();
  }
}

/** The steps of the world now on screen (the herd and the mount send their feet here). */
export const worldSteps: { current: WorldSteps | null } = { current: null };
