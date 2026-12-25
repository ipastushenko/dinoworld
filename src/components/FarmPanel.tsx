import {
  BABIES_PER_PEN,
  isPen,
  ITEM,
  PEN_CAPACITY,
  penFor,
  type FarmKind,
} from '@/game/farm/catalog';
import {
  alertEmoji,
  babyRoom,
  farmStats,
  happiness,
  homeText,
  MAX_STARS,
  moodEmoji,
  moveTargets,
  nextStarGoals,
  type GoalLine,
  penAlerts,
  penNumber,
  STAR_GOALS,
  type PenAlert,
} from '@/game/farm/farm';
import { BREED_SECONDS, rolesOf, WORK_HAPPY } from '@/game/farm/jobs';
import type { FarmBuilding } from '@/game/farm/layout';
import type { GameAction } from '@/game/game';
import { habitatText, missingSpecies } from '@/game/guide';
import { hybridOf } from '@/game/lab';
import { isAdult } from '@/game/nest';
import { farmGuard } from '@/game/poachers';
import { COLOR_INFO, SPECIES } from '@/game/species';
import type { Dino, GameState } from '@/game/types';
import { useText } from '@/i18n/lang';
import { msg, type Msg, type TextKey } from '@/i18n/msg';

import { KeyText } from './KeyText';
import { Trophies } from './Trophies';

function jobStatus(dino: Dino, score: number): Msg {
  if (!isAdult(dino)) return msg('ui.job.baby');
  if (dino.pen === null) return msg('ui.job.homeless');
  if (score < WORK_HAPPY) return msg('ui.job.sad', { n: WORK_HAPPY });
  return dino.made > 0 ? msg('ui.job.made', { n: dino.made }) : msg('ui.job.working');
}

/** Why a dinosaur has no pen: none of its kind yet, or (for a baby) too many babies in it. */
function homelessText(dino: Dino, state: GameState): Msg {
  const item = penFor(dino.species);
  if (!isAdult(dino) && state.farm.buildings.some((b) => b.kind === item)) {
    return msg('ui.farm.babyRoom', { n: BABIES_PER_PEN, item });
  }
  return msg('ui.farm.homeless', { home: homeText(dino, state.farm) });
}

/** Buttons that move a dinosaur to another pen of its kind with a free place. */
export function MoveButtons({
  dino,
  state,
  dispatch,
}: {
  dino: Dino;
  state: GameState;
  dispatch: (action: GameAction) => void;
}) {
  const { t } = useText();
  const targets = moveTargets(state, dino);
  if (targets.length === 0) return null;
  return (
    <span className="move-dino">
      {targets.map((pen) => {
        const living = state.dinos.filter((d) => d.pen === pen.id);
        return (
          <button
            key={pen.id}
            type="button"
            className="move-to"
            data-pen={pen.id}
            onClick={() => {
              dispatch({ type: 'moveDino', id: dino.id, pen: pen.id });
            }}
          >
            🔁{' '}
            {t('ui.dino.penTo', {
              item: pen.kind,
              n: penNumber(state.farm.buildings, pen),
              living: living.length,
              cap: PEN_CAPACITY,
              who: living.map((d) => SPECIES[d.species].emoji).join(''),
            })}
          </button>
        );
      })}
    </span>
  );
}

export function DinoLine({
  dino,
  state,
  dispatch,
}: {
  dino: Dino;
  state: GameState;
  dispatch?: (action: GameAction) => void;
}) {
  const { t, rt, dict } = useText();
  const info = SPECIES[dino.species];
  const h = happiness(dino, state.farm, state.dinos);
  const housed = dino.pen !== null;
  const needs = (
    [
      h.fed ? null : 'ui.need.food',
      h.water ? null : 'ui.need.water',
      h.play ? null : 'ui.need.play',
      h.friend ? null : 'ui.need.friend',
      h.beauty > 0 ? null : 'ui.need.beauty',
    ] satisfies (TextKey | null)[]
  ).filter((k) => k !== null);
  const fullness = Math.round(dino.fullness * 100);
  return (
    <li className="farm-dino">
      <span className="big">
        {info.emoji}
        {dino.hybrid && SPECIES[dino.hybrid.parts].emoji}
      </span>
      <span>
        <strong>
          {hybridOf(state, dino)?.name ?? dict.species[dino.species].name}
          {isAdult(dino) ? '' : ` ${t('ui.farm.baby')}`}
        </strong>
        {dino.color !== 'normal' && ` ${COLOR_INFO[dino.color].emoji}`}
        {housed ? (
          <>
            {' '}
            {t('ui.farm.happy', { mood: moodEmoji(h.score, h.fed), n: h.score })}
            <span className="fullness" aria-label={t('ui.farm.fullness', { n: fullness })}>
              <span style={{ width: `${fullness}%` }} />
            </span>
            {state.riding === dino.id && ` · ${t('ui.farm.riding')}`}
            {needs.length > 0 && (
              <small className="needs">{needs.map((k) => t(k)).join(' · ')}</small>
            )}
          </>
        ) : (
          <small className="needs">
            {' '}
            <KeyText text={rt(homelessText(dino, state))} />
          </small>
        )}
        {rolesOf(dino).map((job) => (
          <small key={job} className="job">
            {t('ui.farm.job', { job, status: jobStatus(dino, h.score) })}
          </small>
        ))}
        {dispatch && housed && <MoveButtons dino={dino} state={state} dispatch={dispatch} />}
      </span>
    </li>
  );
}

