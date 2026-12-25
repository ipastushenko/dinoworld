import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  getQualityChoice,
  onQualityChoice,
  setQualityChoice,
  type QualityChoice,
} from '@/game/quality';
import { useText } from '@/i18n/lang';

import { LangSwitch } from './LangSwitch';

/** The ⚙️ button: language and a new game live here, out of the way of small hands. */
export function Settings({ onNewGame, children }: { onNewGame: () => void; children?: ReactNode }) {
  const { t } = useText();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setOpen(false);
    };
    const click = (e: MouseEvent) => {
      if (box.current && e.target instanceof Node && !box.current.contains(e.target))
        setOpen(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('mousedown', click);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('mousedown', click);
    };
  }, [open]);
  return (
    <div className="settings" ref={box}>
      <button
        type="button"
        className="settings-button"
        aria-expanded={open}
        aria-label={t('ui.settings.open')}
        title={t('ui.settings')}
        onClick={() => {
          setOpen((v) => !v);
        }}
      >
        ⚙️
      </button>
      {open && (
        <div className="settings-menu" role="dialog" aria-label={t('ui.settings')}>
          <h3>{t('ui.settings')}</h3>
          <div className="settings-row">
            <span>{t('ui.language')}</span>
            <LangSwitch />
          </div>
          <QualityPicker />
          {children}
          <button type="button" className="newgame" onClick={onNewGame}>
            {t('ui.newGame')}
          </button>
        </div>
      )}
    </div>
  );
}

const CHOICES: readonly QualityChoice[] = ['auto', 'ultra', 'high', 'low'];

/** "Beautiful / Normal / Fast", or picked by itself from how smooth the game runs. */
function QualityPicker() {
  const { t } = useText();
  const [choice, setChoice] = useState(getQualityChoice);
  useEffect(
    () =>
      onQualityChoice(() => {
        setChoice(getQualityChoice());
      }),
    [],
  );
  return (
    <div className="settings-row quality-picker">
      <span>{t('ui.quality')}</span>
      <div className="quality-choices" role="group" aria-label={t('ui.quality')}>
        {CHOICES.map((c) => (
          <button
            key={c}
            type="button"
            data-quality={c}
            aria-pressed={c === choice}
            onClick={() => {
              setQualityChoice(c);
            }}
          >
            {t(`ui.quality.${c}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
