import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Object3D } from 'three';

import { Atmosphere } from '@/components/jungle/Atmosphere';
import { Dinosaurs } from '@/components/jungle/creatures/Dinosaurs';
import { herdRef, herdState } from '@/components/jungle/creatures/herd';
import { Grade } from '@/components/jungle/Grade';
import { masksState } from '@/components/jungle/groundMaterial';
import {
  changed,
  changeVersion,
  onChange,
  setMode,
  setTime,
  state,
  type View,
} from '@/components/jungle/jungleState';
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
import { TIMES, type TimeName } from '@/components/jungle/timeOfDay';
import { startTour, stopTour, touring } from '@/components/jungle/tours';
import { ViewRig } from '@/components/jungle/ViewRig';
import { Water } from '@/components/jungle/Water';
import { type SceneKey } from '@/components/scenes/sceneLinks';
import { SceneSwitch } from '@/components/scenes/SceneSwitch';
import type { Quality } from '@/game/quality';
import { useText } from '@/i18n/lang';
import '@/components/jungle/jungle.css';

import { Air } from './Air';
import { BiomePlants } from './BiomePlants';
import { biomePlantsState } from './biomeState';
import { fieldInfo } from './plantField';
import { prepare } from './prepare';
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

function Probe({ herd }: { herd: boolean }) {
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
      (herdState.ready || !herd)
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

/** What a showcase built on a biome's scene adds (see worldLook/LookPage.tsx). */
export interface SceneExtras {
  /** More things in the 3D scene. */
  extra?: ReactNode;
  /** More controls at the end of the bar. */
  bar?: ReactNode;
  /** The loading line instead of the biome's own. */
  loading?: string;
  /** Without the three dinosaurs. */
  noDinos?: boolean;
  /** The sound to play (default: the biome's own). */
  sound?: SoundScape;
  /** Choosing the place's look in the bar (a showcase); without it, the scene switch does. */
  onBiome?: (id: string) => void;
  /** Which scene the switch shows as chosen (default: this biome's scene). */
  scene?: SceneKey;
}

export function BiomeScene({ recipe, ...more }: { recipe: BiomeRecipe } & SceneExtras) {
  const { t } = useText();
  useScene();
  const w = recipe.world;
  const [quality, setQuality] = useState<Quality>(() => {
    const q = new URLSearchParams(location.search).get('quality');
    return q === 'high' || q === 'low' ? q : 'ultra';
  });
  const [showCounter, setShowCounter] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const own = more.sound;
  const sound = useMemo(() => own ?? new SoundScape(recipe.sound), [recipe, own]);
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
        {!more.noDinos && <Dinosaurs setup={setup} />}
        {more.extra}
        <Air specs={recipe.air} />
        <ViewRig />
        <Probe herd={!more.noDinos} />
        <Sound sound={sound} />
        {quality !== 'low' && (
          <Grade samples={quality === 'ultra' ? 4 : 2} shimmer={recipe.shimmer ?? 0} />
        )}
      </Canvas>

      <div className="jungle-bar">
        <SceneSwitch current={more.scene ?? `scene:${w.id}`} biome={w.id} />
        {more.onBiome && (
          <select
            aria-label={t('biome.choose')}
            value={w.id}
            onChange={(e) => {
              more.onBiome?.(e.target.value);
            }}
          >
            {BIOME_IDS.filter((b) => RECIPES[b]).map((b) => (
              <option key={b} value={b}>
                {t(`biome.name.${b}`)}
              </option>
            ))}
          </select>
        )}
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
        {more.bar}
        {v.mode === 'fly' && (
          <span className="jungle-height">{t('jungle.height', { n: v.flyHeight })}</span>
        )}
      </div>
      {showCounter && <Counter />}
      <div className="jungle-keys">{t('jungle.keys')}</div>
      {!state.ready && (
        <div className="jungle-loading">{more.loading ?? t(`biome.loading.${w.id}`)}</div>
      )}
    </div>
  );
}
