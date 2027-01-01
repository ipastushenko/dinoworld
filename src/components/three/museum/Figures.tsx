/**
 * The figures of the finished skeletons in one hall: each species in its new body, standing
 * still beside its pedestal (museum/figures.ts says where), and a bronze lamp lit on the
 * pedestal. A figure that comes while the hall is open rises out of a shower of golden
 * sparks. Bodies of species already finished load at once with the museum; a new one loads
 * when its skeleton is done (the sparks fly meanwhile).
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from 'three';

import { Creature } from '@/components/jungle/creatures/creature';
import { idleCommand } from '@/components/jungle/creatures/motion';
import { extent } from '@/components/jungle/creatures/warp';
import { bodySize } from '@/game/museumLayout';
import type { Species } from '@/game/types';

import { figureAsset } from './figureAssets';
import type { FigureSpot } from './figures';

const flat = () => 0;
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
    pos.push(f.x + lx * c + lz * s, Math.random() * high, f.z - lx * s + lz * c);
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

export function Figures({
  spots,
  done,
}: {
  spots: ReadonlyMap<Species, FigureSpot>;
  done: readonly Species[];
}) {
  const root = useRef<Group>(null);
  const { camera, clock } = useThree();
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
        const points = new Points(sparkGeometry(f, bodySize(s).high * f.scale + 1), mat);
        points.frustumCulled = false;
        g.add(points);
        sparks = { points, mat };
      }
      const slot: Shown = { c: null, k: 1, born: -1, sparks };
      shown.current.set(s, slot);
      void figureAsset(s).then((a) => {
        if (!live) return;
        const size = bodySize(s);
        const c = new Creature(a, 0, { x: f.x, z: f.z, heading: f.angle + Math.PI / 2 }, flat);
        c.nearDistance = 1e9;
        c.update(0, STILL, flat, camera);
        slot.c = c;
        slot.k = (size.len * f.scale) / Math.max(0.5, extent(a.desc).length);
        c.group.scale.setScalar(fresh ? 0.001 : slot.k);
        slot.born = fresh ? clock.elapsedTime : -1;
        g.add(c.group);
      });
    }
    return () => {
      live = false;
    };
  }, [want, spots, camera, clock]);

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

  useFrame((_, dt) => {
    const now = clock.elapsedTime;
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
