import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BigMap } from '@/components/BigMap';
import { BuildBar } from '@/components/BuildBar';
import { CityView } from '@/components/CityView';
import { FarmMenu } from '@/components/FarmMenu';
import { FieldPuzzle } from '@/components/FieldPuzzle';
import { Finale } from '@/components/Finale';
import { GpuNote } from '@/components/GpuNote';
import { Hud } from '@/components/Hud';
import { Inventory } from '@/components/Inventory';
import { Journal } from '@/components/Journal';
import { KeyText } from '@/components/KeyText';
import { LogPanel } from '@/components/LogPanel';
import { MuseumView } from '@/components/MuseumView';
import { Navigator } from '@/components/Navigator';
import { NewKindCard } from '@/components/NewKind';
import { Notes } from '@/components/Notes';
import { PadBadge, PadNote } from '@/components/PadNote';
import { ScreenFeel } from '@/components/ScreenFeel';
import { Settings } from '@/components/Settings';
import { FINALE_SECONDS } from '@/components/three/celebrateShow';
import type { FarmDinoInfo, FarmLive, FarmSceneData } from '@/components/three/farmLive';
import { frameState } from '@/components/three/frameState';
import type { CampScene } from '@/components/three/Places';
import { World3D, type HudInfo } from '@/components/three/World3D';
import { PlankButton } from '@/components/ui/Wood';
import { useExplore } from '@/components/useExplore';
import { usePhotoMode } from '@/components/usePhotoMode';
import { ensureHybrid } from '@/components/world/hybridAssets';
import { sitesWanted } from '@/game/arch';
import {
  openBuild,
  pickIndex,
  pickItem,
  pickTool,
  previewBuild,
  stepGroup,
  stepItem,
  turn,
  type BuildMode,
} from '@/game/farm/buildMode';
import { itemsIn } from '@/game/farm/catalog';
import { farmLink } from '@/game/farm/farm';
import type { GameAction } from '@/game/game';
import type { PadCommand, PadMode } from '@/game/gamepad';
import { nextGoal, seekSpecies } from '@/game/guide';
import { stepTab, type JournalTab } from '@/game/journal';
import { isAdult } from '@/game/nest';
import { actionFor } from '@/game/simActions';
import { LEGEND } from '@/game/species';
import type { Species } from '@/game/types';
import type { CameraMode } from '@/game/world3d/camera';
import { cycleCamera, zoomCamera } from '@/game/world3d/cameraView';
import type { Vec2 } from '@/game/world3d/geometry';
import { grownPlot } from '@/game/world3d/landmarks';
import { look, turnLook } from '@/game/world3d/lookAround';
import type { SimEvent } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';
import { debugApi } from '@/hooks/debugApi';
import { clickFocused, moveFocus } from '@/hooks/padFocus';
import { useCameraControls } from '@/hooks/useCameraControls';
import { useDinoGame } from '@/hooks/useDinoGame';
import { useGamepad } from '@/hooks/useGamepad';
import { useLearned } from '@/hooks/useLearned';
import { setControls, useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

const Scene = memo(World3D);

const NO_HUD: HudInfo = {
  prompt: null,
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
];

/**
 * Keys of build mode: B opens and closes it, Tab changes the tab, 1…9 pick on the tab,
 * Z/C flip, Q turns, X removes, M moves, Esc closes.
 */
function useBuildKeys(
  enabled: boolean,
  building: boolean,
  setBuild: (update: (mode: BuildMode | null) => BuildMode | null) => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const change = (f: (mode: BuildMode) => BuildMode) => {
        setBuild((mode) => (mode ? f(mode) : mode));
      };
      if (e.code === 'KeyB') {
        setBuild((mode) => (mode ? null : openBuild()));
      } else if (e.code === 'Escape') {
        setBuild(() => null);
      } else if (e.code === 'KeyQ') {
        change(turn);
      } else if (e.code === 'KeyX') {
        change((mode) => pickTool(mode, 'remove'));
      } else if (e.code === 'KeyM') {
        change((mode) => pickTool(mode, 'move'));
      } else if (e.code === 'Tab') {
        // Without build mode Tab moves between buttons as usual.
        if (!building) return;
        const step = e.shiftKey ? -1 : 1;
        change((mode) => stepGroup(mode, step));
      } else if (e.code === 'KeyZ' || e.code === 'KeyC') {
        const step = e.code === 'KeyC' ? 1 : -1;
        change((mode) => stepItem(mode, step));
      } else {
        const index = DIGITS.indexOf(e.code);
        if (index < 0) return;
        change((mode) => pickIndex(mode, index));
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [enabled, building, setBuild]);
}

/** Speed checks: `?uiOff=nav,notes,top,right` hides those parts of the interface. */
const UI_OFF = (new URLSearchParams(window.location.search).get('uiOff') ?? '')
  .split(',')
  .filter(Boolean)
  .map((p) => `off-${p}`)
  .join(' ');

/**
 * Z hides the whole interface (to look at the valley or take a picture) and brings it back.
 * In build mode Z still steps through the things to build.
 */
function useBareKey(enabled: boolean) {
  // ?bare opens the game with the interface hidden (pictures, speed checks).
  const [bare, setBare] = useState(() => new URLSearchParams(window.location.search).has('bare'));
  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.code !== 'KeyZ' || e.ctrlKey || e.metaKey || e.altKey) return;
      setBare((b) => !b);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [enabled]);
  return bare;
}

