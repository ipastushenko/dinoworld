import { useState } from 'react';

import { PuzzleCells } from '@/components/PuzzleBoard';
import { roleOf } from '@/game/farm/jobs';
import type { GameAction } from '@/game/game';
import { CROSS_COINS, crossProblem, gluedName, hasLab, studyable } from '@/game/lab';
import { SPECIES } from '@/game/species';
import type { GameState, Species } from '@/game/types';
import { useText } from '@/i18n/lang';

interface LabPanelProps {
  state: GameState;
  dispatch: (action: GameAction) => void;
}

function SpeciesSelect({
  value,
  options,
  onChange,
  label,
}: {
  value: Species;
  options: readonly Species[];
  onChange: (s: Species) => void;
  label: string;
}) {
  const { dict } = useText();
  return (
    <label className="lab-pick">
      <span>{label}</span>
      <select
        value={value}
        onChange={(e) => {
          onChange(e.target.value as Species);
        }}
      >
        {options.map((s) => (
          <option key={s} value={s}>
            {SPECIES[s].emoji} {dict.species[s].name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Crossing two studied kinds: body from one, head and features from the other, and a name. */
function Cross({ state, dispatch }: LabPanelProps) {
  const { t, dict } = useText();
  const studied = state.lab.studied;
  const [body, setBody] = useState<Species>(studied[0] ?? 'longneck');
  const [parts, setParts] = useState<Species>(studied[1] ?? studied[0] ?? 'trex');
  const [typed, setTyped] = useState<string | null>(null);
  if (studied.length < 2) return <p className="about">{t('ui.lab.cross.need')}</p>;
  const known = state.lab.hybrids.find((h) => h.body === body && h.parts === parts);
  const name = typed ?? gluedName(dict.species[body].name, dict.species[parts].name);
  const problem = crossProblem(state, body, parts);
  const [a, b] = [roleOf(body), roleOf(parts)];
  return (
    <div className="lab-cross">
      <SpeciesSelect
        label={t('ui.lab.body')}
        value={body}
        options={studied}
        onChange={(s) => {
          setBody(s);
          setTyped(null);
        }}
      />
      <SpeciesSelect
        label={t('ui.lab.parts')}
        value={parts}
        options={studied}
        onChange={(s) => {
          setParts(s);
          setTyped(null);
        }}
      />
      <p className="lab-mix" aria-live="polite">
        {SPECIES[body].emoji} + {SPECIES[parts].emoji} = 🥚
        {a !== b && <span className="about"> {t('ui.lab.jobs', { a, b })}</span>}
      </p>
      {known ? (
        <p className="about">{t('ui.lab.known', { name: known.name })}</p>
      ) : (
        <label className="lab-pick">
          <span>{t('ui.lab.name')}</span>
          <input
            type="text"
            maxLength={24}
            value={name}
            onChange={(e) => {
              setTyped(e.target.value);
            }}
          />
        </label>
      )}
      {problem === 'same' && <p className="warn">{t('ui.lab.problem.same')}</p>}
      {problem === 'water' && <p className="warn">{t('ui.lab.problem.water')}</p>}
      {problem === 'coins' && (
        <p className="warn">{t('ui.lab.problem.coins', { coins: CROSS_COINS })}</p>
      )}
      <button
        type="button"
        className="lab-go"
        disabled={problem !== null}
        onClick={() => {
          dispatch({ type: 'labCross', body, parts, name: known?.name ?? name });
          setTyped(null);
        }}
      >
        {t('ui.lab.cross.button', { coins: CROSS_COINS })}
      </button>
      <p className="about">{t('ui.lab.colors')}</p>
    </div>
  );
}

/** The lab: study DNA (a puzzle per kind), then cross two studied kinds into a new one. */
export function LabPanel({ state, dispatch }: LabPanelProps) {
  const { t, dict } = useText();
  if (!hasLab(state)) return <p className="about">{t('ui.lab.build')}</p>;
  const { study, studied } = state.lab;
  const open = studyable(state);
  return (
    <div className="lab">
      <p className="about">{t('ui.lab.intro')}</p>
      {study ? (
        <section className="lab-study">
          <h3>{t('ui.lab.studying', { species: study.species })}</h3>
          <PuzzleCells
            puzzle={study.puzzle}
            onMove={(index) => {
              dispatch({ type: 'labMove', index });
            }}
          />
          {study.puzzle.solved && <p className="lab-solved">{t('ui.lab.solved')}</p>}
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'labClose' });
            }}
          >
            {t('ui.lab.close')}
          </button>
        </section>
      ) : (
        <section>
          <h3>{t('ui.lab.study.title')}</h3>
          {open.length === 0 ? (
            <p className="about">{t('ui.lab.study.none')}</p>
          ) : (
            <div className="lab-list">
              {open.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'labStudy', species: s });
                  }}
                >
                  🧬 {SPECIES[s].emoji} {dict.species[s].name}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
      {studied.length > 0 && (
        <section>
          <h3>{t('ui.lab.studied.title')}</h3>
          <p className="lab-studied">
            {studied.map((s) => `${SPECIES[s].emoji} ${dict.species[s].name}`).join(' · ')}
          </p>
        </section>
      )}
      <section>
        <h3>{t('ui.lab.cross.title')}</h3>
        <Cross state={state} dispatch={dispatch} />
      </section>
    </div>
  );
}
