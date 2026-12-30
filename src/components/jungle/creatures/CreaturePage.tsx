import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { SceneSwitch } from '@/components/scenes/SceneSwitch';
import { useText } from '@/i18n/lang';

import { Atmosphere } from '../Atmosphere';
import { Grade } from '../Grade';
import { changeVersion, onChange, setTime, state } from '../jungleState';
import { counter, frame, recent } from '../perf';
import { TIMES, type TimeName } from '../timeOfDay';
import { updateShared } from '../waterLook';

import { MOTIONS, Show, type Motion } from './showcase';
import { SPECIES, SPECIES_IDS, type SpeciesId } from './species';

/** Hooks for the look spec (in development). */
interface CreatureApi {
  ready: () => boolean;
  set: (o: { species?: SpeciesId; coloring?: number; motion?: Motion }) => void;
  setTime: (t: TimeName, instant?: boolean) => void;
  orbit: (az: number, el: number, dist?: number) => void;
  info: () => Record<string, number>;
}
declare global {
  interface Window {
    __creature?: CreatureApi;
  }
}

/** The animal, its patch of earth, the camera circling it, the light from the time of day. */
function Stage({ show }: { show: Show }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const last = useRef(0);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05);
    updateShared.frame(step);
    show.frame(step, camera, gl, scene);
    const now = performance.now();
    if (last.current)
      frame(now - last.current, now, gl.info.render.calls, gl.info.render.triangles);
    last.current = now;
  });
  return <primitive object={show.root} />;
}

const useJungle = () => useSyncExternalStore(onChange, changeVersion, changeVersion);

/** The dinosaur showcase: ?scene=jungle&creature=trex|diplodocus|ptero. */
export function CreaturePage({ species }: { species: SpeciesId }) {
  const { t } = useText();
  useJungle();
  const show = useMemo(() => new Show(), []);
  const [id, setId] = useState<SpeciesId>(species);
  const [coloring, setColoring] = useState(0);
  const [motion, setMotion] = useState<Motion>('stand');
  const [loadedId, setLoadedId] = useState<SpeciesId | null>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    void show.setSpecies(id, 0).then(() => {
      setLoadedId(id);
    });
  }, [id, show]);
  const pick = (s: SpeciesId) => {
    setId(s);
    setColoring(0);
    setMotion((m) => (MOTIONS[s].includes(m) ? m : 'stand'));
  };
  useEffect(() => {
    show.setColoring(coloring);
  }, [coloring, show]);
  useEffect(() => {
    show.setMotion(motion);
  }, [motion, show]);

  useEffect(() => {
    window.__creature = {
      ready: () => show.ready,
      set: (o) => {
        if (o.species) pick(o.species);
        if (o.coloring !== undefined) setColoring(o.coloring);
        if (o.motion) setMotion(o.motion);
      },
      setTime,
      orbit: (az, el, dist) => {
        show.setOrbit(az, el, dist);
      },
      info: () => ({
        calls: counter.calls,
        triangles: counter.triangles,
        prints: show.footprints.made,
      }),
    };
    const timer = window.setInterval(() => {
      const r = recent(performance.now());
      if (counterRef.current) {
        counterRef.current.textContent = `${r.fps.toFixed(0)} fps · ${r.avg.toFixed(1)} ms (worst ${r.worst.toFixed(1)})\ndraws ${counter.calls} · tris ${(counter.triangles / 1e6).toFixed(2)} M · prints ${show.footprints.made}`;
      }
    }, 500);
    return () => {
      delete window.__creature;
      window.clearInterval(timer);
    };
  }, [show]);

  return (
    <div
      className="jungle-page"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        show.turnView(e.clientX - d.x, e.clientY - d.y);
        drag.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerLeave={() => {
        drag.current = null;
      }}
      onWheel={(e) => {
        show.zoom(e.deltaY > 0);
      }}
    >
      <Canvas
        className="jungle-canvas"
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.02, far: 3000, position: [10, 4, 10] }}
        gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = navigator.webdriver;
        }}
      >
        <Atmosphere />
        <Stage show={show} />
        <Grade samples={4} />
      </Canvas>

      <div
        className="jungle-bar"
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
      >
        <SceneSwitch current={`dino:${id}`} />
        {SPECIES_IDS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === id}
            onClick={() => {
              setId(s);
            }}
          >
            {t(`jungle.creature.${s}`)}
          </button>
        ))}
      </div>
      <div
        className="jungle-bar jungle-bar-low"
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
      >
        {MOTIONS[id].map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === motion}
            onClick={() => {
              setMotion(m);
            }}
          >
            {t(`jungle.move.${m}`)}
          </button>
        ))}
        {SPECIES[id].colorings.map((c, i) => (
          <button
            key={c.back}
            type="button"
            aria-pressed={i === coloring}
            style={{ borderColor: c.back }}
            onClick={() => {
              setColoring(i);
            }}
          >
            {t('jungle.coloring', { n: i + 1 })}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setTime(TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length] ?? 'day');
          }}
        >
          {t(`jungle.time.${state.time}`)}
        </button>
      </div>
      <div ref={counterRef} className="jungle-counter" />
      <div className="jungle-keys">{t('jungle.creature.hint')}</div>
      {loadedId !== id && <div className="jungle-loading">{t('jungle.hatching')}</div>}
    </div>
  );
}
