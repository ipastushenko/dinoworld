import { DinoPicture } from '@/components/DinoPicture';
import { COLLECTIONS, type CollectionId, type Reward } from '@/game/collections';
import { habitatText } from '@/game/guide';
import type { Hybrid } from '@/game/lab';
import { ALL_SPECIES, COLOR_INFO, DINO_COLORS, LEGEND, SPECIES } from '@/game/species';
import type { Dinopedia as Pedia, Species } from '@/game/types';
import { useText } from '@/i18n/lang';

/** A picture of the kind (public/dinos), or its emoji while there is none. */
const rewardText = (r: Reward) =>
  [r.coins > 0 ? `🪙${r.coins}` : '', r.metal > 0 ? `🔩${r.metal}` : '', r.egg ? '🥚' : '']
    .filter(Boolean)
    .join(' ');

/** Whole sets to collect, with how far along each one is. */
function Collections({ pedia, claimed }: { pedia: Pedia; claimed: readonly CollectionId[] }) {
  const { t } = useText();
  return (
    <section className="collections">
      <h3>{t('ui.collection.title')}</h3>
      <p className="about">{t('ui.collection.about')}</p>
      <ul>
        {COLLECTIONS.map((c) => {
          const { have, need } = c.progress(pedia);
          const done = claimed.includes(c.id);
          return (
            <li key={c.id} className={done ? 'done' : ''} data-collection={c.id}>
              <span className="big">{c.emoji}</span>
              <strong>{t(`ui.collection.${c.id}`)}</strong>
              <span className="progress">
                {done
                  ? t('ui.collection.done')
                  : t('ui.collection.progress', { have: Math.min(have, need), need })}
              </span>
              <span className="reward">
                {t('ui.collection.reward', { what: rewardText(c.reward) })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Album of every species and colour: filled in when you catch, hatch or breed one. */
export function Dinopedia({
  pedia,
  hybrids,
  claimed = [],
  worldSeed,
  labsOpened = 0,
  skeletons = {},
  seen = {},
}: {
  pedia: Pedia;
  hybrids: readonly Hybrid[];
  claimed?: readonly CollectionId[];
  /** With it, "lives from N m" tells where the biomes begin in this world. */
  worldSeed?: number;
  /** Flasks of lost labs opened so far. */
  labsOpened?: number;
  /** Skeletons put together at the giant bones. */
  skeletons?: Readonly<Partial<Record<Species, true>>>;
  /** Kinds photographed but not caught yet: their picture and name, marked "seen". */
  seen?: Readonly<Partial<Record<Species, true>>>;
}) {
  const { t, dict } = useText();
  const found = ALL_SPECIES.filter((s) => (pedia[s] ?? []).length > 0).length;
  return (
    <div className="pedia">
      <p className="about">{t('ui.pedia.found', { have: found, need: ALL_SPECIES.length })}</p>
      <p className="about labs-line">
        {t('ui.labs.opened', { n: labsOpened })} {t('ui.labs.hint')}
      </p>
      <Collections pedia={pedia} claimed={claimed} />
      <div className="pedia-grid">
        {ALL_SPECIES.map((s) => {
          const info = SPECIES[s];
          const colors = pedia[s] ?? [];
          const known = colors.length > 0;
          const photo = !known && seen[s] === true;
          return (
            <div
              key={s}
              data-species={s}
              className={`card ${known ? '' : 'unknown'} ${photo ? 'seen' : ''}`}
            >
              {known || photo ? (
                <DinoPicture species={s} emoji={info.emoji} />
              ) : (
                <span className="big">❓</span>
              )}
              <strong>{known || photo ? dict.species[s].name : t('ui.pedia.unknown')}</strong>
              {photo && <span className="about seen-line">{t('ui.pedia.seen')}</span>}
              {known ? (
                <>
                  <span className="about">{dict.species[s].about}</span>
                  {info.kin !== 'dino' && (
                    <span className="about not-dino">
                      {t('ui.pedia.notDino', { kin: t(`ui.kin.${info.kin}`) })}
                    </span>
                  )}
                </>
              ) : null}
              {skeletons[s] && <span className="about skeleton">{t('ui.pedia.skeleton')}</span>}
              {known ? null : (
                <>
                  <span className="riddle">«{dict.riddle[s]}»</span>
                  <span className="about">{t(habitatText(s, worldSeed))}</span>
                </>
              )}
              <span className="pedia-colors">
                {DINO_COLORS.map((c) => (
                  <span
                    key={c}
                    title={dict.color[c]}
                    className={colors.includes(c) ? 'have' : 'missing'}
                  >
                    {c === 'normal' ? '🟢' : COLOR_INFO[c].emoji}
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
      {(pedia[LEGEND] ?? []).length > 0 && (
        <>
          <h3>{t('ui.pedia.legend')}</h3>
          <div className="pedia-grid">
            <div className="card legend">
              <span className="big">{SPECIES[LEGEND].emoji}</span>
              <strong>{dict.species[LEGEND].name}</strong>
              <span className="about">{dict.species[LEGEND].about}</span>
            </div>
          </div>
        </>
      )}
      <h3>{t('ui.pedia.mine')}</h3>
      {hybrids.length === 0 ? (
        <p className="about">{t('ui.pedia.mine.none')}</p>
      ) : (
        <div className="pedia-grid">
          {hybrids.map((h) => (
            <div key={h.id} className="card discovery">
              <span className="big">
                {SPECIES[h.body].emoji}
                {SPECIES[h.parts].emoji}
              </span>
              <strong>{h.name}</strong>
              <span className="about">
                {t('ui.pedia.hybrid', { body: h.body, parts: h.parts })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
