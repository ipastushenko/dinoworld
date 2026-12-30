import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Object3D } from 'three';

import { Atmosphere } from '@/components/jungle/Atmosphere';
import { Dinosaurs } from '@/components/jungle/creatures/Dinosaurs';
import { herdRef, herdState, setHerdPlace } from '@/components/jungle/creatures/herd';
import { Grade } from '@/components/jungle/Grade';
import { masksState } from '@/components/jungle/groundMaterial';
import { newGround } from '@/components/jungle/jungleLayout';
import {
  changed,
  changeVersion,
  onChange,
  setMode,
  setTime,
  state,
  type View,
} from '@/components/jungle/jungleState';
import { setKit } from '@/components/jungle/kit';
import {
  counter,
  frame,
  recent,
  startRecording,
  stopRecording,
  type Recorded,
} from '@/components/jungle/perf';
import { Terrain } from '@/components/jungle/Terrain';
import { terrainInfo } from '@/components/jungle/terrainManager';
import { setLooks, TIMES, type TimeName } from '@/components/jungle/timeOfDay';
import { startTour, stopTour, touring, TOURS, type Stop } from '@/components/jungle/tours';
import { clearTrunks } from '@/components/jungle/trunks';
import { ViewRig } from '@/components/jungle/ViewRig';
import { Water } from '@/components/jungle/Water';
import { setShallowWater } from '@/components/jungle/waterLook';
import type { Quality } from '@/game/quality';
import { useText } from '@/i18n/lang';
import '@/components/jungle/jungle.css';

import { Air } from './Air';
import { BiomePlants } from './BiomePlants';
import { biomePlantsState } from './biomeState';
import { fieldInfo } from './plantField';
import type { BiomeRecipe } from './recipe';
import { biomeHerd } from './recipe';
import { RECIPES } from './recipes';
import { SoundScape } from './sound';
import { BIOME_IDS, type BiomeId, type ViewSpot } from './world';

const LEVELS: Record<Quality, { dpr: [number, number]; antialias: boolean; detail: number }> = {
  ultra: { dpr: [1, 2], antialias: true, detail: 1 },
  high: { dpr: [1, 1.5], antialias: true, detail: 0.9 },
  low: { dpr: [1, 1], antialias: false, detail: 0.75 },
};

/** Hooks for the look-and-speed test (biomeLook.spec.ts). */
interface BiomeApi {
  id: BiomeId;
  ready: () => boolean;
  settled: () => boolean;
  setView: (v: Partial<View>) => void;
  setTime: (t: TimeName, instant?: boolean) => void;
  startRecording: () => void;
  stopRecording: () => Recorded;
  tour: (name: string) => boolean;
  touring: () => boolean;
  stopTour: () => void;
  info: () => Record<string, number | string | boolean>;
  dinos: () => { name: string; x: number; y: number; z: number; heading: number; state: string }[];
  perchFlock: () => void;
  pauseDinos: (on: boolean) => void;
  heightAt: (x: number, z: number) => number;
  views: () => readonly ViewSpot[];
}
declare global {
  interface Window {
    __biome?: BiomeApi;
  }
}

const wetProbe = newGround();

/** The trips for measuring: the path on foot, then circles at 18 and 40 m and a landing. */
function setTours(w: BiomeRecipe['world']): void {
  const p = w.land.path;
  const walk: Stop[] = [];
  if (p)
    for (let i = 0; i < p.xs.length; i += 4)
      walk.push({ x: p.xs[i] ?? 0, z: p.zs[i] ?? 0, mode: 'walk' });
  const circle = (r: number, n: number, flyHeight: number): Stop[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, mode: 'fly' as const, flyHeight };
    });
  const plot = w.land.plot;
  TOURS.walk = walk;
  TOURS.fly = [
    ...circle(plot * 0.5, 12, 18),
    ...circle(plot * 0.8, 10, 40),
    { x: w.start.x, z: w.start.z - 30, mode: 'walk' },
  ];
}

