import type { BuildMode } from '@/game/farm/buildMode';
import { costText, FARM_ITEMS, type FarmKind } from '@/game/farm/catalog';

interface BuildBarProps {
  mode: BuildMode;
  stars: number;
  status: { ok: boolean; text: string } | null;
  onSelect: (kind: FarmKind | 'remove') => void;
  /** A gamepad is plugged in: show its buttons. */
  pad: boolean;
}

/** The list of farm buildings shown while building (B). */
export function BuildBar({ mode, stars, status, onSelect, pad }: BuildBarProps) {
  return (
    <div className="build-bar" role="toolbar" aria-label="Стройка">
      <div className="build-items">
        {FARM_ITEMS.map((item, index) => {
          const locked = stars < item.stars;
          return (
            <button
              key={item.kind}
              type="button"
              className={`build-item ${locked ? 'locked' : ''}`}
              aria-pressed={mode.kind === item.kind}
              title={item.about}
              onClick={() => {
                onSelect(item.kind);
              }}
            >
              <span className="key">{index < 9 ? index + 1 : index === 9 ? 0 : ''}</span>
              <span className="big">{locked ? '🔒' : item.emoji}</span>
              <span className="name">{item.name}</span>
              <span className="cost">{locked ? `${item.stars} ⭐` : costText(item.cost)}</span>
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
          <span className="name">Убрать</span>
          <span className="cost">всё вернётся</span>
        </button>
      </div>
      <div className={`build-status ${status?.ok ? 'ok' : 'bad'}`}>
        {status?.text ?? ''}
        <span className="build-keys">
          {pad
            ? '🎮 A — построить · LB/RB — листать · X — повернуть · Y — убрать · B — закончить'
            : 'Q — повернуть · Z/C — листать · B — закончить стройку'}
        </span>
      </div>
    </div>
  );
}
