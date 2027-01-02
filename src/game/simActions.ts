import type { GameAction } from '@/game/game';
import type { SimEvent } from '@/game/world3d/sim';
import { msg, type MsgParam, type TextKey } from '@/i18n/msg';

const note = (key: TextKey, params?: Readonly<Record<string, MsgParam>>): GameAction => ({
  type: 'note',
  message: msg(key, params),
});

/** What happened in the 3D world, as an action for the game. */
export function actionFor(event: SimEvent): GameAction {
  switch (event.type) {
    case 'steps':
      return { type: 'walk', steps: event.count };
    case 'darts':
      return { type: 'pickupDarts', amount: event.amount };
    case 'boxEmpty':
      return note('msg.box.empty');
    case 'materials':
      return { type: 'pickupMaterials', planks: event.planks, metal: event.metal };
    case 'debrisEmpty':
      return note('msg.debris.empty');
    case 'food':
      return { type: 'pickupFood', kind: event.kind };
    case 'enter':
      return { type: 'enterCity', tab: event.tab };
    case 'camp':
      return { type: 'campVisit', camp: event.id, guards: event.guards };
    case 'crateLocked':
      return { type: 'crateLocked', id: event.id };
    case 'flask':
      return {
        type: 'openFlask',
        flask: { id: event.id, biome: event.biome, puzzle: event.puzzle },
      };
    case 'page':
      return { type: 'pickPage', id: event.id };
    case 'map':
      return { type: 'readMap', id: event.id };
    case 'sniff':
      return { type: 'buddySniff', at: event.at };
    case 'buddyFriends':
      return note('msg.buddy.friends', { species: event.species });
    case 'trail':
      return { type: 'studyTrail', species: event.species, at: event.to };
    case 'dig':
      return { type: 'openDig', id: event.id };
    case 'museum':
      return { type: 'enterMuseum' };
    case 'place':
      return {
        type: 'visitPlace',
        place: { id: event.id, kind: event.kind, night: event.night },
      };
    case 'nightfall':
      return { type: 'nightfall' };
    case 'raidStopped':
      return { type: 'raidStopped', id: event.id };
    case 'raidArrived':
      return { type: 'raidArrived', id: event.id };
    case 'rainbow':
      return note('msg.weather.rainbow');
    case 'mystery':
      return note(`msg.place.${event.kind}`);
    case 'volcano':
      return { type: 'volcanoSeen' };
    case 'goldCrate':
      return { type: 'goldCrate' };
    case 'dartFired':
      return { type: 'dartFired' };
    case 'noDarts':
      return note('msg.noDarts');
    case 'dartHit':
      return note('msg.dartHit', { species: event.species, left: event.left });
    case 'asleep':
      return note('msg.asleep', { species: event.species });
    case 'caught':
      return { type: 'caught', species: event.species, color: event.color, baby: event.baby };
    case 'farmUse':
      if (event.use === 'board') return { type: 'farmMenu', menu: { kind: 'board' } };
      if (event.use === 'dino') return { type: 'farmMenu', menu: { kind: 'dino', id: event.id } };
      if (event.use === 'lab') return { type: 'enterCity', tab: 'lab' };
      return { type: 'farmUse', id: event.id };
    case 'farmTick':
      return { type: 'farmTick', seconds: event.seconds };
    case 'scared':
      return note('msg.scared', { species: event.species, hearts: '❤️'.repeat(event.courage) });
    case 'fainted':
      return note('msg.fainted');
    case 'cloudThrown':
      return { type: 'cloudThrown' };
    case 'trapPlaced':
      return { type: 'trapPlaced' };
    case 'trapSprung':
      return note('msg.trapSprung', { species: event.species });
    case 'needUpgrade':
      return note(event.upgrade === 'cloud' ? 'msg.needCloud' : 'msg.needNet');
    case 'noNets':
      return note('msg.noNets');
    case 'yardWake':
      return note('msg.dark.wake', { species: event.species });
    case 'tookOff':
      return note('msg.fly.up');
    case 'landed':
      return note('msg.fly.down');
    case 'flyNets':
      return note('msg.fly.nets');
    case 'flyWater':
      return note('msg.fly.water');
    case 'landFirst':
      return note('msg.fly.landFirst');
    case 'chop':
      return { type: 'chopped', planks: event.planks };
    case 'ore':
      return { type: 'dugOre', metal: event.metal, coins: event.coins, gold: event.gold };
    case 'noPickaxe':
      return note('msg.noPickaxe');
  }
}