/** Puts the biome's place into the shared parts (land, maps, camera, light, animals). */
function prepare(r: BiomeRecipe): void {
  const w = r.world;
  setKit({
    id: w.id,
    makeWorker: () =>
      new Worker(new URL('./biome.worker.ts', import.meta.url), { type: 'module', name: w.id }),
    heightAt: w.land.heightAt,
    plot: w.land.plot,
    start: w.start,
    fog: r.fog,
  });
  setLooks(r.looks);
  setShallowWater(r.shallow);
  setHerdPlace({
    height: w.land.heightAt,
    wet: (x, z) => {
      const g = w.land.sample(x, z, wetProbe);
      return Math.max(0, Math.min(1, 1 - g.water / 4));
    },
  });
  clearTrunks();
  setTours(w);
  Object.assign(state.view, {
    x: w.start.x,
    z: w.start.z,
    y: w.land.heightAt(w.start.x, w.start.z) + 1.7,
    yaw: w.start.yaw,
    pitch: -0.05,
    mode: 'walk',
    air: 0,
  });
  state.ready = false;
}

function Probe() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const last = useRef(0);
  const compiling = useRef(false);
  useFrame(() => {
    const now = performance.now();
    if (last.current)
      frame(now - last.current, now, gl.info.render.calls, gl.info.render.triangles);
    last.current = now;
    counter.programs = gl.info.programs?.length ?? 0;
    if (
      !state.ready &&
      !compiling.current &&
      terrainInfo.shown > 0 &&
      masksState.ready &&
      biomePlantsState.ready &&
      herdState.ready
    ) {
      compiling.current = true;
      void gl.compileAsync(scene, camera).then(() => {
        state.ready = true;
        changed();
      });
    }
  });
  return null;
}

function Counter() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = window.setInterval(() => {
      const r = recent(performance.now());
      const el = ref.current;
      if (!el) return;
      const v = state.view;
      el.textContent =
        `${r.fps.toFixed(0)} fps · ${r.avg.toFixed(1)} ms (worst ${r.worst.toFixed(1)})\n` +
        `draws ${counter.calls} · tris ${(counter.triangles / 1e6).toFixed(2)} M · land ${terrainInfo.shown} · plants ${fieldInfo.drawn}\n` +
        `x ${v.x.toFixed(0)} z ${v.z.toFixed(0)} y ${v.y.toFixed(1)}`;
    }, 500);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  return <div ref={ref} className="jungle-counter" />;
}

/** The sound follows the time of day; started by the first click or key. */
function Sound({ sound }: { sound: SoundScape }) {
  useFrame((_, dt) => {
    sound.update(dt);
  });
  return null;
}

/** The big form, made once. */
function Landmark({ make }: { make: () => Object3D }) {
  const obj = useMemo(() => make(), [make]);
  return <primitive object={obj} />;
}

const useScene = () => useSyncExternalStore(onChange, changeVersion, changeVersion);

/**
 * A biome's showcase (?scene=forest …), made like the jungle's: the land, its plants, one big
 * form, something moving in the air, its own sound and the three dinosaurs in its colouring.
 */
export function BiomePage({ id }: { id: BiomeId }) {
  const recipe = RECIPES[id];
  const [made] = useState(() => {
    if (recipe) prepare(recipe);
    return true;
  });
  if (!recipe || !made) return null;
  return <BiomeScene recipe={recipe} />;
}