const ALERT_KEY = {
  food: 'ui.alert.food',
  water: 'ui.alert.water',
  sad: 'ui.alert.sad',
  room: 'ui.alert.room',
} as const satisfies Record<PenAlert, TextKey>;

/** Everything on the farm that needs the child now, pen by pen. */
function HelpList({
  state,
  pens,
  onBuild,
}: {
  state: GameState;
  pens: FarmBuilding[];
  onBuild: ((kind: FarmKind) => void) | undefined;
}) {
  const { t } = useText();
  const thirsty = pens.some((pen) => penAlerts(state, pen).includes('water'));
  const homeless = state.dinos.filter((d) => d.pen === null).length;
  const lines = pens.flatMap((pen) =>
    penAlerts(state, pen).map((alert) => ({
      key: `${pen.id}-${alert}`,
      text: t(ALERT_KEY[alert], {
        item: pen.kind,
        n: penNumber(state.farm.buildings, pen),
        food: alertEmoji('food', pen),
      }),
    })),
  );
  if (homeless > 0) {
    lines.push({ key: 'homeless', text: t('ui.alert.homeless', { n: homeless }) });
  }
  if (pens.length === 0) return null;
  return lines.length === 0 ? (
    <p className="farm-help ok">{t('ui.farm.allGood')}</p>
  ) : (
    <div className="farm-help">
      <h3>{t('ui.farm.help')}</h3>
      <ul>
        {lines.map((l) => (
          <li key={l.key}>{l.text}</li>
        ))}
      </ul>
      {thirsty && onBuild && (
        <button
          type="button"
          className="help-build"
          onClick={() => {
            onBuild('trough');
          }}
        >
          {t('ui.farm.buildTrough')}
        </button>
      )}
    </div>
  );
}

/** Big and short on top: what is still missing for the next star, as pictures with numbers. */
function GoalsLeft({ goals }: { goals: GoalLine[] }) {
  const { t } = useText();
  const left = goals.filter((g) => !g.done && g.have !== undefined && g.need !== undefined);
  return (
    <>
      {left.map((g) => (
        <span key={g.text.key} className="goal-chip" title={t(g.text)}>
          {g.icon} {(g.need ?? 0) - (g.have ?? 0)}
        </span>
      ))}
    </>
  );
}

