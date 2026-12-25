import {
  costText,
  FARM_GROUPS,
  groupOf,
  ITEM,
  itemsIn,
  type FarmGroup,
  type FarmKind,
} from '@/game/farm/catalog';
import {
  buildingAhead,
  hasRoomFor,
  movedTogether,
  placementProblem,
  PROBLEM_KEY,
  spotAhead,
  type FarmBuilding,
  type Rot,
  type Spot,
} from '@/game/farm/layout';
import type { GameState } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import { FARM_GROW_MAX, type FarmPlot } from '@/game/world3d/landmarks';
import { msg, type Msg } from '@/i18n/msg';

export type BuildTool = 'remove' | 'move';

/**
 * B on the keyboard: what the player is about to build, or a tool: 'remove' takes things
 * away, 'move' picks a building up (carry) and puts it down somewhere else.
 */
export interface BuildMode {
  kind: FarmKind | BuildTool;
  rot: Rot;
  /** The tab of the build bar that is open. */
  group: FarmGroup;
  /** With the 'move' tool: the building in the hero's hands. */
  carry: number | null;
}

export const openBuild = (): BuildMode => ({
  kind: 'penPlants',
  rot: 0,
  group: 'pens',
  carry: null,
});

export const isTool = (kind: BuildMode['kind']): kind is BuildTool =>
  kind === 'remove' || kind === 'move';

/** Choose a building (it opens its tab). */
export const pickItem = (mode: BuildMode, kind: FarmKind): BuildMode => ({
  ...mode,
  kind,
  group: groupOf(kind),
  carry: null,
});

/** Choose "remove" or "move" (the tab stays open). */
export const pickTool = (mode: BuildMode, tool: BuildTool): BuildMode => ({
  ...mode,
  kind: tool,
  carry: null,
});

/** The n-th building of the open tab (keys 1…9), or no change if there is none. */
export function pickIndex(mode: BuildMode, index: number): BuildMode {
  const item = itemsIn(mode.group)[index];
  return item ? pickItem(mode, item.kind) : mode;
}

/** The next or previous building on the open tab (Z / C, RT); from a tool, the first one. */
export function stepItem(mode: BuildMode, step: number): BuildMode {
  const items = itemsIn(mode.group);
  const at = items.findIndex((i) => i.kind === mode.kind);
  const n = items.length;
  const item = at < 0 ? items[0] : items[(((at + step) % n) + n) % n];
  return item ? pickItem(mode, item.kind) : mode;
}

/** The next or previous tab (Tab / Shift+Tab, LB / RB): its first building. */
export function stepGroup(mode: BuildMode, step: number): BuildMode {
  const at = FARM_GROUPS.findIndex((g) => g.group === mode.group);
  const n = FARM_GROUPS.length;
  const group = FARM_GROUPS[(((at + step) % n) + n) % n]?.group ?? mode.group;
  const first = itemsIn(group)[0];
  return first ? pickItem({ ...mode, group }, first.kind) : mode;
}

/** A quarter turn (Q, X). */
export const turn = (mode: BuildMode): BuildMode => ({ ...mode, rot: ((mode.rot + 1) % 4) as Rot });

export interface BuildPreview {
  ok: boolean;
  text: Msg;
  /** Where the new (or carried) building would stand. */
  spot: Spot | null;
  /** The building that would be taken away or picked up. */
  target: FarmBuilding | null;
  /** The building being carried, if any. */
  carry: FarmBuilding | null;
}

type Hero = Vec2 & { angle: number };

/** What pressing E would do right now, and whether it is possible. */
export function previewBuild(
  state: GameState,
  plot: FarmPlot,
  mode: BuildMode,
  hero: Hero,
): BuildPreview {
  const { buildings } = state.farm;
  if (mode.kind === 'remove') {
    const target = buildingAhead(plot, buildings, hero);
    if (!target) {
      return { ok: false, text: msg('build.removeWhat'), spot: null, target, carry: null };
    }
    const item = ITEM[target.kind];
    return {
      ok: true,
      text: msg('build.remove', { item: target.kind, cost: costText(item.cost) }),
      spot: null,
      target,
      carry: null,
    };
  }
  if (mode.kind === 'move') {
    const carry = buildings.find((b) => b.id === mode.carry) ?? null;
    if (!carry) {
      const target = buildingAhead(plot, buildings, hero);
      return target
        ? { ok: true, text: msg('build.pick', { item: target.kind }), spot: null, target, carry }
        : { ok: false, text: msg('build.moveWhat'), spot: null, target, carry };
    }
    const spot = spotAhead(plot, carry.kind, mode.rot, hero);
    const { moved, rest } = movedTogether(buildings, carry, spot);
    const fail = (text: Msg): BuildPreview => ({ ok: false, text, spot, target: null, carry });
    const problem = placementProblem(plot, rest, spot, hero);
    if (problem) return fail(msg(PROBLEM_KEY[problem]));
    // Water and toys carried with a pen must still fit inside it.
    if (
      moved.some(
        (b) => b.id !== carry.id && placementProblem(plot, [...rest, { ...carry, ...spot }], b),
      )
    ) {
      return fail(msg('problem.blocked'));
    }
    return { ok: true, text: msg('build.put', { item: carry.kind }), spot, target: null, carry };
  }
  const item = ITEM[mode.kind];
  const spot = spotAhead(plot, mode.kind, mode.rot, hero);
  const fail = (text: Msg): BuildPreview => ({ ok: false, text, spot, target: null, carry: null });
  if (state.farm.stars < item.stars) return fail(msg('build.locked', { stars: item.stars }));
  const problem = placementProblem(plot, buildings, spot, hero);
  if (problem) {
    // Not here, and nowhere else either: say how to get room.
    if (problem !== 'hero' && !hasRoomFor(plot, buildings, mode.kind)) {
      const full = state.farm.grow >= FARM_GROW_MAX;
      return fail(msg(full ? 'build.noRoomFull' : 'build.noRoomLand'));
    }
    return fail(msg(PROBLEM_KEY[problem]));
  }
  const { cost } = item;
  if (state.coins < cost.coins || state.planks < cost.planks || state.metal < cost.metal) {
    return fail(msg('build.noMoney', { cost: costText(cost) }));
  }
  return {
    ok: true,
    text: msg('build.build', { item: mode.kind, cost: costText(cost) }),
    spot,
    target: null,
    carry: null,
  };
}
