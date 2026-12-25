import { LAND_STARS, SHOP_ITEMS, shopPrice, type ShopItemId } from '@/game/city';
import type { GameState } from '@/game/types';
import { FARM_GROW_MAX } from '@/game/world3d/landmarks';
import { useText } from '@/i18n/lang';

interface ShopProps {
  state: GameState;
  priceFactor: number;
  onBuy: (item: ShopItemId) => void;
}

export function Shop({ state, priceFactor, onBuy }: ShopProps) {
  const { t, dict } = useText();
  const { coins } = state;
  return (
    <div className="shop">
      {SHOP_ITEMS.map((item) => {
        const price = shopPrice(state, item.id, priceFactor);
        return (
          <div key={item.id} className="card" data-item={item.id}>
            <span className="big">{item.emoji}</span>
            <strong>{dict.shop[item.id].name}</strong>
            <span className="about">{dict.shop[item.id].about}</span>
            {price === null ? (
              <span className="short">
                {state.farm.grow >= FARM_GROW_MAX
                  ? t('ui.shop.landMax')
                  : t('ui.shop.landLocked', { stars: LAND_STARS })}
              </span>
            ) : (
              <>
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
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
