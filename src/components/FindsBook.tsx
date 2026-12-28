import { AMBERS, boneId, BONE_PARTS, findNameKey, FOSSILS, ITEMS, type FindId } from '@/game/finds';
import { EVERY_SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { useFindName } from './useFindName';

const storyKey = (id: FindId) => `find.${id.replace(':', '.')}.story` as TextKey;

/**
 * The journal's Finds tab: the skeletons begun (bones found and on the museum's skeleton), then
 * the fossils, the amber and the expedition's lost things, each found one with its story and the
 * rest as places still to fill. Broken finds never get here.
 */
export function FindsBook({ state }: { state: GameState }) {
  const { t, dict } = useText();
  const findName = useFindName();
  const { found, museum } = state.arch;
  const begun = EVERY_SPECIES.filter((s) => BONE_PARTS.some((p) => found[boneId(s, p)]));
  const groups: { title: TextKey; ids: FindId[] }[] = [
    { title: 'ui.finds.fossils', ids: FOSSILS.map((f) => `fossil:${f}` as const) },
    { title: 'ui.finds.amber', ids: AMBERS.map((a) => `amber:${a}` as const) },
    { title: 'ui.finds.items', ids: ITEMS.map((i) => `item:${i}` as const) },
  ];
  const any = Object.keys(found).length > 0;
  return (
    <div className="finds-book">
      <p className="finds-intro">{t(any ? 'ui.finds.intro' : 'ui.finds.none')}</p>
      {begun.length > 0 && (
        <section className="finds-group" data-group="skeletons">
          <h3>
            {t('ui.finds.skeletons')}{' '}
            <small>{t('ui.finds.count', { n: begun.length, all: EVERY_SPECIES.length })}</small>
          </h3>
          <ul className="finds-skeletons">
            {begun.map((s) => {
              const known = (state.dinopedia[s] ?? []).length > 0;
              const n = BONE_PARTS.filter((p) => found[boneId(s, p)]).length;
              const m = BONE_PARTS.filter((p) => museum.placed[boneId(s, p)]).length;
              return (
                <li key={s} data-species={s}>
                  <strong>{known ? dict.species[s].name : t('ui.finds.unknown')}</strong>
                  <span className="finds-bones" aria-hidden>
                    {BONE_PARTS.map((p) => (found[boneId(s, p)] ? '🦴' : '▫️')).join('')}
                  </span>
                  <span>{t('ui.finds.bones', { n, m })}</span>
                  <span className="finds-parts">
                    {BONE_PARTS.filter((p) => found[boneId(s, p)])
                      .map((p) => t(findNameKey(boneId(s, p)) as TextKey))
                      .join(', ')}
                  </span>
                  {known && n === BONE_PARTS.length && (
                    <em>{t(`skeleton.fact.${s}` as TextKey)}</em>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {groups.map((g) => {
        const have = g.ids.filter((id) => found[id]);
        return (
          <section key={g.title} className="finds-group">
            <h3>
              {t(g.title)}{' '}
              <small>{t('ui.finds.count', { n: have.length, all: g.ids.length })}</small>
            </h3>
            {have.length > 0 && (
              <ul className="finds-cards">
                {have.map((id) => (
                  <li key={id} data-find={id}>
                    <strong>{findName(id)}</strong>
                    <p>{t(storyKey(id))}</p>
                  </li>
                ))}
              </ul>
            )}
            {have.length < g.ids.length && (
              <p className="finds-not-yet">
                {t('ui.finds.notYet', { n: g.ids.length - have.length })}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
