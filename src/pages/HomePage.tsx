import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BuildBar } from '@/components/BuildBar';
import { CityView } from '@/components/CityView';
import { Hud } from '@/components/Hud';
import { Inventory } from '@/components/Inventory';
import { LogPanel } from '@/components/LogPanel';
import { Navigator } from '@/components/Navigator';
import type { FarmDinoInfo, FarmLive, FarmSceneData } from '@/components/three/farmLive';
import { World3D, type HudInfo } from '@/components/three/World3D';
import { previewBuild, type BuildMode } from '@/game/farm/buildMode';
import { FARM_ITEMS } from '@/game/farm/catalog';
import { farmLink } from '@/game/farm/farm';
import type { Rot } from '@/game/farm/layout';
import type { GameAction } from '@/game/game';
import type { PadCommand, PadMode } from '@/game/gamepad';
import { isAdult } from '@/game/nest';
import { SPECIES } from '@/game/species';
import type { SimEvent } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';
import { clickFocused, moveFocus } from '@/hooks/padFocus';
import { useDinoGame } from '@/hooks/useDinoGame';
import { useGamepad } from '@/hooks/useGamepad';

const Scene = memo(World3D);

function darts(n: number): string {
  if (n === 1) return 'дротик';
  return n >= 2 && n <= 4 ? 'дротика' : 'дротиков';
}

function actionFor(event: SimEvent): GameAction {
  switch (event.type) {
    case 'steps':
      return { type: 'walk', steps: event.count };
    case 'darts':
      return { type: 'pickupDarts', amount: event.amount };
    case 'boxEmpty':
      return { type: 'note', message: 'Коробка пустая. Загляни сюда попозже!' };
    case 'materials':
      return { type: 'pickupMaterials', planks: event.planks, metal: event.metal };
    case 'debrisEmpty':
      return { type: 'note', message: 'Тут уже всё разобрано.' };
    case 'egg':
      return { type: 'foundEgg', rare: event.rare };
    case 'bushEmpty':
      return { type: 'note', message: 'В этом кусте пусто… Смотри на детектор!' };
    case 'food':
      return { type: 'pickupFood', kind: event.kind };
    case 'enter':
      return event.place === 'home'
        ? { type: 'enterCity' }
        : {
            type: 'note',
            message:
              '🏯 Тёмный город браконьеров. Ворота заперты! Строй ферму — с пятью звёздами ⭐ путь откроется.',
          };
    case 'camp':
      return {
        type: 'note',
        message:
          '⛺ Лагерь браконьеров… В клетке грустный динозавр. Скоро ты сможешь его освободить!',
      };
    case 'glowAppeared':
      return { type: 'note', message: '✨ Рядом появилось светящееся яйцо! Успей добежать!' };
    case 'glowMissed':
      return { type: 'note', message: '✨ Светящееся яйцо исчезло… В следующий раз успеешь!' };
    case 'goldCrate':
      return { type: 'goldCrate' };
    case 'dartFired':
      return { type: 'dartFired' };
    case 'noDarts':
      return {
        type: 'note',
        message: 'Дротики кончились! Поищи коробки 📦 в домах или купи в магазине.',
      };
    case 'dartHit': {
      const info = SPECIES[event.species];
      return {
        type: 'note',
        message: `🎯 Попал! ${info.emoji} ${info.name}: ещё ${event.left} ${darts(event.left)} — и уснёт.`,
      };
    }
    case 'asleep': {
      const info = SPECIES[event.species];
      return {
        type: 'note',
        message: `😴 ${info.emoji} ${info.name} уснул! Подойди и нажми E, пока он спит.`,
      };
    }
    case 'caught':
      return { type: 'caught', species: event.species, color: event.color, baby: event.baby };
    case 'farmUse':
      return { type: 'farmUse', id: event.id };
    case 'farmTick':
      return { type: 'farmTick', seconds: event.seconds };
    case 'scared': {
      const info = SPECIES[event.species];
      return {
        type: 'note',
        message: `😱 ${info.emoji} ${info.name} напугал тебя! Смелость ${'❤️'.repeat(event.courage)}. Беги (Shift) или усыпи его!`,
      };
    }
    case 'fainted':
      return {
        type: 'note',
        message: 'Ты очень испугался и убежал домой. Отдохни — смелость снова полная ❤️',
      };
    case 'cloudThrown':
      return { type: 'cloudThrown' };
    case 'trapPlaced':
      return { type: 'trapPlaced' };
    case 'trapSprung': {
      const info = SPECIES[event.species];
      return {
        type: 'note',
        message: `🪤 В сетку попался ${info.emoji} ${info.name}! Он спит — забери его (E).`,
      };
    }
    case 'needUpgrade':
      return {
        type: 'note',
        message:
          event.upgrade === 'cloud'
            ? '🌫️ Сонное облако лежит в золотом ящике в заброшенном центре.'
            : '🪤 Сетки-ловушки лежат в золотом ящике в заброшенном центре.',
      };
    case 'noNets':
      return { type: 'note', message: '🪤 Сетки кончились.' };
  }
}

