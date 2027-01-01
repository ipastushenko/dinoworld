/**
 * The figures of the finished skeletons in one hall: each species in its new body, standing
 * still beside its pedestal (museum/figures.ts says where), and a bronze lamp lit on the
 * pedestal. A figure that comes while the hall is open rises out of a shower of golden
 * sparks. Bodies of species already finished load at once with the museum; a new one loads
 * when its skeleton is done (the sparks fly meanwhile).
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Camera, DirectionalLight, Group, Object3D, Scene, WebGLRenderer } from 'three';
import {
  AdditiveBlending,
  BufferGeometry,
  DepthTexture,
  Float32BufferAttribute,
  HalfFloatType,
  Points,
  ShaderMaterial,
  UnsignedIntType,
  WebGLRenderTarget,
} from 'three';

import { Creature } from '@/components/jungle/creatures/creature';
import { idleCommand } from '@/components/jungle/creatures/motion';
import { extent } from '@/components/jungle/creatures/warp';
import { bodySize } from '@/game/museumLayout';
import type { Species } from '@/game/types';

import { figureAsset } from './figureAssets';
import { PODIUM_TOP, type FigureSpot } from './figures';

/** The figures stand on their podiums. */
const flat = () => PODIUM_TOP;
/** A stand-in for the doorways' pictures, to build the figures' shaders for them too. */
const picture = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
/** And for the view drawn by the effects (many samples, a depth picture). */
const view = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
view.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
/** The layer the new figures and the lights are drawn in, unseen, once. */
const WARM = 7;
const STILL = idleCommand();
/** How long a new figure takes to rise (s). */
const RISE = 1.6;
const SPARKS = 160;
const SPARK_LIFE = 3.2;

function sparkMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uAge: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
uniform float uAge;
attribute vec3 aSeed;
varying float vA;
void main() {
  float t = fract(aSeed.z + uAge * 0.45);
  vec3 p = position + vec3(sin(aSeed.x * 6.28 + uAge * 2.0) * 0.25, t * 2.6, cos(aSeed.y * 6.28 + uAge * 2.0) * 0.25);
  vA = (1.0 - t) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(${(SPARK_LIFE - 0.8).toFixed(1)}, ${SPARK_LIFE.toFixed(1)}, uAge));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = 90.0 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
