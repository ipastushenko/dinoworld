import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { SceneSwitch } from '@/components/scenes/SceneSwitch';
import type { Quality } from '@/game/quality';
import { useText } from '@/i18n/lang';

import { Atmosphere } from './Atmosphere';
import { bodyIdOf, isBody } from './creatures/allBodies';
import { CreaturePage } from './creatures/CreaturePage';
import { Dinosaurs } from './creatures/Dinosaurs';
import { herdRef, herdState } from './creatures/herd';
import { Grade } from './Grade';
import { masksState } from './groundMaterial';
import {
  changeVersion,
  onChange,
  setMode,
  setTime,
  state,
  changed,
  type View,
} from './jungleState';
import { Landmarks } from './Landmarks';
import { counter, frame, recent, startRecording, stopRecording, type Recorded } from './perf';
import { plantInfo, plantsState } from './plantManager';
import { Plants } from './Plants';
import { Terrain } from './Terrain';
import { terrainInfo } from './terrainManager';
import { TIMES, type TimeName } from './timeOfDay';
import { startTour, stopTour, touring } from './tours';
import { ViewRig } from './ViewRig';
import { Water } from './Water';
import './jungle.css';

/** The levels of the scene's own graphics. */
const LEVELS: Record<Quality, { dpr: [number, number]; antialias: boolean; detail: number }> = {
  ultra: { dpr: [1, 2], antialias: true, detail: 1 },
  high: { dpr: [1, 1.5], antialias: true, detail: 0.9 },
  low: { dpr: [1, 1], antialias: false, detail: 0.75 },
};

/** Hooks for the look-and-speed test (jungleLook.spec.ts), in development only. */
interface JungleApi {
  ready: () => boolean;
  settled: () => boolean;
  setView: (v: Partial<View>) => void;
  setTime: (t: TimeName, instant?: boolean) => void;
  tour: (name: string) => boolean;
  touring: () => boolean;
  stopTour: () => void;
  startRecording: () => void;
  stopRecording: () => Recorded;
  info: () => Record<string, number | string | boolean>;
  /** Where each dinosaur is (name, place, heading, what it is doing). */
  dinos: () => { name: string; x: number; y: number; z: number; heading: number; state: string }[];
  perchFlock: () => void;
  pauseDinos: (on: boolean) => void;
}
declare global {
  interface Window {
    __jungle?: JungleApi;
  }
}

/** Counts frames and draw calls, and says when the scene is ready (shaders built). */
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
      plantsState.ready &&
      herdState.ready
    ) {
      compiling.current = true;
      // Every shader is built before the first look, so nothing stutters later.
      void gl.compileAsync(scene, camera).then(() => {
        state.ready = true;
        changed();
      });
    }
  });
  return null;
}

/** The counter in the corner: frame time (average and worst over 2 s), fps, draws, triangles. */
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
        `draws ${counter.calls} · tris ${(counter.triangles / 1e6).toFixed(2)} M · land ${terrainInfo.shown} · plants ${plantInfo.drawn}\n` +
        `x ${v.x.toFixed(0)} z ${v.z.toFixed(0)} y ${v.y.toFixed(1)}`;
    }, 500);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  return <div ref={ref} className="jungle-counter" />;
}

const useJungle = () => useSyncExternalStore(onChange, changeVersion, changeVersion);

/**
 * The jungle showcase (?scene=jungle): a new look for the game, made as a separate scene. No
 * game here: only the world, a walk and a flight, the time of day and the graphics level.
 * With &creature=trex|diplodocus|ptero: one dinosaur close up instead; with
 * &creature=hybrid:<body>+<head> a lab hybrid.
 */
export function JunglePage() {
  const creature = new URLSearchParams(location.search).get('creature');
  const asked: string = creature ?? '';
  if (isBody(creature)) {
    return <CreaturePage species={creature} />;
  }
  // A lab hybrid: hybrid:<body>+<head> (game species names).
  const [body, head] = asked.startsWith('hybrid:') ? asked.slice(7).split(/[+ ,]/) : [];
  if (body && head && isBody(bodyIdOf(body)) && isBody(bodyIdOf(head))) {
    return <CreaturePage species={body} parts={head} />;
  }
  return <JungleScene />;
}

function JungleScene() {
  const { t } = useText();
  useJungle();
  const [quality, setQuality] = useState<Quality>(() => {
    const q = new URLSearchParams(location.search).get('quality');
    return q === 'high' || q === 'low' ? q : 'ultra';
  });
  const [showCounter, setShowCounter] = useState(true);
  const level = LEVELS[quality];
  const v = state.view;

  useEffect(() => {
    window.__jungle = {
      ready: () => state.ready,
      settled: () => terrainInfo.settled,
      setView: (next) => {
        Object.assign(state.view, next);
        changed();
      },
      setTime,
      tour: startTour,
      touring,
      stopTour,
      startRecording,
      stopRecording,
      dinos: () => herdRef.current?.where() ?? [],
      perchFlock: () => herdRef.current?.perchNow(),
      pauseDinos: (on) => {
        if (herdRef.current) herdRef.current.paused = on;
      },
      info: () => ({
        calls: counter.calls,
        triangles: counter.triangles,
        programs: counter.programs,
        land: terrainInfo.shown,
        pending: terrainInfo.pending,
        plants: plantInfo.drawn,
        gatherMs: plantInfo.gatherMs,
        gatherMax: plantInfo.gatherMax,
      }),
    };
    return () => {
      delete window.__jungle;
    };
  }, []);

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
        <Terrain detail={level.detail} />
        <Water />
        <Landmarks />
        <Plants />
        <Dinosaurs />
        <ViewRig />
        <Probe />
        {quality !== 'low' && <Grade samples={quality === 'ultra' ? 4 : 2} />}
      </Canvas>

      <div className="jungle-bar">
        <SceneSwitch current="scene:jungle" />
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
      {!state.ready && <div className="jungle-loading">{t('jungle.loading')}</div>}
    </div>
  );
}
