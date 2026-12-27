import { LAND_STARS, SHOP_ITEMS, shopPrice, type ShopItemId } from '@/game/city';
import {
  HATS,
  JACKETS,
  ownsWear,
  PACKS,
  type HeroKind,
  type Jacket,
  type OutfitPart,
  type Wearable,
} from '@/game/outfit';
import type { GameState } from '@/game/types';
import { FARM_GROW_MAX } from '@/game/world3d/landmarks';
import { useText } from '@/i18n/lang';

interface ShopProps {
  state: GameState;
  priceFactor: number;
  onBuy: (item: ShopItemId) => void;
  onWear: (part: OutfitPart, id: string) => void;
  onLook: (look: { kind?: HeroKind; jacket?: Jacket }) => void;
}

export function Shop({ state, priceFactor, onBuy, onWear, onLook }: ShopProps) {
  const { t, dict } = useText();
  const { coins } = state;
  const wearCard = (part: OutfitPart, w: Wearable<string>) => {
    const worn = part === 'hat' ? state.outfit.hat === w.id : state.outfit.pack === w.id;
    const owned = ownsWear(state.outfit, part, w.id);
    return (
      <div key={`${part}-${w.id}`} className="card wear-card" data-wear={`${part}:${w.id}`}>
        <span className="big">{w.emoji}</span>
        <strong>{t(`ui.outfit.${part}.${w.id}` as 'ui.outfit.hat.cap')}</strong>
        {worn ? (
          <span className="worn">{t('ui.shop.wearing')}</span>
        ) : (
          <>
            <button
              type="button"
              disabled={!owned && coins < w.price}
              onClick={() => {
                onWear(part, w.id);
              }}
            >
              {owned ? t('ui.shop.wear') : t('ui.shop.buy', { price: w.price })}
            </button>
            {!owned && coins < w.price && (
              <span className="short">{t('ui.shop.short', { n: w.price - coins })}</span>
            )}
          </>
        )}
      </div>
    );
  };
  return (
    <>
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
                  {item.id === 'wideBrush' || item.id === 'strongShovel'
                    ? t(state.arch[item.id] ? 'ui.shop.toolHave' : 'ui.shop.toolLocked')
                    : state.farm.grow >= FARM_GROW_MAX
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
      <section className="wardrobe hero-look">
        <h3>{t('ui.look')}</h3>
        <p>{t('ui.look.about')}</p>
        <div className="look-row">
          {(['boy', 'girl'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className={`look-kind ${state.outfit.kind === k ? 'chosen' : ''}`}
              data-kind={k}
              aria-pressed={state.outfit.kind === k}
              onClick={() => {
                onLook({ kind: k });
              }}
            >
              {t(`ui.look.${k}`)}
            </button>
          ))}
        </div>
        <div className="look-row">
          <span>{t('ui.look.jacket')}</span>
          {JACKETS.map((j) => (
            <button
              key={j}
              type="button"
              className={`look-jacket ${state.outfit.jacket === j ? 'chosen' : ''}`}
              data-jacket={j}
              aria-pressed={state.outfit.jacket === j}
              aria-label={t('ui.look.jacket')}
              style={{ background: j }}
              onClick={() => {
                onLook({ jacket: j });
              }}
            />
          ))}
        </div>
      </section>
      <section className="wardrobe">
        <h3>{t('ui.shop.wardrobe')}</h3>
        <p>{t('ui.shop.wardrobeAbout')}</p>
        <div className="shop">
          {HATS.filter((h) => !h.reward || ownsWear(state.outfit, 'hat', h.id)).map((h) =>
            wearCard('hat', h),
          )}
          {PACKS.map((p) => wearCard('pack', p))}
        </div>
      </section>
    </>
  );
}