export function FarmPanel({
  state,
  dispatch,
  onBuild,
}: {
  state: GameState;
  dispatch: (action: GameAction) => void;
  /** Close the panel and hold this building in build mode. */
  onBuild?: (kind: FarmKind) => void;
}) {
  const { t, rt, dict } = useText();
  const stats = farmStats(state);
  const { stars } = state.farm;
  const goals = nextStarGoals(stats, stars, state.poachers.won);
  const goalSpecies = STAR_GOALS.find((g) => g.stars === stars + 1)?.need.species;
  // Many pens: the ones where all is well fold into their title line (open them to see who
  // lives there); the ones that need help stay open.
  const pens = state.farm.buildings.filter((b) => isPen(b.kind));
  const fold = pens.length > 3;
  const waiting = state.dinos.filter((d) => d.pen === null);
  const kassa = state.farm.buildings.find((b) => b.kind === 'kassa');
  return (
    <div className="farm-panel">
      <p className="farm-stars-big">
        {'⭐'.repeat(stars)}
        {'☆'.repeat(MAX_STARS - stars)}
      </p>
      {goals.length > 0 ? (
        <div className="goals">
          <h3 className="goals-left">
            <span>
              {t(stars + 1 === MAX_STARS ? 'ui.farm.dreamStar' : 'ui.farm.nextStar', {
                stars: stars + 1,
              })}
            </span>
            <GoalsLeft goals={goals} />
          </h3>
          <ul className="goal-bars">
            {goals.map((g) => (
              <li key={g.text.key} className={g.done ? 'done' : ''}>
                <span className="goal-icon">{g.done ? '✅' : (g.icon ?? '⬜')}</span>
                <span className="goal-body">
                  <span>{t(g.text)}</span>
                  {g.have !== undefined && g.need !== undefined && g.need > 0 && (
                    <span
                      className="goal-bar"
                      role="progressbar"
                      aria-valuenow={Math.min(g.have, g.need)}
                      aria-valuemax={g.need}
                    >
                      <span style={{ width: `${Math.min(100, (g.have / g.need) * 100)}%` }} />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {goals.length > 1 && stats.species < (goalSpecies ?? 0) && (
            <div className="missing">
              <h4>{t('ui.farm.missing')}</h4>
              <ul>
                {missingSpecies(state)
                  .slice(0, 3)
                  .map((s) => (
                    <li key={s}>
                      {SPECIES[s].emoji} <strong>{dict.species[s].name}</strong> —{' '}
                      {t(habitatText(s, state.worldSeed))}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="goals">{t('ui.farm.allStars')}</p>
      )}
      {state.poachers.won && <Trophies state={state} />}
      <p className="visitors">
        {kassa
          ? t('ui.farm.visitors', { n: state.farm.visitors, coins: kassa.stock })
          : stars >= ITEM.kassa.stars
            ? t('ui.farm.buildKassa')
            : t('ui.farm.kassaLocked', { stars: ITEM.kassa.stars })}
      </p>
      {stars >= 1 && !state.poachers.won && (
        <details className="farm-more">
          <summary>
            {t('ui.farm.more')} {farmGuard(state) ? t('ui.farm.guarded') : ''}
          </summary>
          <p className="visitors night">
            {t('ui.farm.night')} {farmGuard(state) ? t('ui.farm.guarded') : ''}
          </p>
        </details>
      )}
      <HelpList state={state} pens={pens} onBuild={onBuild} />
      {pens.length === 0 && (
        <p className="empty">
          <KeyText text={rt('ui.farm.empty')} />
        </p>
      )}
      {pens.map((pen) => {
        const living = state.dinos.filter((d) => d.pen === pen.id);
        const alerts = penAlerts(state, pen);
        return (
          <details
            key={pen.id}
            className={`pen-card ${alerts.length > 0 ? 'alert' : ''}`}
            open={!fold || alerts.length > 0}
          >
            <summary>
              {t('ui.farm.pen', {
                item: pen.kind,
                no: penNumber(state.farm.buildings, pen),
                n: living.length,
                cap: PEN_CAPACITY,
                food: pen.kind === 'penPlants' ? '🥕' : pen.kind === 'penPool' ? '🐟' : '🍖',
                stock: pen.stock,
              })}
              {pen.timer > 0 &&
                ` · ${
                  babyRoom(state.dinos, pen.id)
                    ? t('ui.farm.egg', { pct: Math.round((pen.timer / BREED_SECONDS) * 100) })
                    : t('ui.farm.eggNoRoom')
                }`}
              {fold && ` · ${living.map((d) => SPECIES[d.species].emoji).join('')}`}
              {alerts.length > 0 && (
                <span className="pen-alerts">
                  {' '}
                  {alerts.map((a) => alertEmoji(a, pen)).join(' ')}
                </span>
              )}
            </summary>
            {living.length === 0 ? (
              <p className="empty">{t('ui.farm.penEmpty')}</p>
            ) : (
              <ul>
                {living.map((d) => (
                  <DinoLine key={d.id} dino={d} state={state} dispatch={dispatch} />
                ))}
              </ul>
            )}
          </details>
        );
      })}
      {waiting.length > 0 && (
        <section className="pen-card waiting">
          <h3>{t('ui.farm.waiting')}</h3>
          <ul>
            {waiting.map((d) => (
              <DinoLine key={d.id} dino={d} state={state} />
            ))}
          </ul>
        </section>
      )}
      <p className="about">{t('ui.farm.about')}</p>
    </div>
  );
}
