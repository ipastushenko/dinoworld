import { isAdult } from '@/game/nest';
import type { GameState } from '@/game/types';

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
  const adults = dinos.filter(isAdult).length;
  return (
    <ul className="inventory">
      <li title="Монеты">🪙 {coins}</li>
      <li title="Мясо и рыба (еда хищникам)">🍖 {food}</li>
      <li title="Морковка и ягоды (еда травоядным)">🥕 {veg}</li>
      {feasts > 0 && <li title="Большой обед">🥩 {feasts}</li>}
      <li title="Дротики">💉 {darts}</li>
      <li title="Доски">🪵 {planks}</li>
      <li title="Железки">🔩 {metal}</li>
      <li title="Яйца">🥚 {eggs.length}</li>
      <li title="Малыши">🐣 {dinos.length - adults}</li>
      <li title="Взрослые динозавры">💪 {adults}</li>
    </ul>
  );
}
