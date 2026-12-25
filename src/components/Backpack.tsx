import { useEffect } from 'react';

import { bagItems, type InventoryProps } from '@/game/bag';
import { useText } from '@/i18n/lang';

import { KeyLine } from './KeyText';

/** What the explorer carries, each thing with what it is for, and every button of the game. */
export function Backpack({
  state,
  pad,
  onClose,
}: {
  state: InventoryProps;
  pad: boolean;
  onClose: () => void;
}) {
  const { t } = useText();
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [onClose]);
  return (
    <div className="overlay backpack-overlay">
      <div className="panel backpack" role="dialog" aria-label={t('ui.bag')}>
        <h2>{t('ui.bag')}</h2>
        <ul className="bag-list">
          {bagItems(state).map((x) => (
            <li key={x.id} data-item={x.id} className={x.n > 0 ? '' : 'bag-none'}>
              <span className="bag-emoji">{x.emoji}</span>
              <span className="bag-text">
                <strong>
                  {t(x.name)}: {x.n}
                </strong>
                <span>{t(x.about)}</span>
              </span>
            </li>
          ))}
        </ul>
        <h3>{t('ui.bag.keys')}</h3>
        <p className="bag-keys">
          <KeyLine text={t(pad ? 'ui.help.pad' : 'ui.help.keys')} />
        </p>
        <button type="button" className="bag-close" onClick={onClose}>
          {t('ui.bag.close')}
        </button>
      </div>
    </div>
  );
}