const CAMERA_NAME = {
  normal: 'ui.camera.normal',
  close: 'ui.camera.close',
  high: 'ui.camera.high',
  first: 'ui.camera.first',
} as const satisfies Record<CameraMode, TextKey>;

/** A solved lock or wires puzzle in the forest closes by itself after a short look. */
export const FIELD_CLOSE_MS = 3000;
function useAutoCloseField(solved: boolean, dispatch: (action: GameAction) => void) {
  useEffect(() => {
    if (!solved) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'closeField' });
    }, FIELD_CLOSE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [solved, dispatch]);
}

/** R climbs on a farm dinosaur and off again (not while building). */
function useMapKey(enabled: boolean, open: (v: boolean) => void, code = 'KeyM') {
  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.code !== code) return;
      e.preventDefault();
      open(true);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [enabled, open, code]);
}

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
  const [bag, setBag] = useState(false);
  // In the museum: the pedestal whose skeleton is being put together.
  const [stand, setStand] = useState<Species | null>(null);
  const [journalTab, setJournalTab] = useState<JournalTab>('bag');
  const [bigMap, setBigMap] = useState(false);
  const closeMap = useCallback(() => {
    setBigMap(false);
  }, []);
  const closeBag = useCallback(() => {
    setBag(false);
  }, []);
  const world = useMemo(() => createWorld(state.worldSeed), [state.worldSeed]);
  const grow = state.farm.grow;
  const plot = useMemo(() => grownPlot(world.landmarks.farm, grow), [world, grow]);
  const inForest = state.screen === 'forest';
  // In the museum the valley waits (not drawn), and its keys and signs are put away.
  const inMuseum = inForest && state.arch.museum.inside;
  const outside = inForest && !inMuseum;
  // In and out of the museum by just walking through its front door.
  const onMuseum = useCallback(() => {
    dispatch({ type: 'enterMuseum' });
  }, [dispatch]);
  const onLeaveMuseum = useCallback(
    (seconds: number, hero?: { x: number; z: number; angle: number }) => {
      const sim = simRef.current;
      // The valley's time went on while the hero was inside; out through the vestibule the
      // hero goes on from the same spot.
      if (sim)
        simRef.current = {
          ...sim,
          time: sim.time + seconds,
          hero: hero ? { ...sim.hero, ...hero } : sim.hero,
        };
      setStand(null);
      dispatch({ type: 'leaveMuseum' });
    },
    [dispatch, simRef],
  );
  const goal = useMemo(() => nextGoal(state), [state]);
  // The kind the stones told about comes first, until it is in the Dinopedia.
  const seek = useMemo(
    () =>
      state.hint && (state.dinopedia[state.hint] ?? []).length === 0
        ? state.hint
        : seekSpecies(state),
    [state],
  );
  const campStates = state.poachers.camps;
  const freed = useMemo(() => campStates.flatMap((c, i) => (c.freed ? [i] : [])), [campStates]);
  const stolen = useMemo(
    () => campStates.flatMap((c, i) => (!c.freed && c.captives.some((x) => x.stolen) ? [i] : [])),
    [campStates],
  );
  // Tests of other things skip the cards and the show (`__dino.noShows`).
  const noShows = debugApi.noShows === true;
  // The lab's hybrids in their own bodies: made (or read back) as soon as they exist.
  const hybrids = state.lab.hybrids;
  useEffect(() => {
    for (const h of hybrids) ensureHybrid(h.body, h.parts);
  }, [hybrids]);
  // A kind seen for the first time gets its big card (and hops in front of the hero).
  const newKind = state.newKinds[0] ?? null;
  const seenNewKind = useCallback(() => {
    dispatch({ type: 'seenNewKind' });
  }, [dispatch]);
  useEffect(() => {
    if (!newKind) return;
    const h = 'hybrid' in newKind ? state.lab.hybrids.find((x) => x.id === newKind.hybrid) : null;
    const species = 'species' in newKind ? newKind.species : h?.body;
    if (species && inForest) {
      frameState.newKind = {
        species,
        color: 'species' in newKind ? newKind.color : 'normal',
        since: performance.now() / 1000,
        ...(h ? { parts: h.parts } : {}),
      };
    }
    // Only a new card starts a new hop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newKind]);
  // The freed Dark Town: first a show over it (fireworks, the freed walk out), then the trophies.
  const finale = state.poachers.finale;
  const [finaleCard, setFinaleCard] = useState(false);
  const lastDinos = state.dinos;
  useEffect(() => {
    if (!finale) {
      frameState.show = null;
      return;
    }
    const freed = lastDinos.slice(-4).map((d) => d.species);
    const parade = [LEGEND, ...freed.filter((x) => x !== LEGEND)].slice(0, 4);
    frameState.show = { since: performance.now() / 1000, parade };
    const timer = window.setTimeout(() => {
      setFinaleCard(true);
    }, FINALE_SECONDS * 1000);
    return () => {
      window.clearTimeout(timer);
    };
    // The show starts once, when the town is freed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finale]);
  const skipShow = useCallback(() => {
    setFinaleCard(true);
  }, []);
  const showing = finale && !finaleCard && !noShows;
  useEffect(() => {
    if (!showing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') skipShow();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [showing, skipShow]);
  useEffect(() => {
    if (noShows && newKind) dispatch({ type: 'seenNewKind' });
  }, [noShows, newKind, dispatch]);
  const kindCard = newKind !== null && state.field === null && !finale && !noShows;
  // A puzzle out in the world (a cage, a safe), a new kind's card or the trophy screen covers
  // the forest.
  const overlay =
    bag ||
    bigMap ||
    state.field !== null ||
    finale ||
    state.farmMenu !== null ||
    kindCard ||
    (inMuseum && stand !== null);
  // Their keys stay with them: B and R do nothing behind a cage's lock.
  useBuildKeys(outside && !overlay, build !== null, setBuild);
  useRideKey(outside && build === null && !overlay, dispatch);
  const bare = useBareKey(outside && build === null && !overlay);
  // In the museum too: the same views and looking around as in the valley.
  const camera = useCameraControls(inForest && !overlay);
  useMapKey(outside && !overlay && build === null, setBigMap);
  // J opens the journal (the backpack, the books, the Dinopedia...), on the farm too.
  useMapKey(!overlay && build === null, setBag, 'KeyJ');
  useExplore(inForest, world, simRef, state, dispatch);
  // Dig sites: a new one opens as soon as one is finished (spots are worked out once).
  const digsOpen = state.arch.sites.length;
  useEffect(() => {
    if (digsOpen < sitesWanted(state.arch)) dispatch({ type: 'fillDigs', spots: world.digSpots() });
  }, [digsOpen, state.arch, world, dispatch]);
  const photo = usePhotoMode(outside && !overlay && build === null, dispatch);
  const photoPress = useRef(photo);
  useEffect(() => {
    photoPress.current = photo;
  }, [photo]);
  useAutoCloseField(state.field?.puzzle.solved ?? false, dispatch);
  const riding = state.dinos.find((d) => d.id === state.riding) ?? null;

  // The gamepad: walking goes to the 3D world, buttons for building, riding and menus come here.
  const puzzleOpen = useRef(false);
  useEffect(() => {
    puzzleOpen.current = state.puzzle !== null;
  }, [state.puzzle]);
  const fieldOpen = useRef(false);
  useEffect(() => {
    fieldOpen.current = state.field !== null || state.poachers.finale;
  }, [state.field, state.poachers.finale]);
  const menuOpen = useRef(false);
  useEffect(() => {
    menuOpen.current = state.farmMenu !== null;
  }, [state.farmMenu]);
  const standOpen = useRef(false);
  useEffect(() => {
    standOpen.current = stand !== null;
  }, [stand]);
  const bagOpen = useRef(false);
  useEffect(() => {
    bagOpen.current = bag;
  }, [bag]);
  const mapOpen = useRef(false);
  useEffect(() => {
    mapOpen.current = bigMap;
  }, [bigMap]);
  const kindOpen = useRef(false);
  useEffect(() => {
    kindOpen.current = kindCard;
  }, [kindCard]);
  const showOpen = useRef(false);
  useEffect(() => {
    showOpen.current = showing;
  }, [showing]);
  const padMode: PadMode = !inForest || overlay ? 'menu' : build ? 'build' : 'walk';
  const onPad = useCallback(
    (c: PadCommand) => {
      switch (c.type) {
        case 'build':
          setBuild((mode) => (mode ? null : openBuild()));
          break;
        case 'closeBuild':
          setBuild(() => null);
          break;
        case 'ride':
          dispatch({ type: 'ride' });
          break;
        case 'rotate':
          setBuild((mode) => (mode ? turn(mode) : mode));
          break;
        case 'remove':
          setBuild((mode) => (mode ? pickTool(mode, 'remove') : mode));
          break;
        case 'move':
          setBuild((mode) => (mode ? pickTool(mode, 'move') : mode));
          break;
        case 'flip':
          setBuild((mode) => (mode ? stepItem(mode, c.step) : mode));
          break;
        case 'group':
          setBuild((mode) => (mode ? stepGroup(mode, c.step) : mode));
          break;
        case 'focus':
          moveFocus(c.direction);
          break;
        case 'click':
          clickFocused();
          break;
        case 'camera':
          cycleCamera();
          break;
        case 'zoom':
          zoomCamera(c.step);
          break;
        case 'look':
          turnLook(look, c.dx, c.dy);
          break;
        case 'bag':
          setBag(true);
          break;
        case 'tab':
          if (bagOpen.current) setJournalTab((tab) => stepTab(tab, c.step));
          break;
        case 'photo':
          photoPress.current.press();
          break;
        case 'map':
          setBigMap(true);
          break;
        case 'mapClose':
          setBigMap(false);
          break;
        case 'photoOff':
          photoPress.current.cancel();
          break;
        case 'back':
          if (bagOpen.current) {
            setBag(false);
            break;
          }
          if (standOpen.current) {
            setStand(null);
            break;
          }
          if (mapOpen.current) {
            setBigMap(false);
            break;
          }
          if (kindOpen.current) {
            dispatch({ type: 'seenNewKind' });
            break;
          }
          if (showOpen.current) {
            setFinaleCard(true);
            break;
          }
          dispatch(
            menuOpen.current
              ? { type: 'farmMenu', menu: null }
              : fieldOpen.current
                ? { type: 'closeField' }
                : puzzleOpen.current
                  ? { type: 'closePuzzle' }
                  : { type: 'leaveCity' },
          );
          break;
      }
    },
    [dispatch],
  );
  const pad = useGamepad(padMode, onPad);
  // `?bot`: the playthrough robot plays this very game (only while developing).
  const seed = state.worldSeed;
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('bot')) return;
    const speed = Number(params.get('speed') ?? '4') || 4;
    void import('@/dev/liveBot').then((m) => m.startLiveBot(seed, speed));
  }, [seed]);
  // `?bench`: the speed bench walks the measured scenes by itself (dev and test builds).
  useEffect(() => {
    if (!import.meta.env.DEV && !import.meta.env.VITE_DEBUG_API) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('bench')) return;
    const name = params.get('name') ?? 'bench';
    void import('@/dev/bench').then((m) => m.runBench(params.get('bench') ?? '', name));
  }, []);
  const { help, setHelp } = useLearned(inForest && !overlay);

  // The farm for the 3D loop: walls, things to use, and what B would build.
  const farmRef = useRef<FarmLive | null>(null);
  const dinoPos = useRef(new Map<number, Vec2>());
  useEffect(() => {
    farmRef.current = {
      state,
      link: farmLink(state, plot),
      plot,
      build: inForest ? build : null,
      dinoPos: dinoPos.current,
    };
  }, [state, plot, build, inForest]);
  const onBuildPress = useCallback(
    (hero: { x: number; z: number; angle: number }) => {
      const live = farmRef.current;
      if (!live?.build) return;
      const preview = previewBuild(live.state, plot, live.build, hero);
      if (!preview.ok) {
        dispatch({ type: 'note', message: preview.text });
      } else if (preview.target && live.build.kind === 'move') {
        const { id, rot } = preview.target;
        setBuild((mode) => (mode ? { ...mode, carry: id, rot } : mode));
      } else if (preview.target) {
        dispatch({ type: 'demolish', id: preview.target.id });
      } else if (preview.carry && preview.spot) {
        const { i, j, rot } = preview.spot;
        dispatch({
          type: 'relocate',
          id: preview.carry.id,
          i,
          j,
          rot,
          hero: { x: hero.x, z: hero.z },
        });
        setBuild((mode) => (mode ? { ...mode, carry: null } : mode));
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
      ...(d.hybrid ? { hybrid: d.hybrid } : {}),
    })),
  );
  const { buildings } = state.farm;
  const eggs = state.eggs.length;
  const ridingId = state.riding;
  const buddyId = state.buddy;
  const { outfit } = state;
  const farmScene = useMemo<FarmSceneData>(() => {
    const dinos = JSON.parse(dinoJson) as FarmDinoInfo[];
    return {
      plot,
      buildings,
      eggs,
      dinos,
      riding: dinos.find((d) => d.id === ridingId) ?? null,
      buddy: dinos.find((d) => d.id === buddyId) ?? null,
      outfit,
    };
  }, [plot, buildings, eggs, dinoJson, ridingId, buddyId, outfit]);
  const campJson = JSON.stringify({
    camps: state.poachers.camps,
    won: state.poachers.won,
  });
  const campScene = useMemo(() => JSON.parse(campJson) as CampScene, [campJson]);
  const onEvents = useCallback(
    (events: SimEvent[]) => {
      for (const e of events) dispatch(actionFor(e));
    },
    [dispatch],
  );
  const { t } = useText();
  useEffect(() => {
    setControls(pad.connected ? 'pad' : 'keys');
  }, [pad.connected]);
  const newGame = () => {
    if (window.confirm(t('ui.newGameConfirm'))) restart();
  };

  return (
    <main className={`game ${pad.connected ? 'pad-mode' : ''} ${bare ? 'bare' : ''} ${UI_OFF}`}>
      {bare && (
        <p className="bare-hint">
          <KeyText text={t('ui.bare.hint')} />
        </p>
      )}
      <Scene
        key={state.worldSeed}
        world={world}
        simRef={simRef}
        initialSim={initialSim}
        getGear={getGear}
        active={outside && !overlay}
        paused={inMuseum}
        onMuseum={onMuseum}
        onEvents={onEvents}
        onHud={setHud}
        farm={farmScene}
        camps={campScene}
        digs={state.arch.sites}
        farmRef={farmRef}
        build={inForest ? build : null}
        onBuildPress={onBuildPress}
        readPad={pad.read}
        onPhoto={photo.onPhoto}
      />
      {outside && <ScreenFeel />}
      {inForest && (
        <MuseumView
          state={state}
          dispatch={dispatch}
          inside={inMuseum}
          readPad={pad.read}
          active={!overlay}
          stand={stand}
          onStand={setStand}
          onLeave={onLeaveMuseum}
        />
      )}

      <div className="hud-top w-wood w-nailed">
        <h1>DinoWorld</h1>
        <Inventory
          {...state}
          onOpen={() => {
            setBag(true);
          }}
        />
        <PadBadge />
        {outside && (
          <PlankButton
            round
            className="help-button"
            aria-expanded={help}
            aria-label={t('ui.help.open')}
            title={t('ui.help.open')}
            onClick={() => {
              setHelp((v) => !v);
            }}
          >
            ❓<span className="w-key help-key">H</span>
          </PlankButton>
        )}
        <Settings onNewGame={newGame} />
      </div>
      {bag && (
        <Journal
          state={state}
          pad={pad.connected}
          tab={journalTab}
          onTab={setJournalTab}
          onClose={closeBag}
          onDeletePhoto={(id) => {
            dispatch({ type: 'deletePhoto', id });
          }}
        />
      )}
      {bigMap && inForest && (
        <BigMap
          world={world}
          simRef={simRef}
          explored={state.explored}
          exploredFar={state.exploredFar}
          mapSeen={state.mapSeen}
          marks={state.marks}
          freed={freed}
          stolen={stolen}
          seek={seek}
          flasks={state.flasks}
          diary={state.diary}
          places={state.solvedPlaces}
          digs={state.arch.sites}
          track={state.track}
          sniff={state.sniff}
          onAddMark={(at, icon) => {
            dispatch({ type: 'addMark', at, icon });
          }}
          onRemoveMark={(id) => {
            dispatch({ type: 'removeMark', id });
          }}
          onClose={closeMap}
        />
      )}
      <Notes
        message={state.message}
        inWindow={!inForest || overlay}
        keys={inForest && !overlay}
        pad={pad.connected}
      />
      <PadNote />
      {inForest && <GpuNote />}
      {photo.on && (
        <div className="photo-frame" aria-hidden="true">
          <span className="photo-corner tl" />
          <span className="photo-corner tr" />
          <span className="photo-corner bl" />
          <span className="photo-corner br" />
          <span className="photo-aim" />
          <p className="photo-hint">
            <KeyText text={t(pad.connected ? 'ui.photo.hintPad' : 'ui.photo.hint')} />
          </p>
        </div>
      )}
      {photo.flash > 0 && <div key={photo.flash} className="photo-flash" aria-hidden="true" />}
      {outside && !overlay && camera.view.mode === 'first' && (
        <div className="crosshair" aria-hidden="true" />
      )}
      {inForest && camera.hint && (
        <p className="camera-hint" data-mode={camera.view.mode}>
          {t(CAMERA_NAME[camera.view.mode])}
        </p>
      )}

      {outside && (
        <>
          <Hud
            hud={hud}
            stars={state.farm.stars}
            building={build !== null}
            riding={riding?.species ?? null}
            raid={state.poachers.raid !== null}
            pad={pad.connected}
            goal={goal}
            help={help}
            onHelpClose={() => {
              setHelp(false);
            }}
          />
          {build && (
            <BuildBar
              mode={build}
              stars={state.farm.stars}
              status={hud.build}
              pad={pad.connected}
              onSelect={(kind) => {
                setBuild((mode) => {
                  const base = mode ?? openBuild();
                  return kind === 'remove' || kind === 'move'
                    ? pickTool(base, kind)
                    : pickItem(base, kind);
                });
              }}
              onGroup={(group) => {
                setBuild((mode) => {
                  const base = mode ?? openBuild();
                  const first = itemsIn(group)[0];
                  return first ? pickItem(base, first.kind) : base;
                });
              }}
            />
          )}
          <Navigator
            key={state.worldSeed}
            world={world}
            simRef={simRef}
            freed={freed}
            stolen={stolen}
            seek={seek}
            flasks={state.flasks}
            diary={state.diary}
            places={state.solvedPlaces}
            digs={state.arch.sites}
            track={state.track}
            sniff={state.sniff}
            marks={state.marks}
            keys={!overlay}
          />
        </>
      )}

      {inForest && state.field && (
        <FieldPuzzle
          field={state.field}
          onMove={(index) => {
            dispatch({ type: 'fieldMove', index });
          }}
          onClose={() => {
            dispatch({ type: 'closeField' });
          }}
        />
      )}
      {inForest && state.farmMenu && !state.field && (
        <FarmMenu
          menu={state.farmMenu}
          state={state}
          dispatch={dispatch}
          onBuild={(kind) => {
            setBuild(pickItem(openBuild(), kind));
          }}
        />
      )}
      {showing && !state.field && (
        <div className="finale-show">
          <p>{t('ui.finale.show')}</p>
          <button type="button" onClick={skipShow}>
            {t('ui.finale.skip')}
          </button>
        </div>
      )}
      {kindCard && <NewKindCard kind={newKind} state={state} onClose={seenNewKind} />}
      {finale && (finaleCard || noShows) && !state.field && (
        <Finale
          state={state}
          onClose={() => {
            setFinaleCard(false);
            dispatch({ type: 'closeFinale' });
          }}
        />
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
