import { priceOf, SHOP_ITEMS, type ShopItemId } from '@/game/city';

interface ShopProps {
  coins: number;
  priceFactor: number;
  onBuy: (item: ShopItemId) => void;
}

export function Shop({ coins, priceFactor, onBuy }: ShopProps) {
  return (
    <div className="shop">
      {SHOP_ITEMS.map((item) => {
        const price = priceOf(item, priceFactor);
        return (
          <div key={item.id} className="card">
            <span className="big">{item.emoji}</span>
            <strong>{item.name}</strong>
            <span className="about">{item.about}</span>
            <button
              type="button"
              disabled={coins < price}
              onClick={() => {
                onBuy(item.id);
              }}
            >
              Купить за 🪙{price}
            </button>
          </div>
        );
      })}
    </div>
  );
}
