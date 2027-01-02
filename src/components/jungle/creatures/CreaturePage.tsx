import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { SceneSwitch } from '@/components/scenes/SceneSwitch';
import { hybridReady } from '@/components/world/hybridAssets';
import { SPECIES as GAME_SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { useText } from '@/i18n/lang';

import { Atmosphere } from '../Atmosphere';
import { Grade } from '../Grade';
import { changeVersion, onChange, setTime, state } from '../jungleState';
import { counter, frame, recent } from '../perf';
import { TIMES, type TimeName } from '../timeOfDay';
import { updateShared } from '../waterLook';

import { BODY_IDS, bodyOf, type BodyId } from './allBodies';
import { motionsOf, Show, viewOf, type Motion } from './showcase';

/** Hooks for the look spec (in development). */
interface CreatureApi {
  ready: () => boolean;
  set: (o: { species?: BodyId; coloring?: number; motion?: Motion }) => void;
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

/** Every species that has a body (not the young ones), in the catalog's order. */
const SHOWN = BODY_IDS.filter((id) => !id.endsWith('-young'));

const GAME = GAME_SPECIES as Record<string, { emoji: string } | undefined>;
/** The game's name and sign for a species. */
const nameOf = (id: string, names: Record<string, { name: string } | undefined>) => {
  const g = GAME[id];
  const n = names[id];
  return g && n ? `${g.emoji} ${n.name}` : id;
};

/** The dinosaur showcase: ?scene=jungle&creature=<species> (every species with a new body). */
export function CreaturePage({ species, parts }: { species: BodyId; parts?: BodyId }) {
  const { t, dict } = useText();
  useJungle();
  const show = useMemo(() => new Show(), []);
  const [id, setId] = useState<BodyId>(species);
  const [coloring, setColoring] = useState(0);
  const [motion, setMotion] = useState<Motion>('stand');
  const [loadedId, setLoadedId] = useState<BodyId | null>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    // A lab hybrid (&creature=hybrid:<body>+<head>): its body is baked here first.
    const load =
      parts && id === species ? () => hybridReady(species as Species, parts as Species) : undefined;
    void show.setSpecies(id, 0, load).then(() => {
      setLoadedId(id);
    });
  }, [id, show, parts, species]);
  const pick = (s: BodyId) => {
    setId(s);
    setColoring(0);
    setMotion((m) => (motionsOf(s).includes(m) ? m : (motionsOf(s)[0] ?? 'stand')));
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
        dist: viewOf(show.species).dist,
        swims: motionsOf(show.species).includes('swim') ? 1 : 0,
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
        <select
          className="creature-pick"
          aria-label={t('jungle.creature.choose')}
          value={id}
          onChange={(e) => {
            pick(e.target.value);
          }}
        >
          {SHOWN.map((s) => (
            <option key={s} value={s}>
              {nameOf(s, dict.species)}
            </option>
          ))}
        </select>
      </div>
      <div
        className="jungle-bar jungle-bar-low"
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
      >
        {motionsOf(id).map((m) => (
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
        {bodyOf(id).colorings.map((c, i) => (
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
