import type { BuildMode } from '@/game/farm/buildMode';
import { costText, FARM_ITEMS, type FarmKind } from '@/game/farm/catalog';
import { useText } from '@/i18n/lang';
import type { Msg } from '@/i18n/msg';

import { KeyLine, KeyText } from './KeyText';

interface BuildBarProps {
  mode: BuildMode;
  stars: number;
  status: { ok: boolean; text: Msg } | null;
  onSelect: (kind: FarmKind | 'remove') => void;
  /** A gamepad is plugged in: show its buttons. */
  pad: boolean;
}

/** The list of farm buildings shown while building (B). */
export function BuildBar({ mode, stars, status, onSelect, pad }: BuildBarProps) {
  const { t, rt, dict } = useText();
  return (
    <div
      className="build-bar"
      role="toolbar"
      aria-label={t('ui.build.toolbar')}
      data-rot={mode.rot}
    >
      <div className="build-items">
        {FARM_ITEMS.map((item, index) => {
          const locked = stars < item.stars;
          return (
            <button
              key={item.kind}
              type="button"
              className={`build-item ${locked ? 'locked' : ''}`}
              aria-pressed={mode.kind === item.kind}
              title={dict.item[item.kind].about}
              onClick={() => {
                onSelect(item.kind);
              }}
            >
              <span className="key">{index < 9 ? index + 1 : index === 9 ? 0 : ''}</span>
              <span className="big">{locked ? '🔒' : item.emoji}</span>
              <span className="name">{dict.item[item.kind].name}</span>
              <span className="cost">
                {locked ? t('ui.build.stars', { stars: item.stars }) : costText(item.cost)}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          className="build-item remove"
          aria-pressed={mode.kind === 'remove'}
          onClick={() => {
            onSelect('remove');
          }}
        >
          <span className="key">X</span>
          <span className="big">🧹</span>
          <span className="name">{t('ui.build.remove')}</span>
          <span className="cost">{t('ui.build.removeCost')}</span>
        </button>
      </div>
      <div className={`build-status ${status?.ok ? 'ok' : 'bad'}`}>
        {status ? <KeyText text={rt(status.text)} /> : ''}
        <span className="build-keys">
          <KeyLine text={t(pad ? 'ui.build.pad' : 'ui.build.keys')} />
        </span>
      </div>
    </div>
  );
}
