import { priceOf, SHOP_ITEMS, type ShopItemId } from '@/game/city';
import { useText } from '@/i18n/lang';

interface ShopProps {
  coins: number;
  priceFactor: number;
  onBuy: (item: ShopItemId) => void;
}

export function Shop({ coins, priceFactor, onBuy }: ShopProps) {
  const { t, dict } = useText();
  return (
    <div className="shop">
      {SHOP_ITEMS.map((item) => {
        const price = priceOf(item, priceFactor);
        return (
          <div key={item.id} className="card">
            <span className="big">{item.emoji}</span>
            <strong>{dict.shop[item.id].name}</strong>
            <span className="about">{dict.shop[item.id].about}</span>
            <button
              type="button"
              disabled={coins < price}
              onClick={() => {
                onBuy(item.id);
              }}
            >
              {t('ui.shop.buy', { price })}
            </button>
            {coins < price && (
              <span className="short">{t('ui.shop.short', { n: price - coins })}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
