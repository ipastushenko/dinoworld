import { useEffect, useRef, useState, type ReactNode } from 'react';

import { getSoundSettings, onSoundSettings, setSoundSettings } from '@/game/audio/engine';
import {
  getQualityChoice,
  onQualityChoice,
  setQualityChoice,
  type QualityChoice,
} from '@/game/quality';
import { useText } from '@/i18n/lang';

import { LangSwitch } from './LangSwitch';

/** The ⚙️ button: language, graphics, sound and a new game, out of the way of small hands. */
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
        className="settings-button w-wood w-thin w-btn w-round"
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
          <SoundPicker />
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

/** "Beautiful / Normal / Fast", or "Auto": picked from how smooth the game runs. */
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

/** Sound on or off, and how loud. */
function SoundPicker() {
  const { t } = useText();
  const [sound, setSound] = useState(getSoundSettings);
  useEffect(
    () =>
      onSoundSettings(() => {
        setSound(getSoundSettings());
      }),
    [],
  );
  return (
    <div className="settings-row sound-picker">
      <span>{t('ui.sound')}</span>
      <div className="sound-controls">
        <button
          type="button"
          className="sound-toggle"
          aria-pressed={sound.muted}
          onClick={() => {
            setSoundSettings({ muted: !sound.muted });
          }}
        >
          {sound.muted ? t('ui.sound.mute') : t('ui.sound.on')}
        </button>
        <input
          type="range"
          className="sound-volume"
          min={0}
          max={100}
          step={5}
          value={Math.round(sound.volume * 100)}
          disabled={sound.muted}
          aria-label={t('ui.sound.volume')}
          title={t('ui.sound.volume')}
          onChange={(e) => {
            setSoundSettings({ volume: Number(e.target.value) / 100 });
          }}
        />
        <label className="sound-land">
          <span>{t('ui.sound.land')}</span>
          <input
            type="range"
            className="sound-ambience"
            min={0}
            max={100}
            step={5}
            value={Math.round(sound.ambience * 100)}
            disabled={sound.muted}
            aria-label={t('ui.sound.land')}
            title={t('ui.sound.land')}
            onChange={(e) => {
              setSoundSettings({ ambience: Number(e.target.value) / 100 });
            }}
          />
        </label>
      </div>
    </div>
  );
}
