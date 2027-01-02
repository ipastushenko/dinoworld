import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';

import { Dust } from '@/components/jungle/creatures/dust';
import { Footprints, PRINT_KINDS } from '@/components/jungle/creatures/footprints';
import { light } from '@/components/jungle/jungleLight';
import { SHAFT_FRAG, SHAFT_VERT } from '@/components/jungle/life';
import { live } from '@/components/jungle/timeOfDay';

import { Breath, kickColour, Ripples } from './worldSteps';

/** Where each show stands (x along the row). */
const PRINTS_Z = -4;
const WET_FROM = 0;

/** The little effects, put together on one ground (see EffectsGallery). */
class Show {
  readonly root = new Group();
  readonly prints = new Footprints(
    () => 0,
    (x) => (x > WET_FROM ? 1 : 0),
  );
  readonly dust = new Dust();
  readonly ripples = new Ripples();
  readonly breath = new Breath();
  readonly beams: Mesh;
  private readonly beamU = {
    uSunDir: { value: new Vector3() },
    uTime: { value: 0 },
    uSunColor: { value: new Color('#fff0c8') },
    uShafts: { value: 0.9 },
  };
  private time = 0;
  private next = 0;

  constructor() {
    // Every print of the atlas, a short trail of each: dry on the left, wet mud on the right.
    PRINT_KINDS.forEach((kind, k) => {
      for (const wet of [false, true]) {
        for (let s = 0; s < 4; s++) {
          const x = (wet ? 2 : -14) + k * 2.2;
          const size = kind === 'boot' ? 0.34 : kind.startsWith('diplo') ? 1.1 : 0.7;
          this.prints.add(kind, x + (s % 2) * 0.5, PRINTS_Z - s * 1.4, Math.PI, size, 1, 0);
        }
      }
    });
    // Sunbeams over the back, as under the crowns.
    const plane = new PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
    const g = new InstancedBufferGeometry();
    g.index = plane.index;
    for (const [k, v] of Object.entries(plane.attributes)) g.setAttribute(k, v);
    const data = new Float32Array(6 * 4);
    for (let i = 0; i < 6; i++) data.set([-12 + i * 4, -9 + (i % 2) * 2, 12, 0], i * 4);
    g.setAttribute('aShaft', new InstancedBufferAttribute(data, 4));
    g.instanceCount = 6;
    this.beams = new Mesh(
      g,
      new ShaderMaterial({
        vertexShader: SHAFT_VERT,
        fragmentShader: SHAFT_FRAG,
        uniforms: this.beamU,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.beams.frustumCulled = false;
    this.root.add(
      this.prints.mesh,
      this.dust.mesh,
      this.ripples.mesh,
      this.breath.mesh,
      this.beams,
    );
  }

  frame(dt: number): void {
    this.time += dt;
    const t = this.time;
    this.beamU.uSunDir.value.copy(live.sunDir);
    this.beamU.uTime.value = t;
    // Every 1.2 s: a puff of each ground, drops and a ring on the water, a breath.
    if (t >= this.next) {
      this.next = t + 1.2;
      (['desert', 'snow', 'volcano', 'forest'] as const).forEach((b, i) => {
        const tint = kickColour(b);
        if (tint) this.dust.add(-10 + i * 3.2, 0, 6, 0.8, false, t, tint);
      });
      this.dust.add(3.5, 0, 6, 0.9, true, t);
      this.ripples.add(9, 0.02, 6, t);
      this.dust.add(9, 0.05, 6, 0.5, true, t, [0.82, 0.9, 0.98]);
      this.breath.add(5.5, 1.5, 7, -0.6, 0.8, t);
    }
    this.prints.update(t);
    this.dust.update(t);
    this.ripples.update(t);
    this.breath.update(t);
  }

  dispose(): void {
    this.prints.dispose();
    this.dust.dispose();
    this.ripples.dispose();
    this.breath.dispose();
    this.beams.geometry.dispose();
    (this.beams.material as ShaderMaterial).dispose();
  }
}

function Effects() {
  const show = useMemo(() => new Show(), []);
  useEffect(
    () => () => {
      show.dispose();
    },
    [show],
  );
  useFrame((_, dt) => {
    show.frame(Math.min(dt, 0.1));
  });
  return <primitive object={show.root} />;
}

/**
 * ?gallery=effects: the little effects of the big world on one ground, as the showcases draw
 * them: every footprint of the atlas (dry and in wet mud, the explorer's boots too), puffs of
 * sand, snow, ash, forest dust and mud, drops and a ring on the water, a breath in the cold, and
 * sunbeams slanting down at the back.
 */
export function EffectsGallery() {
  useEffect(morningLight, []);
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas
        camera={{ position: [0, 11, 17], fov: 50 }}
        gl={{ preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0, -2);
        }}
      >
        {/* A real sky behind: the beams add their light to it. */}
        <color attach="background" args={['#9fc3dc']} />
        <ambientLight intensity={1.1} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[10, 18, 12]} intensity={2.2} />
        {/* Dry earth on the left, wet mud on the right, a pool at the front right. */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10, -0.01, -2]}>
          <planeGeometry args={[20, 30]} />
          <meshLambertMaterial color="#b89a6a" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, -0.01, -2]}>
          <planeGeometry args={[20, 30]} />
          <meshLambertMaterial color="#5a4630" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[9, 0.01, 6]}>
          <circleGeometry args={[3, 32]} />
          <meshLambertMaterial color="#4a8ab0" />
        </mesh>
        <Effects />
      </Canvas>
    </div>
  );
}

/** The light of a sunny morning for all of them. */
function morningLight(): void {
  live.sunDir.set(0.55, 0.62, 0.35).normalize();
  live.sun.set('#fff3dc');
  live.sunIntensity = 2.6;
  live.hemiSky.set('#bcd8ff');
  light.uSunDir.value.copy(live.sunDir);
}
