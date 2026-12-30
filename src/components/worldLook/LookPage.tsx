import { useEffect, useMemo, useState } from 'react';

import { changed, setTime, state } from '@/components/jungle/jungleState';
import { terrainInfo } from '@/components/jungle/terrainManager';
import type { TimeName } from '@/components/jungle/timeOfDay';
import { useText } from '@/i18n/lang';
import './look.css';

import { BiomeScene } from '../biomes/BiomePage';
import { prepare } from '../biomes/prepare';
import type { BiomeRecipe } from '../biomes/recipe';
import { RECIPES } from '../biomes/recipes';
import { SoundScape } from '../biomes/sound';
import { isBiome, type BiomeId } from '../biomes/world';

import { CampShow } from './camp';
import { ChopShow } from './chop';
import { DarkShow } from './dark';
import { darkRecipe } from './darkLook';
import { FarmShow } from './farm';
import { farmRecipe, farmWorld } from './farmPlan';
import { HeroShow } from './hero';
import { MineShow } from './mine';
import { PlacesShow } from './places';
import { freeze, play, show } from './show';
import { stageSpot, stageWorld, workerName } from './stage';
import { isThing, LOOK_THINGS, THINGS, type LookThing, type Thing } from './things';

/**
 * The world's showcases (?look=chop&biome=forest …): one thing of the main world at a time, made
 * anew in the look of the biome scenes and shown on a glade in a biome's own scene. The game is
 * not touched: these are the models and motions for the next release.
 */

/** Hooks for the look spec (worldLook.spec.ts). */
interface LookApi {
  thing: LookThing;
  biome: BiomeId;
  ready: () => boolean;
  settled: () => boolean;
  setTime: (t: TimeName, instant?: boolean) => void;
  view: (name: string) => void;
  views: () => string[];
  play: (from?: number) => void;
  freeze: (t: number) => void;
  end: number;
  /** The show's clock now, seconds. */
  time: () => number;
}
declare global {
  interface Window {
    __look?: LookApi;
  }
}

function params(): { thing: LookThing; biome: BiomeId } {
  const q = new URLSearchParams(location.search);
  const asked = q.get('look');
  const biome = q.get('biome');
  const thing = isThing(asked) ? asked : 'chop';
  return {
    thing,
    biome: isBiome(biome) && RECIPES[biome] ? biome : (THINGS[thing].biomes[0] ?? 'forest'),
  };
}

export function LookPage() {
  const [{ thing, biome }] = useState(params);
  const base = RECIPES[biome];
  const spec = THINGS[thing];
  const recipe = useMemo<BiomeRecipe | null>(() => {
    if (!base) return null;
    const dressed =
      thing === 'dark' ? darkRecipe(base) : thing === 'farm' ? farmRecipe(base) : base;
    const world = stageWorld(base.world, spec.stage);
    return { ...dressed, world: thing === 'farm' ? farmWorld(world) : world };
  }, [base, spec, thing]);
  const [made] = useState(() => {
    if (recipe) prepare(recipe, workerName(biome, spec.stage));
    return true;
  });
  if (!recipe || !made) return null;
  return <LookScene recipe={recipe} thing={thing} biome={biome} spec={spec} />;
}

function LookScene({
  recipe,
  thing,
  biome,
  spec,
}: {
  recipe: BiomeRecipe;
  thing: LookThing;
  biome: BiomeId;
  spec: Thing;
}) {
  const { t } = useText();
  const w = recipe.world;
  const spot = stageSpot(w);
  const at = useMemo(() => ({ ...spot, y: w.land.heightAt(spot.x, spot.z) }), [spot, w]);
  const sound = useMemo(() => new SoundScape(recipe.sound), [recipe]);
  const [label, setLabel] = useState(0);

  const view = (name: string) => {
    const v = spec.views[name] ?? Object.values(spec.views)[0];
    if (!v) return;
    const x = spot.x + v.dx;
    const z = spot.z + v.dz;
    const y = (v.floor ? at.y : w.land.heightAt(x, z)) + v.up;
    const tx = spot.x + v.ax;
    const tz = spot.z + v.az;
    const ty = at.y + v.aim;
    const dx = tx - x;
    const dz = tz - z;
    Object.assign(state.view, {
      x,
      z,
      y,
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.atan2(ty - y, Math.hypot(dx, dz)),
      mode: 'free',
      air: 0,
    });
    changed();
  };

  useEffect(() => {
    view(Object.keys(spec.views)[0] ?? '');
    freeze(spec.open ?? 0);
    window.__look = {
      thing,
      biome,
      ready: () => state.ready,
      settled: () => terrainInfo.settled,
      setTime,
      view,
      views: () => Object.keys(spec.views),
      play,
      freeze,
      end: spec.end,
      time: () => show.t,
    };
    const id = window.setInterval(() => {
      setLabel(show.label);
    }, 250);
    return () => {
      window.clearInterval(id);
      delete window.__look;
    };
    // The page is made once per thing and biome (both from the link).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (next: { look?: string; biome?: string }) => {
    const u = new URL(location.href);
    if (next.look) u.searchParams.set('look', next.look);
    if (next.biome) u.searchParams.set('biome', next.biome);
    location.href = u.toString();
  };

  return (
    <>
      <BiomeScene
        recipe={recipe}
        sound={sound}
        loading={t('look.loading')}
        noDinos={thing === 'dark' || thing === 'hero'}
        onBiome={(id) => {
          go({ biome: id });
        }}
        extra={
          thing === 'mine' ? (
            <MineShow biome={biome} at={at} sound={sound} />
          ) : thing === 'hero' ? (
            <HeroShow biome={biome} at={at} sound={sound} />
          ) : thing === 'places' ? (
            <PlacesShow biome={biome} at={at} sound={sound} />
          ) : thing === 'farm' ? (
            <FarmShow at={at} sound={sound} />
          ) : thing === 'dark' ? (
            <DarkShow at={at} sound={sound} />
          ) : thing === 'camp' ? (
            <CampShow biome={biome} at={at} sound={sound} />
          ) : (
            <ChopShow style={recipe.feed} at={at} sound={sound} />
          )
        }
        bar={
          <>
            <select
              aria-label={t('look.choose')}
              value={thing}
              onChange={(e) => {
                go({ look: e.target.value });
              }}
            >
              {LOOK_THINGS.map((k) => (
                <option key={k} value={k}>
                  {t(`look.thing.${k}`)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                sound.wake();
                play(0);
              }}
            >
              {t(`look.${thing}.go`)}
            </button>
            <button
              type="button"
              onClick={() => {
                view(Object.keys(spec.views)[0] ?? '');
              }}
            >
              {t('look.toStage')}
            </button>
          </>
        }
      />
      {label > 0 && <div className="look-label">{t(`look.${thing}.day`, { n: label })}</div>}
    </>
  );
}