const NO_HUD: HudInfo = {
  prompt: null,
  heat: 'cold',
  glowLeft: null,
  hour: 8,
  courage: 5,
  target: null,
  build: null,
};

const DIGITS = [
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
  'Digit9',
  'Digit0',
];

/** The next or previous building in the list (Z / C), skipping "remove". */
function cycle(mode: BuildMode, step: number): BuildMode {
  const at = FARM_ITEMS.findIndex((i) => i.kind === mode.kind);
  const n = FARM_ITEMS.length;
  const item = FARM_ITEMS[(((at < 0 ? 0 : at + step) % n) + n) % n];
  return item ? { kind: item.kind, rot: mode.rot } : mode;
}

/** Keys of build mode: B opens and closes it, Q turns, 1…0 pick, Z/C flip, X removes, Esc closes. */
function useBuildKeys(
  enabled: boolean,
  setBuild: (update: (mode: BuildMode | null) => BuildMode | null) => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyB') {
        setBuild((mode) => (mode ? null : { kind: 'penPlants', rot: 0 }));
      } else if (e.code === 'Escape') {
        setBuild(() => null);
      } else if (e.code === 'KeyQ') {
        setBuild((mode) => (mode ? { ...mode, rot: ((mode.rot + 1) % 4) as Rot } : mode));
      } else if (e.code === 'KeyX') {
        setBuild((mode) => (mode ? { kind: 'remove', rot: mode.rot } : mode));
      } else if (e.code === 'KeyZ' || e.code === 'KeyC') {
        const step = e.code === 'KeyC' ? 1 : -1;
        setBuild((mode) => (mode ? cycle(mode, step) : mode));
      } else {
        const index = DIGITS.indexOf(e.code);
        const item = FARM_ITEMS[index];
        if (index < 0 || !item) return;
        setBuild((mode) => (mode ? { kind: item.kind, rot: mode.rot } : mode));
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [enabled, setBuild]);
}

/** R climbs on a farm dinosaur and off again (not while building). */
function useRideKey(enabled: boolean, dispatch: (action: GameAction) => void) {
  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.code !== 'KeyR') return;
      e.preventDefault();
      dispatch({ type: 'ride' });
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [enabled, dispatch]);
}

