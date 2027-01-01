import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACESFilmicToneMapping } from 'three';

import { MuseumScene } from '@/components/three/MuseumScene';
import type { Walker } from '@/components/three/museumWalk';
import { skeletonSize } from '@/components/three/skeletonShapes';
import { useQuality } from '@/components/three/useQuality';
import { boneId, BONE_PARTS } from '@/game/finds';
import type { GameAction } from '@/game/game';
import { mergeInput, type PadMove, type PadPresses } from '@/game/gamepad';
import { HALL_COST, type HallId } from '@/game/museum';
import { hallAt, museumPlan, roomOf, roomToRotunda, WALL, type SpaceId } from '@/game/museumLayout';
import type { GameState, Species } from '@/game/types';
import { debugApi } from '@/hooks/debugApi';
import { useKeyboardInput } from '@/hooks/useKeyboardInput';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { KeyText } from './KeyText';
import { SkeletonBoard } from './SkeletonBoard';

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
  /** Out through the door, after this many seconds inside. */
  onLeave: (seconds: number) => void;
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
export function MuseumView({ state, dispatch, onLeave, readPad, active, stand, onStand }: Props) {
  const { t, rt, dict } = useText();
  const plan = museumPlan(skeletonSize);
  const quality = useQuality();
  const arch = state.arch;
  const walkerRef = useRef<Walker>({ ...plan.start, space: 'rotunda', stride: 0 });
  const since = useRef(0);
  useEffect(() => {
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
  }, [plan]);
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
      if (found.kind === 'exit') onLeave((performance.now() - since.current) / 1000);
      else if (found.kind === 'tools') dispatch({ type: 'takeTools' });
      else if (found.kind === 'repair') dispatch({ type: 'repairHall', hall: found.hall });
      else onStand(found.species);
    },
    [plan, dispatch, onLeave, onStand],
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
        onStep={onStep}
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
      onStep,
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
    <div className="museum-view" data-hall={hall}>
      <Canvas
        className="museum-canvas"
        shadows="soft"
        dpr={quality.level === 'low' ? [1, 1] : [1, 1.75]}
        camera={{ fov: 58, near: 0.1, far: 400, position: [0, 3, plan.start.z - 6] }}
        gl={{
          antialias: quality.level === 'low',
          preserveDrawingBuffer: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        {scene}
      </Canvas>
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
      {stand && (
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
