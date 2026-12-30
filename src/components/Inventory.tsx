import { bagItems, type InventoryProps } from '@/game/bag';
import { useText } from '@/i18n/lang';

/**
 * The counters on the top bar: coins and darts always, the rest once there is some (a new one
 * hops in), and the journal's 📔. A click opens the journal, whose backpack tells what each
 * thing is for.
 */
export function Inventory({ onOpen, ...state }: InventoryProps & { onOpen: () => void }) {
  const { t } = useText();
  return (
    <button type="button" className="inventory" onClick={onOpen} aria-label={t('ui.journal.open')}>
      {bagItems(state)
        .filter((x) => x.always || x.n > 0)
        .map((x) => (
          <span key={x.id} className="inv-item" data-item={x.id} title={t(x.name)}>
            <span className="inv-icon">{x.emoji}</span>
            <span className="inv-n">{x.n}</span>
          </span>
        ))}
      <span className="inv-journal" aria-hidden="true">
        📔
      </span>
    </button>
  );
}
