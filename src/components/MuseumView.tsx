import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACESFilmicToneMapping } from 'three';

import { MuseumScene } from '@/components/three/MuseumScene';
import { museumPass } from '@/components/three/museumSnapshots';
import type { Walker } from '@/components/three/museumWalk';
import { skeletonSize } from '@/components/three/skeletonShapes';
import { useQuality } from '@/components/three/useQuality';
import { boneId, BONE_PARTS } from '@/game/finds';
import type { GameAction } from '@/game/game';
import { mergeInput, type PadMove, type PadPresses } from '@/game/gamepad';
import { HALL_COST, type HallId } from '@/game/museum';
import {
  hallAt,
  museumPlan,
  roomOf,
  roomToRotunda,
  ROTUNDA_R,
  VESTIBULE,
  WALL,
  type SpaceId,
} from '@/game/museumLayout';
import type { GameState, Species } from '@/game/types';
import { headingToFront, museumToFront } from '@/game/world3d/museumFront';
import { debugApi } from '@/hooks/debugApi';
import { useKeyboardInput } from '@/hooks/useKeyboardInput';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { KeyText } from './KeyText';
import { SkeletonBoard } from './SkeletonBoard';

/** Out by E at the front door: on the portico in the valley, facing out. */
function outside(): { x: number; z: number; angle: number } | undefined {
  const front = museumPass.front;
  if (!front) return undefined;
  const p = museumToFront(front.site, front.ground, {
    x: 0,
    y: 0,
    z: -(ROTUNDA_R + WALL) - VESTIBULE - 2,
  });
  return { x: p.x, z: p.z, angle: headingToFront(front.site, Math.PI) };
}

/** What the hero stands next to in the museum. */
type Near =
  | { kind: 'exit' }
  | { kind: 'tools' }
  | { kind: 'repair'; hall: HallId }
  | { kind: 'pedestal'; species: Species }
  | null;

const key = (n: Near) =>
  n ? `${n.kind}:${'hall' in n ? n.hall : 'species' in n ? n.species : ''}` : '';

interface Props {
  state: GameState;
  dispatch: (a: GameAction) => void;
  /** The hero is inside; otherwise the museum waits, built and warmed up, out of sight. */
  inside: boolean;
  /**
   * Out through the door, after this many seconds inside; walked out through the vestibule,
   * `hero` is where the hero goes on in the valley.
   */
  onLeave: (seconds: number, hero?: { x: number; z: number; angle: number }) => void;
  readPad: () => { move: PadMove; presses: PadPresses };
  /** False while a window (the journal, a message) covers the museum. */
  active: boolean;
  /** The pedestal whose skeleton is being put together (its window is open), and opening it. */
  stand: Species | null;
  onStand: (species: Species | null) => void;
}

/**
 * The old museum, a scene of its own: the halls, the hero walking in them, and on the screen
 * the hall's name, what E does here and the plaque of the pedestal close by.
 */