function BiomeScene({ recipe }: { recipe: BiomeRecipe }) {
  const { t } = useText();
  useScene();
  const w = recipe.world;
  const [quality, setQuality] = useState<Quality>(() => {
    const q = new URLSearchParams(location.search).get('quality');
    return q === 'high' || q === 'low' ? q : 'ultra';
  });
  const [showCounter, setShowCounter] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const sound = useMemo(() => new SoundScape(recipe.sound), [recipe]);
  const setup = useMemo(() => biomeHerd(w, recipe.feed), [w, recipe]);
  const level = LEVELS[quality];
  const v = state.view;

  useEffect(() => {
    const wake = () => {
      sound.wake();
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      sound.dispose();
    };
  }, [sound]);

  useEffect(() => {
    window.__biome = {
      id: w.id,
      ready: () => state.ready,
      settled: () => terrainInfo.settled,
      setView: (next) => {
        Object.assign(state.view, next);
        changed();
      },
      setTime,
      startRecording,
      stopRecording,
      tour: startTour,
      touring,
      stopTour,
      dinos: () => herdRef.current?.where() ?? [],
      perchFlock: () => herdRef.current?.perchNow(),
      pauseDinos: (on) => {
        if (herdRef.current) herdRef.current.paused = on;
      },
      heightAt: w.land.heightAt,
      views: () => w.views,
      info: () => ({
        calls: counter.calls,
        triangles: counter.triangles,
        programs: counter.programs,
        land: terrainInfo.shown,
        pending: terrainInfo.pending,
        plants: fieldInfo.drawn,
      }),
    };
    return () => {
      delete window.__biome;
    };
  }, [w]);

  const go = (to: string) => {
    const u = new URL(location.href);
    u.searchParams.set('scene', to);
    location.href = u.toString();
  };

  return (
    <div className="jungle-page">
      <Canvas
        key={quality}
        className="jungle-canvas"
        dpr={level.dpr}
        camera={{ fov: 60, near: 0.2, far: 3000, position: [v.x, v.y, v.z] }}
        gl={{
          antialias: level.antialias,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = navigator.webdriver;
        }}
      >
        <Atmosphere />
        <Terrain detail={level.detail} palette={recipe.ground} />
        <Water />
        <Landmark make={recipe.landmark} />
        <BiomePlants kinds={recipe.kinds} world={w} />
        <Dinosaurs setup={setup} />
        <Air specs={recipe.air} />
        <ViewRig />
        <Probe />
        <Sound sound={sound} />
        {quality !== 'low' && (
          <Grade samples={quality === 'ultra' ? 4 : 2} shimmer={recipe.shimmer ?? 0} />
        )}
      </Canvas>

      <div className="jungle-bar">
        <select
          aria-label={t('biome.choose')}
          value={w.id}
          onChange={(e) => {
            go(e.target.value);
          }}
        >
          <option value="jungle">{t('biome.name.jungle')}</option>
          {BIOME_IDS.filter((b) => RECIPES[b]).map((b) => (
            <option key={b} value={b}>
              {t(`biome.name.${b}`)}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setMode(v.mode === 'fly' ? 'walk' : 'fly');
          }}
        >
          {v.mode === 'fly' ? t('jungle.fly') : t('jungle.walk')}
        </button>
        <button
          type="button"
          onClick={() => {
            setTime(TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length] ?? 'day');
          }}
        >
          {t(`jungle.time.${state.time}`)}
        </button>
        <select
          aria-label={t('ui.quality')}
          value={quality}
          onChange={(e) => {
            setQuality(e.target.value as Quality);
          }}
        >
          <option value="ultra">{t('ui.quality.ultra')}</option>
          <option value="high">{t('ui.quality.high')}</option>
          <option value="low">{t('ui.quality.low')}</option>
        </select>
        <button
          type="button"
          onClick={() => {
            sound.wake();
            sound.setOn(!soundOn);
            setSoundOn(!soundOn);
          }}
        >
          {soundOn ? t('biome.sound.on') : t('biome.sound.off')}
        </button>
        <button
          type="button"
          onClick={() => {
            setShowCounter((s) => !s);
          }}
        >
          {t('jungle.counter')}
        </button>
        {v.mode === 'fly' && (
          <span className="jungle-height">{t('jungle.height', { n: v.flyHeight })}</span>
        )}
      </div>
      {showCounter && <Counter />}
      <div className="jungle-keys">{t('jungle.keys')}</div>
      {!state.ready && <div className="jungle-loading">{t(`biome.loading.${w.id}`)}</div>}
    </div>
  );
}
