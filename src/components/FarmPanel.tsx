import { isPen, ITEM, PEN_CAPACITY } from '@/game/farm/catalog';
import {
  farmStats,
  happiness,
  homeText,
  MAX_STARS,
  moodEmoji,
  nextStarGoals,
} from '@/game/farm/farm';
import { BREED_SECONDS, JOBS, WORK_HAPPY } from '@/game/farm/jobs';
import { isAdult } from '@/game/nest';
import { COLOR_INFO, SPECIES } from '@/game/species';
import type { Dino, GameState } from '@/game/types';

function jobStatus(dino: Dino, score: number): string {
  if (!isAdult(dino)) return 'подрастёт — и начнёт работать';
  if (dino.pen === null) return 'будет работать, когда поселится на ферме';
  if (score < WORK_HAPPY) return `не работает: нужно счастье ${WORK_HAPPY}+`;
  return dino.made > 0 ? `работает! Уже принёс: ${dino.made}` : 'работает!';
}

function DinoLine({ dino, state }: { dino: Dino; state: GameState }) {
  const info = SPECIES[dino.species];
  const job = JOBS[dino.species];
  const h = happiness(dino, state.farm, state.dinos);
  const housed = dino.pen !== null;
  const needs = [
    h.fed ? '' : 'голодный — положи еду в кормушку',
    h.water ? '' : 'хочет поилку 💧',
    h.play ? '' : 'хочет поиграть 🎾',
    h.friend ? '' : 'скучает без друга своего вида',
    h.beauty > 0 ? '' : 'рядом нет красоты 🌸',
  ].filter(Boolean);
  return (
    <li className="farm-dino">
      <span className="big">{info.emoji}</span>
      <span>
        <strong>
          {info.name}
          {isAdult(dino) ? '' : ' (малыш)'}
        </strong>
        {dino.color !== 'normal' && ` ${COLOR_INFO[dino.color].emoji}`}
        {housed ? (
          <>
            {' '}
            {moodEmoji(h.score, h.fed)} счастье {h.score}
            <span className="fullness" aria-label={`Сытость ${Math.round(dino.fullness * 100)}%`}>
              <span style={{ width: `${Math.round(dino.fullness * 100)}%` }} />
            </span>
            {state.riding === dino.id && ' · 🏇 ты на нём катаешься'}
            {needs.length > 0 && <small className="needs">{needs.join(' · ')}</small>}
          </>
        ) : (
          <small className="needs"> {homeText(dino, state.farm)} — построй его на ферме (B)</small>
        )}
        <small className="job">
          {job.emoji} {job.name}: {job.about} — {jobStatus(dino, h.score)}
        </small>
      </span>
    </li>
  );
}

export function FarmPanel({ state }: { state: GameState }) {
  const stats = farmStats(state);
  const { stars } = state.farm;
  const goals = nextStarGoals(stats, stars);
  const pens = state.farm.buildings.filter((b) => isPen(b.kind));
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
          <h3>До {stars + 1}-й звезды:</h3>
          <ul>
            {goals.map((g) => (
              <li key={g.text} className={g.done ? 'done' : ''}>
                {g.done ? '✅' : '⬜'} {g.text}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="goals">🏆 У фермы все пять звёзд! Ты настоящий хранитель долины.</p>
      )}
      <p className="visitors">
        {kassa
          ? `🎟️ Посетителей: ${state.farm.visitors} · в кассе 🪙${kassa.stock} — забери у кассы (E)`
          : stars >= ITEM.kassa.stars
            ? '🎟️ Построй кассу — придут посетители и будут платить монеты!'
            : `🎟️ Касса для посетителей откроется на ${ITEM.kassa.stars} ⭐.`}
      </p>
      {pens.length === 0 && (
        <p className="empty">
          На ферме пока пусто. Выйди в лес, подойди к ферме рядом с домом и нажми B — построй загон
          🌿.
        </p>
      )}
      {pens.map((pen) => {
        const living = state.dinos.filter((d) => d.pen === pen.id);
        const item = ITEM[pen.kind];
        return (
          <section key={pen.id} className="pen-card">
            <h3>
              {item.emoji} {item.name} · {living.length}/{PEN_CAPACITY} · кормушка{' '}
              {pen.kind === 'penPlants' ? '🥕' : '🍖'} {pen.stock}
              {pen.timer > 0 &&
                ` · 💕 скоро яйцо ${Math.round((pen.timer / BREED_SECONDS) * 100)}%`}
            </h3>
            {living.length === 0 ? (
              <p className="empty">Пусто. Поймай динозавра — он сам сюда придёт.</p>
            ) : (
              <ul>
                {living.map((d) => (
                  <DinoLine key={d.id} dino={d} state={state} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {waiting.length > 0 && (
        <section className="pen-card waiting">
          <h3>🧺 Ждут свой загон</h3>
          <ul>
            {waiting.map((d) => (
              <DinoLine key={d.id} dino={d} state={state} />
            ))}
          </ul>
        </section>
      )}
      <p className="about">
        Динозавры счастливы, когда сыты, у них есть поилка 💧 и площадка 🎾, друг своего вида и
        красота рядом 🌳🌸. Счастливые взрослые работают, а двое одного вида в загоне иногда
        откладывают яйцо 💕.
      </p>
    </div>
  );
}
