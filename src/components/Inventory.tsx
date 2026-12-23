import { isAdult } from '@/game/nest';
import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';

type InventoryProps = Pick<
  GameState,
  'coins' | 'food' | 'veg' | 'feasts' | 'darts' | 'eggs' | 'dinos' | 'planks' | 'metal'
>;

export function Inventory({
  coins,
  food,
  veg,
  feasts,
  darts,
  eggs,
  dinos,
  planks,
  metal,
}: InventoryProps) {
  const { t } = useText();
  const adults = dinos.filter(isAdult).length;
  return (
    <ul className="inventory">
      <li title={t('ui.inv.coins')}>🪙 {coins}</li>
      <li title={t('ui.inv.food')}>🍖 {food}</li>
      <li title={t('ui.inv.veg')}>🥕 {veg}</li>
      {feasts > 0 && <li title={t('ui.inv.feasts')}>🥩 {feasts}</li>}
      <li title={t('ui.inv.darts')}>💉 {darts}</li>
      <li title={t('ui.inv.planks')}>🪵 {planks}</li>
      <li title={t('ui.inv.metal')}>🔩 {metal}</li>
      <li title={t('ui.inv.eggs')}>🥚 {eggs.length}</li>
      <li title={t('ui.inv.babies')}>🐣 {dinos.length - adults}</li>
      <li title={t('ui.inv.adults')}>💪 {adults}</li>
    </ul>
  );
}
