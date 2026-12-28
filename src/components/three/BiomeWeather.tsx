import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  FogExp2,
  type Points,
  type PointsMaterial,
} from 'three';

import type { Vec2 } from '@/game/world3d/geometry';
import type { Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { DOT } from './dot';
import { frameState } from './frameState';

/** Thicker air in fog, rain and storms. */
function weatherFog(): number {
  const w = frameState.weather;
  const k =
    w.kind === 'fog'
      ? 2.6
      : w.kind === 'storm'
        ? 1.8
        : w.kind === 'rain'
          ? 1.5
          : w.kind === 'cloudy'
            ? 1.1
            : 1;
  return 1 + (k - 1) * w.strength;
}

/**
 * By day the air is clearer: the fog thins to this share, so it hides only the far edge of the
 * land (where the land ends, it still hides about 85%). At night it stays as it was.
 */
const DAY_CLEAR = 0.75;

/** How thick and what colour the air is in each biome (1 = the usual fog). */
const AIR: Partial<Record<Biome, { fog: number; tint: string; mix: number }>> = {
  swamp: { fog: 1.9, tint: '#a9bf9a', mix: 0.45 },
  snow: { fog: 1.5, tint: '#eef4fa', mix: 0.5 },
  volcano: { fog: 1.6, tint: '#9a8a80', mix: 0.45 },
  jungle: { fog: 1.25, tint: '#bcd8b0', mix: 0.25 },
  desert: { fog: 0.8, tint: '#f0dcb0', mix: 0.3 },
};
/** What falls from the sky: snowflakes in the snow, ash on the volcano. */
const FALL: Partial<Record<Biome, { color: string; speed: number; size: number }>> = {
  snow: { color: '#ffffff', speed: 1.6, size: 0.22 },
  volcano: { color: '#4a4440', speed: 0.7, size: 0.16 },
};

const RANGE = 30;
const TOP = 14;
const LOOK_EVERY = 0.4;

const air = (b: Biome) => AIR[b] ?? { fog: 1, tint: '#ffffff', mix: 0 };

/**
 * The air of the biome around the hero: fog grows thicker in swamps and on volcanoes, and
 * snow or ash falls near the hero. Changes slowly, so walking over a border feels soft.
 */
export function BiomeWeather({
  world,
  followRef,
  baseFog,
  flakes,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  baseFog: number;
  flakes: number;
}) {
  const ref = useRef<Points>(null);
  const matRef = useRef<PointsMaterial>(null);
  const fallKind = 'snow' as Biome;
  const look = useRef<{ wait: number; fog: number; mix: number; fall: number; kind: Biome }>({
    wait: 0,
    fog: 1,
    mix: 0,
    fall: 0,
    kind: fallKind,
  });
  const tint = useMemo(() => new Color(), []);
  const want = useMemo(() => new Color(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: flakes }, (_, i) => [
        Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1),
        Math.abs((Math.sin(i * 78.233) * 12345.678) % 1),
        (i * 0.618) % 1,
      ]),
    [flakes],
  );
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(flakes * 3), 3));
    return g;
  }, [flakes]);
  const target = useRef({ fog: 1, mix: 0, fall: 0 });

  useFrame(({ scene, clock }, dt) => {
    const hero = followRef.current;
    const s = look.current;
    s.wait -= dt;
    if (s.wait <= 0) {
      s.wait = LOOK_EVERY;
      const m = world.biomeMix(hero.x, hero.z);
      const a = air(m.biome);
      const b = air(m.other);
      target.current.fog = a.fog + (b.fog - a.fog) * m.t;
      target.current.mix = a.mix + (b.mix - a.mix) * m.t;
      want.set(a.tint).lerp(new Color(b.tint), m.t);
      const fall = FALL[m.biome];
      target.current.fall = fall ? 1 - m.t : 0;
      if (fall) s.kind = m.biome;
    }
    const k = Math.min(1, dt * 0.8);
    s.fog += (target.current.fog - s.fog) * k;
    s.mix += (target.current.mix - s.mix) * k;
    s.fall += (target.current.fall - s.fall) * k;
    tint.lerp(want, k);
    if (scene.fog instanceof FogExp2) {
      const clear = 1 - (1 - DAY_CLEAR) * frameState.daylight;
      scene.fog.density = baseFog * clear * s.fog * weatherFog();
      scene.fog.color.lerp(tint, s.mix);
    }

    const points = ref.current;
    const mat = matRef.current;
    if (!points || !mat) return;
    points.visible = s.fall > 0.03;
    if (!points.visible) return;
    const look2 = FALL[s.kind] ?? FALL.snow;
    if (look2) {
      mat.color.set(look2.color);
      mat.size = look2.size;
    }
    mat.opacity = Math.min(1, s.fall) * 0.9;
    const speed = look2?.speed ?? 1;
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const t = clock.elapsedTime;
    const wrap = (v: number, center: number) =>
      center + ((((v - center) % RANGE) + RANGE * 1.5) % RANGE) - RANGE / 2;
    const ground = world.height(hero.x, hero.z);
    seeds.forEach(([a = 0, b = 0, c = 0], i) => {
      const x = wrap(a * 1000 + Math.sin(t * 0.5 + i) * 0.8, hero.x);
      const z = wrap(b * 1000 + Math.cos(t * 0.4 + i * 1.7) * 0.8, hero.z);
      const y = ground + TOP - ((c * TOP + t * speed) % TOP);
      pos.setXYZ(i, x, y, z);
    });
    pos.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false} visible={false}>
      <pointsMaterial
        ref={matRef}
        size={0.2}
        map={DOT}
        alphaTest={0.01}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
