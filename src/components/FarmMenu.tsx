import { useEffect } from 'react';

import { noBuddyReason } from '@/game/buddy';
import { penFor, PEN_CAPACITY, type FarmKind } from '@/game/farm/catalog';
import { feederFood, moveTargets, penNumber } from '@/game/farm/farm';
import { canRide, noRideReason, type GameAction } from '@/game/game';
import { hybridOf } from '@/game/lab';
import { SPECIES } from '@/game/species';
import type { Dino, FarmMenu as Menu, GameState } from '@/game/types';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { DinoLine, FarmPanel, MoveButtons } from './FarmPanel';
import { Pages } from './ui/Pages';

interface FarmMenuProps {
  menu: Menu;
  state: GameState;
  dispatch: (action: GameAction) => void;
  /** Close the menu and hold this building in build mode. */
  onBuild: (kind: FarmKind) => void;
}

const NO_BUDDY = {
  water: 'ui.dino.noBuddy.water',
  big: 'ui.dino.noBuddy.big',
  pen: 'ui.dino.noBuddy.pen',
} as const satisfies Record<NonNullable<ReturnType<typeof noBuddyReason>>, TextKey>;

const NO_RIDE = {
  species: 'ui.dino.noRide.species',
  young: 'ui.dino.noRide.young',
  pen: 'ui.dino.noRide.pen',
} as const satisfies Record<NonNullable<ReturnType<typeof noRideReason>>, TextKey>;

/** A farm dinosaur's card: how it lives, ride it, move it to another pen. */
function DinoCard({
  id,
  state,
  dispatch,
}: { id: number } & Omit<FarmMenuProps, 'menu' | 'onBuild'>) {
  const { t, dict } = useText();
  const dino = state.dinos.find((d) => d.id === id);
  const pen = state.farm.buildings.find((b) => b.id === dino?.pen);
  if (!dino || !pen) return null;
  const info = SPECIES[dino.species];
  const name = hybridOf(state, dino)?.name ?? dict.species[dino.species].name;
  const riding = state.riding === dino.id;
  const friends = state.dinos.filter((d) => d.pen === pen.id && d.id !== dino.id);
  return (
    <>
      <h2>
        <span className="big">{info.emoji}</span> {name}
      </h2>
      <p className="about">
        {t('ui.dino.lives', { item: pen.kind, n: penNumber(state.farm.buildings, pen) })}
        {friends.length > 0 && ` · ${friends.map((d) => SPECIES[d.species].emoji).join('')}`}
      </p>
      <ul className="dino-card">
        <DinoLine dino={dino} state={state} />
      </ul>
      {!canRide(dino) && (
        <p className="about no-ride">{t(NO_RIDE[noRideReason(dino) ?? 'species'])}</p>
      )}
      {canRide(dino) && (
        <div className="row">
          <button
            type="button"
            className="ride"
            onClick={() => {
              dispatch({ type: 'ride', id: dino.id });
              dispatch({ type: 'farmMenu', menu: null });
            }}
          >
            {t(riding ? 'ui.dino.rideOff' : 'ui.dino.ride')}
          </button>
        </div>
      )}
      <BuddyButtons dino={dino} state={state} dispatch={dispatch} />
      <h3>{t('ui.dino.moveTo')}</h3>
      {moveTargets(state, dino).length > 0 ? (
        <>
          <MoveButtons dino={dino} state={state} dispatch={dispatch} />
          <p className="about">{t('ui.dino.why')}</p>
        </>
      ) : (
        <p className="about">
          {t('ui.dino.noRoom', { item: penFor(dino.species), cap: PEN_CAPACITY })}
        </p>
      )}
    </>
  );
}

/** Take it along (a small one), bring it back, feed it on the way. */
function BuddyButtons({
  dino,
  state,
  dispatch,
}: { dino: Dino } & Omit<FarmMenuProps, 'menu' | 'onBuild'>) {
  const { t } = useText();
  const along = state.buddy === dino.id;
  const why = noBuddyReason(dino);
  const pen = state.farm.buildings.find((b) => b.id === dino.pen);
  const food = pen && feederFood(pen.kind) === 'veg' ? '🥕' : '🍖';
  if (why && !along) return <p className="about no-ride">{t(NO_BUDDY[why])}</p>;
  return (
    <>
      {along && <p className="about">{t('ui.dino.buddyNow')}</p>}
      <div className="row">
        <button
          type="button"
          className="buddy"
          onClick={() => {
            dispatch({ type: 'buddy', id: dino.id });
            dispatch({ type: 'farmMenu', menu: null });
          }}
        >
          {t(along ? 'ui.dino.buddyOff' : 'ui.dino.buddy')}
        </button>
        {along && (
          <button
            type="button"
            className="feed-buddy"
            onClick={() => {
              dispatch({ type: 'feedBuddy' });
            }}
          >
            {t('ui.dino.feed', { food })}
          </button>
        )}
      </div>
    </>
  );
}

/** What E at the farm board or at a farm dinosaur opens (the forest waits meanwhile). */
export function FarmMenu({ menu, state, dispatch, onBuild }: FarmMenuProps) {
  const { t } = useText();
  const close = () => {
    dispatch({ type: 'farmMenu', menu: null });
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      e.preventDefault();
      dispatch({ type: 'farmMenu', menu: null });
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [dispatch]);
  return (
    <div className="overlay farm-menu">
      <div className="panel">
        {menu.kind === 'board' ? (
          <>
            <h2>{t('ui.farmMenu.board')}</h2>
            <Pages column={340}>
              <FarmPanel
                state={state}
                dispatch={dispatch}
                onBuild={(kind) => {
                  dispatch({ type: 'farmMenu', menu: null });
                  onBuild(kind);
                }}
              />
            </Pages>
          </>
        ) : (
          <DinoCard id={menu.id} state={state} dispatch={dispatch} />
        )}
        <div className="row">
          <button type="button" className="close" onClick={close}>
            {t('ui.farmMenu.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