export function HomePage() {
  const { state, dispatch, restart, simRef, initialSim, getGear, log } = useDinoGame();
  const [hud, setHud] = useState<HudInfo>(NO_HUD);
  const [build, setBuild] = useState<BuildMode | null>(null);
  const world = useMemo(() => createWorld(state.worldSeed), [state.worldSeed]);
  const plot = world.landmarks.farm;
  const inForest = state.screen === 'forest';
  useBuildKeys(inForest, setBuild);
  useRideKey(inForest && build === null, dispatch);
  const riding = state.dinos.find((d) => d.id === state.riding) ?? null;

  // The gamepad: walking goes to the 3D world, buttons for building, riding and menus come here.
  const puzzleOpen = useRef(false);
  useEffect(() => {
    puzzleOpen.current = state.puzzle !== null;
  }, [state.puzzle]);
  const padMode: PadMode = !inForest ? 'menu' : build ? 'build' : 'walk';
  const onPad = useCallback(
    (c: PadCommand) => {
      switch (c.type) {
        case 'build':
          setBuild((mode) => (mode ? null : { kind: 'penPlants', rot: 0 }));
          break;
        case 'closeBuild':
          setBuild(() => null);
          break;
        case 'ride':
          dispatch({ type: 'ride' });
          break;
        case 'rotate':
          setBuild((mode) => (mode ? { ...mode, rot: ((mode.rot + 1) % 4) as Rot } : mode));
          break;
        case 'remove':
          setBuild((mode) => (mode ? { kind: 'remove', rot: mode.rot } : mode));
          break;
        case 'flip':
          setBuild((mode) => (mode ? cycle(mode, c.step) : mode));
          break;
        case 'focus':
          moveFocus(c.direction);
          break;
        case 'click':
          clickFocused();
          break;
        case 'back':
          dispatch(puzzleOpen.current ? { type: 'closePuzzle' } : { type: 'leaveCity' });
          break;
      }
    },
    [dispatch],
  );
  const pad = useGamepad(padMode, onPad);

  // The farm for the 3D loop: walls, things to use, and what B would build.
  const farmRef = useRef<FarmLive | null>(null);
  useEffect(() => {
    farmRef.current = { state, link: farmLink(state, plot), build: inForest ? build : null };
  }, [state, plot, build, inForest]);
  const onBuildPress = useCallback(
    (hero: { x: number; z: number; angle: number }) => {
      const live = farmRef.current;
      if (!live?.build) return;
      const preview = previewBuild(live.state, plot, live.build, hero);
      if (!preview.ok) {
        dispatch({ type: 'note', message: preview.text.replace(/^E — /, '') });
      } else if (preview.target) {
        dispatch({ type: 'demolish', id: preview.target.id });
      } else if (preview.spot) {
        const { kind, i, j, rot } = preview.spot;
        dispatch({ type: 'build', kind, i, j, rot, hero: { x: hero.x, z: hero.z } });
      }
    },
    [dispatch, plot],
  );

  // What the farm looks like: only changes when buildings change or someone moves in or grows.
  const dinoJson = JSON.stringify(
    state.dinos.map((d): FarmDinoInfo => ({
      id: d.id,
      species: d.species,
      color: d.color,
      pen: d.pen,
      baby: !isAdult(d),
    })),
  );
  const { buildings } = state.farm;
  const eggs = state.eggs.length;
  const ridingId = state.riding;
  const farmScene = useMemo<FarmSceneData>(() => {
    const dinos = JSON.parse(dinoJson) as FarmDinoInfo[];
    return { buildings, eggs, dinos, riding: dinos.find((d) => d.id === ridingId) ?? null };
  }, [buildings, eggs, dinoJson, ridingId]);
  const onEvents = useCallback(
    (events: SimEvent[]) => {
      for (const e of events) dispatch(actionFor(e));
    },
    [dispatch],
  );
  const newGame = () => {
    if (window.confirm('Начать новую игру? Сохранение пропадёт.')) restart();
  };

  return (
    <main className="game">
      <Scene
        key={state.worldSeed}
        world={world}
        simRef={simRef}
        initialSim={initialSim}
        getGear={getGear}
        active={inForest}
        onEvents={onEvents}
        onHud={setHud}
        farm={farmScene}
        farmRef={farmRef}
        build={inForest ? build : null}
        onBuildPress={onBuildPress}
        readPad={pad.read}
      />

      <div className="hud-top">
        <h1>DinoWorld</h1>
        <Inventory {...state} />
        <button type="button" className="newgame" onClick={newGame}>
          🔄 Новая игра
        </button>
      </div>
      {state.message && (
        <p
          key={state.message}
          className={`hud-message ${inForest ? '' : 'in-city'}`}
          aria-live="polite"
        >
          {state.message}
        </p>
      )}

      {inForest && (
        <>
          <Hud
            hud={hud}
            stars={state.farm.stars}
            building={build !== null}
            riding={riding?.species ?? null}
            pad={pad.connected}
          />
          {build && (
            <BuildBar
              mode={build}
              stars={state.farm.stars}
              status={hud.build}
              pad={pad.connected}
              onSelect={(kind) => {
                setBuild((mode) => ({ kind, rot: mode?.rot ?? 0 }));
              }}
            />
          )}
          <Navigator key={state.worldSeed} world={world} simRef={simRef} />
        </>
      )}

      {!inForest && (
        <div className="overlay">
          <div className="panel">
            <CityView state={state} dispatch={dispatch} />
          </div>
        </div>
      )}

      {import.meta.env.DEV && (
        <div className="hud-log">
          <LogPanel count={log.count} getEntries={log.getEntries} clear={log.clear} />
        </div>
      )}
    </main>
  );
}
