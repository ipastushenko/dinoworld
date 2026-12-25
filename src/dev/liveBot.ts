import type { GameAction } from '@/game/game';
import type { GameState } from '@/game/types';
import type { SimState } from '@/game/world3d/sim';
import { debugApi } from '@/hooks/debugApi';

/**
 * The playthrough robot in the real game (`?bot`, only while developing): it reads the page's
 * game every frame and holds the keys itself; the page walks, renders and sends its events as
 * for a child. `?speed=4` runs the clock faster (1 = real time).
 */
export async function startLiveBot(seed: number, speed: number) {
  // The robot was written for Node: it looks at process.env for its debug switches.
  const g = globalThis as { process?: { env: Record<string, string | undefined> } };
  g.process ??= { env: {} };
  const { Bot } = await import('../../tests/playthrough/bot');
  // The 3D world hands out its simulation once it is up.
  while (typeof debugApi.sim !== 'function' || typeof debugApi.state !== 'function') {
    await new Promise((r) => setTimeout(r, 200));
  }
  const live = {
    state: () => (debugApi.state as () => GameState)(),
    sim: () => (debugApi.sim as () => SimState)(),
    dispatch: (a: GameAction) => {
      (debugApi.dispatch as (a: GameAction) => void)(a);
    },
  };
  const bot = new Bot(seed, live);
  debugApi.speed = speed;
  debugApi.drive = (dt: number) => bot.liveTick(dt);
  debugApi.bot = () => ({ report: bot.report, doing: bot.doing });
}