varying float vA;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.0, length(d)) * vA;
  gl_FragColor = vec4(vec3(1.0, 0.8, 0.35) * a, 1.0);
}`,
  });
}

/** Sparks over a figure's box (made once per new figure). */
function sparkGeometry(f: FigureSpot, high: number): BufferGeometry {
  const pos: number[] = [];
  const seed: number[] = [];
  const c = Math.cos(f.angle);
  const s = Math.sin(f.angle);
  for (let i = 0; i < SPARKS; i++) {
    const lx = (Math.random() - 0.5) * 2 * f.hx;
    const lz = (Math.random() - 0.5) * 2 * f.hz;
    pos.push(f.x + lx * c + lz * s, PODIUM_TOP + Math.random() * high, f.z - lx * s + lz * c);
    seed.push(Math.random(), Math.random(), Math.random());
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new Float32BufferAttribute(seed, 3));
  return g;
}

interface Shown {
  c: Creature | null;
  k: number;
  /** When it began to rise (s of the clock), or -1 if it just stands. */
  born: number;
  sparks: { points: Points; mat: ShaderMaterial } | null;
}

/** Close enough for the full body (m); farther, and in the other halls, the light one. */
const NEAR = 30;

/**
 * New figures drawn once, unseen (in a layer of their own with the lights), near body and far,
 * into each kind of target the museum draws into, with the sun's shadows and without.
 */
function drawUnseen(list: Creature[], gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const lights: Object3D[] = [];
  scene.traverse((o) => {
    if ('isLight' in o) lights.push(o);
  });
  const sun = scene.getObjectByProperty('isDirectionalLight', true) as DirectionalLight | undefined;
  const was = sun?.castShadow ?? false;
  const mask = camera.layers.mask;
  const before = gl.getRenderTarget();
  const mark = (on: boolean) => {
    for (const l of lights) {
      if (on) l.layers.enable(WARM);
      else l.layers.disable(WARM);
    }
    for (const c of list)
      c.group.traverse((o) => {
        if (on) o.layers.enable(WARM);
        else o.layers.disable(WARM);
        o.frustumCulled = !on;
      });
  };
  mark(true);
  // Their halls may be hidden (the hero is elsewhere): shown for this drawing only.
  const hidden = new Set<Object3D>();
  for (const c of list)
    for (let o = c.group.parent; o; o = o.parent)
      if (!o.visible) {
        hidden.add(o);
        o.visible = true;
      }
  camera.layers.set(WARM);
  for (const near of [1e9, 1e-3]) {
    for (const c of list) {
      c.nearDistance = near;
      c.update(0, STILL, flat, camera);
    }
    for (const target of [picture, view, before])
      for (const on of [true, false]) {
        gl.setRenderTarget(target);
        if (sun) sun.castShadow = on;
        gl.render(scene, camera);
      }
  }
  gl.setRenderTarget(before);
  if (sun) sun.castShadow = was;
  camera.layers.mask = mask;
  for (const o of hidden) o.visible = false;
  mark(false);
}

export function Figures({
  spots,
  done,
  here,
}: {
  spots: ReadonlyMap<Species, FigureSpot>;
  done: readonly Species[];
  /** Whether the hero is in this hall (seen through a doorway, every figure is far). */
  here: () => boolean;
}) {
  const root = useRef<Group>(null);
  const { camera, clock, gl, scene } = useThree();
  const turn = useRef(0);
  const hereRef = useRef(here);
  useEffect(() => {
    hereRef.current = here;
  });
  const shown = useRef(new Map<Species, Shown>());
  const first = useRef(true);
  const want = useMemo(() => done.filter((s) => spots.has(s)), [done, spots]);

  useEffect(() => {
    const g = root.current;
    if (!g) return;
    let live = true;
    const fresh = !first.current;
    first.current = false;
    for (const s of want) {
      if (shown.current.has(s)) continue;
      const f = spots.get(s);
      if (!f) continue;
      // Sparks at once for a new one; the body follows when it has loaded.
      let sparks: Shown['sparks'] = null;
      if (fresh) {
        const mat = sparkMaterial();
        const b = bodySize(s);
        const points = new Points(sparkGeometry(f, (b.high * f.len) / b.len + 1), mat);
        points.frustumCulled = false;
        g.add(points);
        sparks = { points, mat };
      }
      const slot: Shown = { c: null, k: 1, born: -1, sparks };
      shown.current.set(s, slot);
      void figureAsset(s).then((a) => {
        if (!live) return;
        const c = new Creature(a, 0, { x: f.x, z: f.z, heading: f.angle + Math.PI / 2 }, flat);
        // A crowd: a much lighter far body, and the near one only close up in this hall.
        c.useCoarseFar();
        // Near body first, for the shaders; then as it should be (see the frame below).
        c.nearDistance = 1e9;
        c.update(0, STILL, flat, camera);
        slot.k = f.len / Math.max(0.5, extent(a.desc).length);
        // A flier stands with its wings folded (a figure's clock never runs to fold them).
        c.foldWings();
        c.group.scale.setScalar(fresh ? 0.001 : slot.k);
        // Its shaders before it is shown (with the scene's lights), not on its first frame:
        // with the sun's shadows and without (the hero's hall has them, the others not).
        // And for the pictures seen through the doorways (drawn into a target: no tone mapping).
        const compileBoth = () => {
          const sun = scene.getObjectByProperty('isDirectionalLight', true) as
            DirectionalLight | undefined;
          const was = sun?.castShadow ?? false;
          const before = gl.getRenderTarget();
          const jobs: Promise<unknown>[] = [];
          for (const target of [before, picture])
            for (const on of [true, false]) {
              gl.setRenderTarget(target);
              if (sun) sun.castShadow = on;
              jobs.push(gl.compileAsync(c.group, camera, scene));
            }
          if (sun) sun.castShadow = was;
          gl.setRenderTarget(before);
          return Promise.all(jobs);
        };
        void compileBoth()
          .then(() => {
            if (!live) return;
            c.nearDistance = 1e-3;
            c.update(0, STILL, flat, camera);
            return compileBoth();
          })
          .then(() => {
            if (!live) return;
            c.nearDistance = hereRef.current() ? NEAR : 1e-3;
            c.update(0, STILL, flat, camera);
            slot.c = c;
            slot.born = fresh ? clock.elapsedTime : -1;
            g.add(c.group);
            unseen.current.push(c);
          });
      });
    }
    return () => {
      live = false;
    };
  }, [want, spots, camera, clock, gl, scene]);

  useEffect(
    () => () => {
      for (const v of shown.current.values()) {
        if (v.c) {
          v.c.group.removeFromParent();
          v.c.dispose();
        }
        if (v.sparks) {
          v.sparks.points.geometry.dispose();
          v.sparks.mat.dispose();
        }
      }
      shown.current.clear();
    },
    [],
  );

  // New figures drawn once, unseen, before the scene's own drawing of the frame: the graphics
  // driver finishes a shader only at its first real draw (a hitch on coming near otherwise).
  const unseen = useRef<Creature[]>([]);
  useFrame(({ gl: r, scene: sc, camera: cam }) => {
    if (!unseen.current.length) return;
    const list = unseen.current.splice(0);
    drawUnseen(list, r, sc, cam);
    for (const c of list) {
      c.nearDistance = hereRef.current() ? NEAR : 1e-3;
      c.update(0, STILL, flat, cam);
    }
  }, -1);

  useFrame((_, dt) => {
    const now = clock.elapsedTime;
    // One figure a frame looks again whether it is near (a still body needs nothing more).
    const list = shown.current.size;
    if (list) {
      const k = turn.current++ % list;
      let i = 0;
      for (const v of shown.current.values())
        if (i++ === k && v.c) {
          v.c.nearDistance = hereRef.current() ? NEAR : 1e-3;
          v.c.update(0, STILL, flat, camera);
        }
    }
    for (const v of shown.current.values()) {
      if (v.sparks) {
        const u = v.sparks.mat.uniforms.uAge as { value: number } | undefined;
        if (u) {
          u.value += Math.min(dt, 0.1);
          if (u.value > SPARK_LIFE) {
            v.sparks.points.removeFromParent();
            v.sparks.points.geometry.dispose();
            v.sparks.mat.dispose();
            v.sparks = null;
          }
        }
      }
      if (v.c && v.born >= 0) {
        const t = Math.min(1, (now - v.born) / RISE);
        const e = 1 - (1 - t) * (1 - t);
        v.c.group.scale.setScalar(Math.max(0.001, v.k * e));
        if (t >= 1) v.born = -1;
      }
    }
  });

  return <group ref={root} />;
}
