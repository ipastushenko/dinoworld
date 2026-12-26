import { useEffect, useRef } from 'react';

import { DinoPicture } from '@/components/DinoPicture';
import { COLOR_INFO, SPECIES } from '@/game/species';
import type { GameState, NewKind } from '@/game/types';
import { useText } from '@/i18n/lang';

/**
 * The big card for a kind seen for the first time: its picture, its name, what it is like and
 * whether it is a dinosaur at all. Enter, Space or Escape close it too.
 */
export function NewKindCard({
  kind,
  state,
  onClose,
}: {
  kind: NewKind;
  state: GameState;
  onClose: () => void;
}) {
  const { t, dict } = useText();
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus();
  }, [kind]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  let body;
  if ('species' in kind) {
    const info = SPECIES[kind.species];
    const color = COLOR_INFO[kind.color].emoji;
    body = (
      <>
        <DinoPicture species={kind.species} emoji={info.emoji} size={180} />
        <h2>
          {info.emoji} {dict.species[kind.species].name} {color}
        </h2>
        <p>{dict.species[kind.species].about}</p>
        {info.kin !== 'dino' && (
          <p className="not-dino">{t('ui.pedia.notDino', { kin: t(`ui.kin.${info.kin}`) })}</p>
        )}
      </>
    );
  } else {
    const h = state.lab.hybrids.find((x) => x.id === kind.hybrid);
    body = h ? (
      <>
        <p className="new-kind-pics" aria-hidden="true">
          <DinoPicture species={h.body} emoji={SPECIES[h.body].emoji} size={120} />
          <span>+</span>
          <DinoPicture species={h.parts} emoji={SPECIES[h.parts].emoji} size={120} />
        </p>
        <h2>🧪 {h.name}</h2>
        <p>{t('ui.pedia.hybrid', { body: h.body, parts: h.parts })}</p>
      </>
    ) : null;
  }
  return (
    <div className="overlay new-kind" role="dialog" aria-label={t('ui.newKind.title')}>
      <div className="panel">
        <p className="new-kind-title">✨ {t('ui.newKind.title')} ✨</p>
        {body}
        <p className="about">{t('ui.newKind.pedia')}</p>
        <button ref={ok} type="button" className="attack" onClick={onClose}>
          {t('ui.newKind.ok')}
        </button>
      </div>
    </div>
  );
}