export function MuseumView({
  state,
  dispatch,
  inside,
  onLeave,
  readPad,
  active: wanted,
  stand,
  onStand,
}: Props) {
  const active = inside && wanted;
  const { t, rt, dict } = useText();
  const plan = museumPlan(skeletonSize);
  const quality = useQuality();
  const arch = state.arch;
  const walkerRef = useRef<Walker>({ ...plan.start, space: 'rotunda', stride: 0 });
  const since = useRef(0);
  useEffect(() => {
    if (!inside) return;
    since.current = performance.now();
    // Checks walk the museum too: its plan and a jump to a spot in it.
    debugApi.museum = () => ({ plan, walker: walkerRef.current });
    debugApi.museumTo = (x: number, z: number, angle?: number, space?: SpaceId) => {
      const w = walkerRef.current;
      walkerRef.current = { space: space ?? w.space, x, z, angle: angle ?? w.angle, stride: 0 };
    };
    return () => {
      delete debugApi.museum;
      delete debugApi.museumTo;
    };
  }, [plan, inside]);
  // Shown while inside, and a moment after leaving (until the valley has drawn itself again).
  const [gone, setGone] = useState(!inside);
  const shown = inside || !gone;
  useEffect(() => {
    let id = requestAnimationFrame(() => {
      if (inside) setGone(false);
      else
        id = requestAnimationFrame(() => {
          setGone(true);
        });
    });
    return () => {
      cancelAnimationFrame(id);
    };
  }, [inside]);
  const [near, setNear] = useState<Near>(null);
  const [hall, setHall] = useState<HallId>('entrance');
  const keyboard = useKeyboardInput(active);
  const readKeys = keyboard.read;
  const readInput = useCallback(() => {
    const { move, presses } = readPad();
    return mergeInput(readKeys(), move, presses);
  }, [readKeys, readPad]);
  const nearRef = useRef<Near>(null);
  const hallRef = useRef<HallId>('entrance');
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const onStep = useCallback(
    (w: Walker, interact: boolean) => {
      const s = stateRef.current;
      const here = hallAt(w);
      if (here !== hallRef.current) {
        hallRef.current = here;
        setHall(here);
      }
      const d = (p: { x: number; z: number }) => Math.hypot(p.x - w.x, p.z - w.z);
      let found: Near = null;
      if (w.space === 'rotunda') {
        if (d(plan.exit) < 2.6) found = { kind: 'exit' };
        else if (!s.arch.tools && d(plan.tools) < 2.4) found = { kind: 'tools' };
        else
          for (const r of plan.rooms) {
            if (s.arch.museum.open.includes(r.id)) continue;
            // In front of the rubble in a closed doorway.
            if (d(roomToRotunda(r.angle, { x: 0, z: -WALL - 1.6 })) < 3.2)
              found = { kind: 'repair', hall: r.id };
          }
      } else {
        let best = 2.6;
        for (const p of roomOf(plan, w.space)?.pedestals ?? []) {
          // Along the skeleton (cos a, -sin a) and across it.
          const rx = w.x - p.x;
          const rz = w.z - p.z;
          const along = rx * Math.cos(p.angle) - rz * Math.sin(p.angle);
          const side = rx * Math.sin(p.angle) + rz * Math.cos(p.angle);
          const dd = Math.hypot(
            Math.max(0, Math.abs(along) - p.len / 2),
            Math.max(0, Math.abs(side) - p.wide / 2),
          );
          if (dd < best) {
            best = dd;
            found = { kind: 'pedestal', species: p.species };
          }
        }
      }
      if (key(found) !== key(nearRef.current)) {
        nearRef.current = found;
        setNear(found);
      }
      if (!interact || !found) return;
      if (found.kind === 'exit') onLeave((performance.now() - since.current) / 1000, outside());
      else if (found.kind === 'tools') dispatch({ type: 'takeTools' });
      else if (found.kind === 'repair') dispatch({ type: 'repairHall', hall: found.hall });
      else onStand(found.species);
    },
    [plan, dispatch, onLeave, onStand],
  );

  const onExit = useCallback(
    (hero: { x: number; z: number; angle: number }) => {
      onLeave((performance.now() - since.current) / 1000, hero);
    },
    [onLeave],
  );
  const open = arch.museum.open;
  const scene = useMemo(
    () => (
      <MuseumScene
        plan={plan}
        open={open}
        placed={arch.museum.placed}
        toolsTaken={arch.tools}
        quality={quality.level}
        outfit={state.outfit}
        walkerRef={walkerRef}
        readInput={readInput}
        active={active}
        inside={inside}
        onStep={onStep}
        onExit={onExit}
      />
    ),
    [
      plan,
      open,
      arch.museum.placed,
      arch.tools,
      quality.level,
      state.outfit,
      readInput,
      active,
      inside,
      onStep,
      onExit,
    ],
  );

  const prompt = (() => {
    if (!near) return null;
    if (near.kind === 'exit') return rt('prompt.museum.exit');
    if (near.kind === 'tools') return rt('prompt.museum.tools');
    if (near.kind === 'repair') {
      const c = HALL_COST[near.hall as Exclude<HallId, 'entrance'>];
      return rt('prompt.museum.repair', {
        hall: t(`museum.hall.${near.hall}`),
        coins: c.coins,
        planks: c.planks,
        metal: c.metal,
      });
    }
    return rt('prompt.museum.stand');
  })();
  const plaque = (() => {
    if (near?.kind !== 'pedestal') return null;
    const s = near.species;
    const known = (state.dinopedia[s] ?? []).length > 0;
    const bones = BONE_PARTS.filter((p) => arch.museum.placed[boneId(s, p)]).length;
    return {
      name: known ? dict.species[s].name : t('museum.plaque.unknown'),
      about: known ? dict.species[s].about : null,
      fact: known ? t(`skeleton.fact.${s}` as TextKey) : null,
      bones: t('museum.plaque.bones', { n: bones }),
    };
  })();

  return (
    <div
      className="museum-view"
      data-hall={hall}
      style={shown ? undefined : { visibility: 'hidden', pointerEvents: 'none' }}
    >
      <Canvas
        className="museum-canvas"
        frameloop={inside ? 'always' : 'never'}
        // (not "soft": three has dropped it and would switch at the first shadow, building
        // every shader warmed up before again)
        shadows="percentage"
        dpr={quality.level === 'low' ? [1, 1] : [1, 1.75]}
        camera={{ fov: 55, near: 0.1, far: 400, position: [0, 3, plan.start.z - 6] }}
        gl={{
          antialias: quality.level === 'low',
          preserveDrawingBuffer: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        {scene}
      </Canvas>
      {inside && (
        <div className="museum-hud">
          <div className="museum-hall">🏛️ {t(`museum.hall.${hall}`)}</div>
          {plaque && (
            <div className="museum-plaque">
              <strong>{plaque.name}</strong>
              {plaque.about && <em>{plaque.about}</em>}
              {plaque.fact && <small>🦴 {plaque.fact}</small>}
              <span>{plaque.bones}</span>
            </div>
          )}
          {!stand && <p className="museum-keys">{t('museum.keys')}</p>}
          {prompt && !stand && (
            <div className="hud-prompt museum-prompt">
              <KeyText text={prompt} />
            </div>
          )}
        </div>
      )}
      {stand && inside && (
        <SkeletonBoard
          species={stand}
          state={state}
          dispatch={dispatch}
          onClose={() => {
            onStand(null);
          }}
        />
      )}
    </div>
  );
}
