/**
 * A robot player for the on-demand playthrough (PLAYTHROUGH=1). It plays the real game:
 * the real 3D world simulation (walking, darts, dinosaurs running away, nights) and the
 * real game reducer (farm, town, quests, camps). Only its "hands" are simplified: it walks
 * in straight lines towards its goals and knows the answers to puzzles, so it adds a
 * child's thinking time for every puzzle and every menu instead.
 *
 * It plays like a sensible child: hunt what the farm lacks, build what the next star needs,
 * pick up darts and materials when short, go to town to buy, claim and work, free camps.
 */
import { sitesWanted } from '@/game/arch';
import { canBuddy } from '@/game/buddy';
import { HOME_PRICE_FACTOR, shopPrice, type ShopItemId } from '@/game/city';
import { pageWaits, pagesFound } from '@/game/diary';
import { openBuild, previewBuild } from '@/game/farm/buildMode';
import { isPen, ITEM, PEN_CAPACITY, penFor, type FarmKind } from '@/game/farm/catalog';
import {
  DARK_STARS,
  farmLink,
  farmStats,
  moveTargets,
  penAlerts,
  AUTO_FEED_CELLS,
  PUMP_CELLS,
  pumpNear,
  STAR_GOALS,
  type FarmStats,
} from '@/game/farm/farm';
import { cellGap, cellsOf, isInside, worldRect, type Rot, type Spot } from '@/game/farm/layout';
import { boneOf } from '@/game/finds';
import { farmPlotOf, gameReducer, mountOf, newGame, type GameAction } from '@/game/game';
import { CROSS_COINS, crossProblem, hasLab, studyable } from '@/game/lab';
import { openedCount } from '@/game/lostLabs';
import { bonesToPlace, HALL_COST, hallOf, type HallId } from '@/game/museum';
import { isAdult } from '@/game/nest';
import { HATS, ownsWear, PACKS } from '@/game/outfit';
import { DARK_CAMP, FOREST_CAMPS, guardedCamps } from '@/game/poachers';
import type { PuzzleBoard, PuzzleKind } from '@/game/puzzles';
import { questDone } from '@/game/quests';
import { createRng } from '@/game/rng';
import { encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import { SPECIES } from '@/game/species';
import type { GameState, Species } from '@/game/types';
import { CHUNK_SIZE, type DinoSpot } from '@/game/world3d/chunk';
import { dayLight, hourAt } from '@/game/world3d/dayNight';
import type { Vec2 } from '@/game/world3d/geometry';
import {
  catchDistance,
  DART_RANGE,
  LONG_RANGE,
  aimTarget,
  needOf,
  outOfOrder,
  sizeOf,
  type Gear,
  type WildDino,
} from '@/game/world3d/hunt';
import { flaskId } from '@/game/world3d/labs';
import { MINE_VEINS, toWorld, veinKey } from '@/game/world3d/mines';
import { placeKey } from '@/game/world3d/mystery';
import { WATER_LEVEL } from '@/game/world3d/noise';
import {
  createSim,
  NO_INPUT,
  stepSim,
  treeGone,
  VEIN_REGROW,
  WOODY,
  type SimInput,
  type SimState,
} from '@/game/world3d/sim';
import { CAMP_RADIUS, createWorld, type World } from '@/game/world3d/world';

import { solution } from '../../e2e/solvers';

import { findPath, pathState } from './path';

/** One step of the world, as small as the real game's steps on a slow computer. */
declare const process: { env: Record<string, string | undefined> };

const DT = 1 / 20;
/** A child's thinking time, in seconds. */
const THINK = {
  menu: 4,
  puzzle: { easy: 70, hard: 150 },
  lock: { easy: 80, hard: 160 },
  wires: { easy: 60, hard: 120 },
  dna: { easy: 90, hard: 150 },
  /** The mystery places' puzzles. */
  place: { riddle: 30, stars: 60, bones: 60, oddEgg: 30, dig: 90 } as Record<string, number>,
  /** A walk through the museum's halls (and the tools from the table). */
  museum: 120,
};

export interface Milestone {
  /** Time played so far (forest time + thinking in menus and puzzles), in seconds. */
  at: number;
  what: string;
  state: Snapshot;
}

export interface Snapshot {
  coins: number;
  darts: number;
  planks: number;
  metal: number;
  food: number;
  veg: number;
  eggs: number;
  dinos: number;
  stars: number;
  stats: FarmStats;
  hour: number;
}

export interface Report {
  seed: number;
  finished: boolean;
  /** Seconds played in total, in the forest, and thinking in menus and puzzles. */
  played: number;
  forest: number;
  thinking: number;
  milestones: Milestone[];
  /** Things that went wrong or took long, in time order. */
  troubles: { at: number; what: string }[];
  /** How many times each thing happened. */
  counts: Record<string, number>;
  /** Seconds spent on each kind of task. */
  taskTime: Record<string, number>;
  /** Snapshots every 5 minutes, for graphs. */
  timeline: Snapshot[];
  /** Where the spare coins went: hats and backpacks, grand decorations, collections. */
  spent: { outfit: string[]; grand: FarmKind[]; collections: string[]; coinsEnd: number };
  /** Lost labs whose flask was opened, and the rare kinds that slept in them. */
  labs: { opened: number; kinds: string[] };
  /** Diary pages picked up on the way. */
  pages: number;
  /** Mystery places solved (puzzles and the camp's stash). */
  places: number;
  /** Photos taken for photo quests. */
  photos: number;
}

/** The real game in a browser page, for the live robot (`?bot`). */
export interface LiveGame {
  state: () => GameState;
  sim: () => SimState;
  dispatch: (action: GameAction) => void;
}

/** Coins kept aside before buying things just for fun. */
const SPARE_COINS = 150;
const GRAND: FarmKind[] = ['statue', 'arch', 'dinoFountain'];
/** Tracks this near are worth a look. */
const TRAIL_REACH = 20;
/** A mystery place this near the robot's way is worth a visit. */
const PLACE_DETOUR = 100;
/** This many bones in the bag are worth a trip to the museum. */
const MUSEUM_BONES = 1;
/** How far the robot walks for its first digs. */
const DIG_TRIP = 700;
/** A lost lab this near the robot's way is worth a visit. */
const LAB_DETOUR = 80;
/** A diary page this close is picked up on the way (no detour for it). */
const PAGE_REACH = 12;

interface Task {
  kind: string;
  /** What to walk to, refreshed each step (a dinosaur moves). */
  target: () => Vec2 | null;
  /** How close is close enough. */
  near: number;
  /** Called every step once the target is near; returns true when the task is over. */
  arrived: () => boolean;
  started: number;
  limit: number;
  /** Look straight at the target while walking. */
  run?: boolean;
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const heading = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, to.z - from.z);

export class Bot {
  readonly world: World;
  state: GameState;
  sim: SimState;
  private readonly rng;
  private forest = 0;
  private thinking = 0;
  private task: Task | null = null;
  private input: SimInput = NO_INPUT;
  private stuck = { at: { x: 0, z: 0 }, since: 0, dodge: 0, dodgeTurn: 1, tries: 0 };
  private route: { goal: Vec2; points: Vec2[]; made: number } | null = null;
  private lastTown = -999;
  private lastFarm = -999;
  private explore: Vec2 | null = null;
  private visited = new Set<string>();
  private spotScanAt = 0;
  private campPause = 0;
  private spotCache = new Map<string, DinoSpot[]>();
  private buildPause = 0;
  /** Times the farm board (or a dinosaur's card) was opened by walking up to it. */
  boardReads = 0;
  /** No room on the farm for a building: buy land in town. */
  private wantLand = false;
  /** When each sign over a pen was first seen ("pen id/alert" → seconds played). */
  private alertsSeen = new Map<string, number>();
  private alertCheck = 0;
  private lastRehome = 0;
  private given = new Map<string, number>();
  /** Rare kinds woken in lost labs, in order. */
  private labKinds: string[] = [];
  readonly report: Report;
  /** Saves at the big moments (stars, camps). */
  readonly saves: { label: string; text: string }[] = [];

  /** Set when the robot plays the real game in a page instead of its own copy. */
  private readonly live: LiveGame | null;
  /** The length of the current step: DT in the robot's own game, a frame in a page. */
  private dt = DT;
  private liveInput: SimInput = { ...NO_INPUT };

  constructor(seed: number, live: LiveGame | null = null) {
    this.live = live;
    this.world = createWorld(seed);
    this.state = live ? live.state() : newGame(seed);
    this.sim = live ? live.sim() : createSim(this.world);
    this.rng = createRng(seed * 31 + 7);
    this.report = {
      seed,
      finished: false,
      played: 0,
      forest: 0,
      thinking: 0,
      milestones: [],
      troubles: [],
      counts: {},
      taskTime: {},
      timeline: [],
      spent: { outfit: [], grand: [], collections: [], coinsEnd: 0 },
      labs: { opened: 0, kinds: [] },
      pages: 0,
      places: 0,
      photos: 0,
    };
  }

  get played() {
    return this.forest + this.thinking;
  }

  private count(what: string, n = 1) {
    this.report.counts[what] = (this.report.counts[what] ?? 0) + n;
  }

  private trouble(what: string) {
    this.report.troubles.push({ at: Math.round(this.played), what });
  }

  snapshot(): Snapshot {
    const s = this.state;
    return {
      coins: s.coins,
      darts: s.darts,
      planks: s.planks,
      metal: s.metal,
      food: s.food,
      veg: s.veg,
      eggs: s.eggs.length,
      dinos: s.dinos.length,
      stars: s.farm.stars,
      stats: farmStats(s),
      hour: Math.round(hourAt(this.sim.time) * 10) / 10,
    };
  }

  private milestone(what: string) {
    this.report.milestones.push({ at: Math.round(this.played), what, state: this.snapshot() });
    // A save of this moment, so the browser tour can show the very same game.
    if (/⭐|camp|Dark/.test(what))
      this.saves.push({ label: what, text: encodeSave(this.state, this.sim, Date.now()) });
  }

  private dispatch(action: GameAction) {
    const before = this.state;
    if (this.live) {
      this.live.dispatch(action);
      this.state = this.live.state();
    } else {
      this.state = gameReducer(this.state, action);
    }
    this.watch(before, action);
  }

  /** Notes the moments worth telling about. */
  private watch(before: GameState, action: GameAction) {
    const s = this.state;
    if (s.farm.stars > before.farm.stars) this.milestone(`⭐ ${s.farm.stars}`);
    if (openedCount(s) > openedCount(before)) {
      const kind = s.dinos.at(-1)?.species ?? '?';
      this.labKinds.push(kind);
      this.milestone(`🧪 lost lab opened: ${kind}`);
    }
    if (s.farm.grow > before.farm.grow && action.type !== 'buy')
      this.milestone(`farm grew with the stars (${s.farm.grow})`);
    if (action.type === 'relocate') this.count('relocate tried');
    if (action.type === 'caught') {
      this.count(`caught ${action.species}${action.baby ? ' (baby)' : ''}`);
      if (!before.dinos.some((d) => d.species === action.species))
        this.milestone(`first ${action.species}`);
      if (action.color !== 'normal') this.milestone(`rare ${action.color} ${action.species}`);
    }
    for (const c of FOREST_CAMPS)
      if (s.poachers.camps[c]?.freed && !before.poachers.camps[c]?.freed)
        this.milestone(`camp ${c} freed`);
    if (s.poachers.dark !== before.poachers.dark) this.milestone(`Dark Town: ${s.poachers.dark}`);
    if (s.poachers.won && !before.poachers.won) this.milestone('Dark Town freed 🏆');
    if (s.lab.hybrids.length > before.lab.hybrids.length)
      this.milestone('a new kind from the lab 🧪');
    if (action.type === 'note' && action.message.key === 'msg.dark.wake') {
      this.count('yard woke up');
      this.trouble('shot a Dark Town guard out of order: the whole yard woke up');
    }
    if (action.type === 'raidArrived') {
      this.count('raid arrived');
      this.trouble('a poacher took a dinosaur from the farm');
    }
    if (action.type === 'raidStopped') this.count('raid stopped');
    if (action.type === 'goldCrate') this.count('gold crate');
    if (action.type === 'note' && action.message.key === 'msg.fainted') {
      this.count('fainted');
      this.trouble('got scared and fainted');
      if (process.env.BOT_DEBUG)
        console.log(
          `fainted at ${Math.round(this.played)} task ${this.task?.kind ?? '-'} near`,
          JSON.stringify(
            this.sim.hunt.wild
              .filter((d) => d.guard !== undefined && d.guard === DARK_CAMP)
              .map((d) => [
                d.species,
                d.mode,
                sizeOf(d).toFixed(2),
                Math.round(d.x),
                Math.round(d.z),
              ]),
          ),
          'darts',
          this.state.darts,
        );
      // Scared at a camp: a child would leave it for later.
      if (this.task?.kind === 'camp') {
        this.campPause = this.played + 900;
        this.task = null;
      }
    }
    if (action.type === 'note' && action.message.key === 'msg.noDarts') this.count('no darts');
    const grown = s.dinos.filter(isAdult).length - before.dinos.filter(isAdult).length;
    if (grown > 0) this.count('baby grew up', grown);
  }

  /**
   * The signs over pens: how long each one stays up until the robot has helped (fed, built
   * water, cheered up). Counted as "sign <kind> fixed" and "sign <kind> seconds".
   */
  private watchAlerts() {
    if (this.played < this.alertCheck) return;
    this.alertCheck = this.played + 10;
    const now = new Set<string>();
    for (const pen of this.state.farm.buildings.filter((b) => isPen(b.kind)))
      for (const a of penAlerts(this.state, pen)) now.add(`${pen.id}/${a}`);
    for (const key of now) if (!this.alertsSeen.has(key)) this.alertsSeen.set(key, this.played);
    for (const [key, since] of this.alertsSeen) {
      if (now.has(key)) continue;
      const kind = key.split('/')[1] ?? '?';
      this.count(`sign ${kind} fixed`);
      this.count(`sign ${kind} seconds`, Math.round(this.played - since));
      this.alertsSeen.delete(key);
    }
  }

  /**
   * Moving dinosaurs like a child: a lonely one goes to a pen with friends of its kind, and
   * when an egg is coming to a full pen, a grown-up moves out to make room for the baby.
   */
  private rehome() {
    if (this.played - this.lastRehome < 60) return;
    this.lastRehome = this.played;
    const s = this.state;
    const avg = () => farmStats(this.state).happy;
    for (const d of s.dinos.filter((x) => x.pen !== null)) {
      const now = this.state;
      const me = now.dinos.find((x) => x.id === d.id);
      if (!me || me.pen === null) continue;
      const friendsHere = now.dinos.some(
        (o) => o.id !== me.id && o.pen === me.pen && o.species === me.species,
      );
      if (friendsHere) continue;
      // Only where a place stays free (for a baby), or they would hop back and forth.
      const target = moveTargets(now, me).find(
        (p) =>
          now.dinos.some((o) => o.pen === p.id && o.species === me.species) &&
          now.dinos.filter((o) => o.pen === p.id).length < PEN_CAPACITY - 1,
      );
      if (!target) continue;
      const before = avg();
      this.think(THINK.menu);
      this.dispatch({ type: 'moveDino', id: me.id, pen: target.id });
      this.count('moved a dinosaur to friends');
      this.count('happiness gained by moving', avg() - before);
    }
    for (const pen of this.state.farm.buildings.filter((b) => isPen(b.kind))) {
      if (!penAlerts(this.state, pen).includes('room')) continue;
      const out = this.state.dinos
        .filter((o) => o.pen === pen.id && isAdult(o))
        .map((o) => ({ o, to: moveTargets(this.state, o)[0] }))
        .find((x) => x.to !== undefined);
      if (!out?.to) continue;
      this.think(THINK.menu);
      this.dispatch({ type: 'moveDino', id: out.o.id, pen: out.to.id });
      this.count('moved a dinosaur to make room for a baby');
    }
  }

  /**
   * No room for a new building: move small things (trees, flowers, lanterns, paths, beds)
   * from the middle of the farm to its edge, like a child tidying up, then try again.
   */
  private squeeze(kind: FarmKind): boolean {
    const plot = farmPlotOf(this.state);
    const n = Math.round((plot.half * 2) / 2);
    const mid = (n - 1) / 2;
    const loose = this.state.farm.buildings
      .filter((b) => !isPen(b.kind) && !ITEM[b.kind].inPen && ITEM[b.kind].w * ITEM[b.kind].d <= 6)
      .sort((a, b) => Math.hypot(a.i - mid, a.j - mid) - Math.hypot(b.i - mid, b.j - mid));
    let moved = 0;
    for (const b of loose.slice(0, 4)) {
      const edge: { i: number; j: number }[] = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (Math.min(i, j, n - 1 - i, n - 1 - j) <= 1) edge.push({ i, j });
      edge.sort((a, c) => Math.hypot(c.i - mid, c.j - mid) - Math.hypot(a.i - mid, a.j - mid));
      for (const e of edge) {
        if (Math.hypot(e.i - mid, e.j - mid) <= Math.hypot(b.i - mid, b.j - mid)) break;
        const before = this.state.farm.buildings.find((x) => x.id === b.id);
        this.dispatch({ type: 'relocate', id: b.id, i: e.i, j: e.j, rot: b.rot });
        const after = this.state.farm.buildings.find((x) => x.id === b.id);
        if (after && before && (after.i !== before.i || after.j !== before.j)) {
          this.think(THINK.menu * 2);
          this.count(`moved a ${b.kind} to the edge`);
          moved++;
          break;
        }
      }
      if (moved > 0 && this.buildSpot(kind)) {
        this.count('made room by moving buildings');
        return true;
      }
    }
    return false;
  }

  private gear(): Gear {
    const s = this.state;
    return {
      darts: s.darts,
      nets: s.nets,
      upgrades: s.upgrades,
      mount: mountOf(s),
      poach: { guarded: guardedCamps(s), raid: s.poachers.raid, powered: s.poachers.powered },
      labs: s.flasks,
      diary: s.diary,
      places: s.solvedPlaces,
      digs: s.arch.sites,
      ...(s.pickaxe ? { pickaxe: true } : {}),
    };
  }

  private think(seconds: number) {
    this.thinking += seconds;
  }

  // ------------------------------------------------------------------ the main loop

  /** Plays until the trophy or until `limit` seconds of play. */
  play(limit: number): Report {
    let nextShot = 0;
    let idle = 0;
    let last = -1;
    while (this.played < limit && !this.report.finished) {
      // A guard against a robot loop that never lets the clock move.
      idle = this.played === last ? idle + 1 : 0;
      last = this.played;
      if (idle > 100000)
        throw new Error(
          `robot loop at ${Math.round(this.played)} s: task ${this.task?.kind ?? '-'}, screen ${this.state.screen}, field ${this.state.field ? 'open' : '-'}`,
        );
      if (this.played >= nextShot) {
        this.report.timeline.push(this.snapshot());
        if (process.env.BOT_DEBUG) {
          const sn = this.snapshot();
          console.log(
            `[${Math.round(this.played / 60)} min] ⭐${sn.stars} dinos ${sn.dinos} kinds ${sn.stats.species} buildings ${sn.stats.buildings} happy ${sn.stats.happy} visitors ${sn.stats.visitors} 🪙${sn.coins} 💉${sn.darts} task ${this.task?.kind ?? '-'}`,
          );
        }
        nextShot += 300;
      }
      this.turn();
    }
    this.report.played = Math.round(this.played);
    this.report.forest = Math.round(this.forest);
    this.report.thinking = Math.round(this.thinking);
    const s = this.state;
    this.report.spent = {
      outfit: s.outfit.owned,
      grand: s.farm.buildings.filter((b) => GRAND.includes(b.kind)).map((b) => b.kind),
      collections: [...s.collections],
      coinsEnd: s.coins,
    };
    this.report.labs = { opened: openedCount(s), kinds: this.labKinds };
    this.report.pages = pagesFound(s.diary);
    this.report.places = Object.keys(s.solvedPlaces).length;
    return this.report;
  }

  /** One turn of play: the finale, a puzzle out in the world, the camp, or a step outside. */
  private turn() {
    // The page opens new dig sites as old ones are done; the robot has no page.
    if (this.state.arch.sites.length < sitesWanted(this.state.arch))
      this.dispatch({ type: 'fillDigs', spots: this.world.digSpots() });
    const s = this.state;
    if (s.newKinds.length > 0) {
      // A new kind's big card: a look, and on.
      this.dispatch({ type: 'seenNewKind' });
    } else if (s.poachers.finale) {
      this.report.finished = true;
      this.dispatch({ type: 'closeFinale' });
    } else if (s.arch.museum.inside) {
      this.museumVisit();
    } else if (s.field) {
      this.solveField();
    } else if (s.screen === 'city') {
      this.town();
    } else {
      this.step();
    }
  }

  /**
   * One frame of the real game in a page (`?bot`): read the game, do one turn, and give back
   * the keys to hold for this frame.
   */
  liveTick(dt: number): Partial<SimInput> {
    const live = this.live;
    if (!live || this.report.finished) return NO_INPUT;
    const before = this.state;
    this.state = live.state();
    this.sim = live.sim();
    // Things the page did by itself (a dinosaur caught, a camp freed) count for the report.
    this.watch(before, { type: 'note', message: { key: 'msg.welcome' } });
    // E next to the farm board opens it; a child reads it and closes it again.
    if (this.state.farmMenu) {
      this.boardReads++;
      this.dispatch({ type: 'farmMenu', menu: null });
    }
    this.dt = dt;
    this.liveInput = { ...NO_INPUT };
    this.turn();
    this.report.played = Math.round(this.played);
    this.report.forest = Math.round(this.forest);
    this.report.thinking = Math.round(this.thinking);
    return this.liveInput;
  }

  /** What the live robot is busy with, for the page's report. */
  get doing(): string {
    return this.task?.kind ?? this.state.screen;
  }

  /** One small step in the forest. */
  private step() {
    if (!this.task || this.played - this.task.started > this.task.limit) {
      if (this.task) {
        const to = this.task.target();
        const h = this.sim.hero;
        this.trouble(`gave up: ${this.task.kind} (took over ${this.task.limit} s)`);
        if (process.env.BOT_DEBUG)
          console.log(
            `gave up ${this.task.kind} at ${Math.round(this.played)}: hero ${h.x.toFixed(1)},${h.z.toFixed(1)} target ${to ? `${to.x.toFixed(1)},${to.z.toFixed(1)} d=${dist(h, to).toFixed(1)}` : '-'}`,
          );
        if (process.env.BOT_DEBUG && to) {
          const plot = farmPlotOf(this.state);
          console.log(
            `  farm rect ${JSON.stringify(plot.rect)} grow ${this.state.farm.grow}; near target:`,
            this.state.farm.buildings
              .map((b) => ({ b, r: worldRect(plot, b) }))
              .filter(
                ({ r }) =>
                  Math.abs((r.minX + r.maxX) / 2 - to.x) < 8 &&
                  Math.abs((r.minZ + r.maxZ) / 2 - to.z) < 8,
              )
              .map(
                ({ b, r }) =>
                  `${b.kind}#${b.id} i${b.i} j${b.j} rot${b.rot} x${r.minX}..${r.maxX} z${r.minZ}..${r.maxZ}`,
              ),
          );
        }
        if (process.env.BOT_DEBUG) {
          const h2 = this.sim.hero;
          const rects = farmLink(this.state, farmPlotOf(this.state)).rects.filter(
            (r) => r.minX < h2.x + 3 && r.maxX > h2.x - 3 && r.minZ < h2.z + 3 && r.maxZ > h2.z - 3,
          );
          console.log('  farm walls near hero', JSON.stringify(rects));
          console.log('  world solids near hero', JSON.stringify(this.world.solidsNear(h2, 3)));
          console.log('  route', JSON.stringify(this.route?.points.slice(0, 6)));
          console.log(
            '  wild near hero',
            JSON.stringify(
              this.sim.hunt.wild
                .filter((d) => dist(d, h2) < 30)
                .map((d) => [d.species, d.mode, Math.round(dist(d, h2))]),
            ),
            'message',
            this.state.message?.key,
          );
        }
        this.count(`gave up ${this.task.kind}`);
        if (this.task.kind === 'build') this.buildPause = this.played + 600;
      }
      this.task = this.plan();
    }
    const task = this.task;
    const hero = this.sim.hero;
    const to = task.target();
    let input: SimInput = { ...NO_INPUT };
    if (!to) {
      this.task = null;
    } else if (dist(hero, to) > task.near) {
      input = this.walk(to, task.run ?? false);
    } else {
      // At the target: face it (for darts and building) and let the task act.
      const turn = wrap(heading(hero, to) - hero.angle);
      input = { ...NO_INPUT, turn: Math.max(-1, Math.min(1, turn * 3)) };
      this.input = input;
      if (task.arrived()) this.task = null;
      input = this.input;
    }
    const kind = task.kind;
    this.report.taskTime[kind] = (this.report.taskTime[kind] ?? 0) + this.dt;
    this.advance(input);
  }

  private advance(input: SimInput) {
    // In a page the game itself walks the hero with this input, and sends its events.
    if (this.live) {
      this.liveInput = input;
      this.forest += this.dt;
      return;
    }
    const result = stepSim(
      this.world,
      this.sim,
      input,
      DT,
      this.rng,
      this.gear(),
      farmLink(this.state, farmPlotOf(this.state)),
    );
    this.sim = result.sim;
    this.forest += DT;
    for (const e of result.events) this.dispatch(actionFor(e));
    this.watchAlerts();
    // E next to the farm board opens it; a child reads it and closes it again.
    if (this.state.farmMenu) {
      this.boardReads++;
      this.dispatch({ type: 'farmMenu', menu: null });
    }
  }

  /** Walking towards a point along a found path; a sidestep when stuck all the same. */
  private walk(to: Vec2, run: boolean): SimInput {
    const hero = this.sim.hero;
    const st = this.stuck;
    if (dist(hero, st.at) > 1.5) {
      st.at = { x: hero.x, z: hero.z };
      st.since = this.forest;
      st.tries = 0;
    }
    const stuck = this.forest - st.since > 3;
    if (stuck) {
      st.since = this.forest;
      st.tries++;
      this.count('replan (stuck)');
      // BOT_STUCK=1: where the robot stands still, and where it wanted to go.
      if (process.env.BOT_STUCK)
        console.log(
          'STUCK',
          Math.round(this.forest),
          hero.x,
          hero.z,
          '->',
          to.x,
          to.z,
          this.task?.kind,
        );
      // Stuck in one spot for long at the farm: the way the map shows is too narrow to walk.
      if (st.tries >= 8) {
        st.tries = 0;
        this.walledIn();
      }
      if (st.tries >= 3) {
        st.dodge = this.forest + 1.5;
        st.dodgeTurn = this.rng.next() < 0.5 ? 1 : -1;
        this.count('dodge');
      }
    }
    if (st.dodge > this.forest) return { ...NO_INPUT, forward: 1, turn: st.dodgeTurn };
    const r = this.route;
    const old = !r || r.points.length === 0 || this.forest - r.made > 20;
    const moved = r !== null && dist(r.goal, to) > 3 && this.forest - r.made > 1;
    if (old || moved || stuck) {
      this.route = {
        goal: { x: to.x, z: to.z },
        points: findPath(this.world, hero, to, farmLink(this.state, farmPlotOf(this.state)).rects),
        made: this.forest,
      };
      this.count('paths planned');
      if (pathState.failed) this.walledIn();
    }
    const points = this.route?.points ?? [to];
    while (points.length > 1 && dist(hero, points[0] ?? to) < 0.7) points.shift();
    const wp = points[0] ?? to;
    const turn = wrap(heading(hero, wp) - hero.angle);
    const forward = Math.abs(turn) > 1.2 ? 0.15 : 1;
    return { ...NO_INPUT, forward, turn: Math.max(-1, Math.min(1, turn * 2.5)), run };
  }

  /** No way out: like a child, take away the nearest farm building (build mode, Remove). */
  private walledIn() {
    const plot = farmPlotOf(this.state);
    const hero = this.sim.hero;
    if (Math.abs(hero.x - plot.x) > plot.half + 6 || Math.abs(hero.z - plot.z) > plot.half + 6)
      return;
    const link = farmLink(this.state, plot);
    const loose = this.state.farm.buildings.filter((b) => !isPen(b.kind) && !ITEM[b.kind].inPen);
    // Only pens around: then a pen has to go (its dinosaurs become homeless).
    const pool = loose.length > 0 ? loose : this.state.farm.buildings.filter((b) => isPen(b.kind));
    const near = pool
      .map((b) => {
        const spot = link.spots.find((f) => f.use === 'building' && f.id === b.id);
        const a = spot?.area;
        const c = a
          ? {
              x: Math.max(a.minX, Math.min(a.maxX, hero.x)),
              z: Math.max(a.minZ, Math.min(a.maxZ, hero.z)),
            }
          : hero;
        return { b, d: dist(c, hero) };
      })
      .sort((x, y) => x.d - y.d)[0];
    if (!near) return;
    this.think(THINK.menu * 3);
    this.dispatch({ type: 'demolish', id: near.b.id });
    this.count(`walled in: removed ${near.b.kind}`);
    this.trouble(`walled in by own buildings — removed a ${near.b.kind} to get out`);
    this.route = null;
  }

  private press(extra: Partial<SimInput>) {
    this.input = { ...this.input, ...extra };
  }

  // ------------------------------------------------------------------ choosing what to do

  private newTask(kind: string, partial: Omit<Task, 'kind' | 'started'>): Task {
    this.count(`task ${kind}`);
    return { kind, started: this.played, ...partial };
  }

  private plan(): Task {
    this.buddyCare();
    const s = this.state;
    const hero = this.sim.hero;

    // Spare coins and materials for a grand decoration: put it up before the long trip.
    const grand = this.played < this.buildPause ? null : this.grandBuild();
    if (grand && this.canPay(grand)) {
      const t = this.buildTask(grand);
      if (t) return t;
    }
    // The trophy: the Dark Town opens at five stars.
    if (s.farm.stars >= DARK_STARS && !s.poachers.won) {
      const t = this.campTask(DARK_CAMP);
      if (t) return t;
    }
    // A lost lab close by wherever the last task ended: open its flask (a child would never
    // walk past one).
    const lab = this.labTask();
    if (lab) return lab;
    // A diary page lying right here: pick it up (no detour for it).
    const page = this.pageTask();
    if (page) return page;
    // A mystery place on the way whose puzzle is not solved yet.
    const place = this.placeTask();
    if (place) return place;
    // Bones in the bag: to the museum, to put them on the skeletons.
    if (this.museumWorth() && (this.given.get('museum') ?? 0) <= this.played)
      return this.museumTask();
    // A dig site on the way: dig it out.
    const dig = this.digTask();
    if (dig) return dig;
    // Tracks right here: see whose they are (a child would).
    const trail = this.trailTask();
    if (trail) return trail;
    // Build what the next star needs, if we can pay for it.
    const build = this.played < this.buildPause ? null : this.nextBuild();
    if (build && this.canPay(build)) {
      const t = this.buildTask(build);
      if (t) return t;
    }
    // A new kind is what the next star waits for: look for one that is close.
    const goal = STAR_GOALS.find((g) => g.stars === s.farm.stars + 1);
    if (goal && this.stats().species < goal.need.species) {
      const prey = this.prey();
      if (prey && this.wanted(prey) >= 3 && dist(prey, hero) < 90) return this.huntTask(prey);
    }
    this.rehome();
    // Collect from the farm now and then (ticket booth, garden, pond) and fill the feeders;
    // sooner when a sign over a pen says its feeder is almost empty.
    const hungrySign = s.farm.buildings.some(
      (b) =>
        isPen(b.kind) &&
        penAlerts(s, b).includes('food') &&
        (b.kind === 'penPlants' ? s.veg : s.food) > 0,
    );
    // With an auto-feeder the farm looks after itself: a round now and then for the garden
    // and the ticket booth.
    const helped = s.farm.buildings.some((b) => b.kind === 'autoFeeder');
    const wait = hungrySign ? 60 : helped ? 480 : 240;
    if (this.played - this.lastFarm > wait && s.farm.buildings.length > 0) return this.farmRound();
    // The town: buy, claim quests, feed babies, work for coins.
    if (this.wantsTown()) return this.townTask();
    // Short of darts: only the shop sells them.
    if (s.darts < 6 && this.canBuyDarts()) return this.townTask();
    // Short of materials: planks from a tree, metal from a mine's vein (with a pickaxe).
    if (build && s.planks < ITEM[build].cost.planks) {
      const t = this.treeTask();
      if (t) return t;
    }
    if (build && s.metal < ITEM[build].cost.metal && s.pickaxe) {
      const t = this.mineTask();
      if (t) return t;
    }
    // Free a camp once the farm has room and we have darts.
    if (s.farm.stars >= 1 && s.darts >= 10 && this.played >= this.campPause) {
      const camp = FOREST_CAMPS.filter((c) => !s.poachers.camps[c]?.freed)
        .map((c) => this.world.landmarks.camps[c])
        .filter((c) => c !== undefined)
        .sort((a, b) => dist(a, hero) - dist(b, hero))[0];
      if (camp) {
        const t = this.campTask(camp.id);
        if (t) return t;
      }
    }
    // Hunt what the farm needs.
    const prey = this.prey();
    if (prey) return this.huntTask(prey);
    if (s.darts < 12 && this.canBuyDarts()) return this.townTask();
    return this.exploreTask();
  }

  // ------------------------------------------------------------------ hunting

  /** Kinds the farm still wants: missing kinds first, then rare colours, then friends. */
  private wanted(d: WildDino): number {
    const s = this.state;
    if (d.guard !== undefined || d.raid !== undefined) return 0;
    const have = s.dinos.filter((x) => x.species === d.species).length;
    if (!this.roomFor(d.species)) return 0;
    if (have === 0) return 3;
    if (d.color !== 'normal') return 3;
    if (have === 1) return 2;
    return s.dinos.length < (STAR_GOALS[DARK_STARS - 1]?.need.dinos ?? 10) + 2 ? 1 : 0;
  }

  /** A pen of its kind with a free place (or one we could build). */
  private roomFor(species: Species): boolean {
    const kind = penFor(species);
    const s = this.state;
    if (s.farm.stars < ITEM[kind].stars) return false;
    const pens = s.farm.buildings.filter((b) => b.kind === kind);
    // A new kind is always welcome (a child would build another pen for it).
    if (!s.dinos.some((d) => d.species === species)) return true;
    const living = s.dinos.filter((d) => pens.some((p) => p.id === d.pen)).length;
    return living < pens.length * PEN_CAPACITY;
  }

  private prey(): WildDino | null {
    const hero = this.sim.hero;
    let best: WildDino | null = null;
    let score = 0;
    for (const d of this.sim.hunt.wild) {
      if (d.mode === 'sleep') continue;
      const w = this.wanted(d);
      if (w === 0 || needOf(d) > this.state.darts) continue;
      if ((this.given.get(d.id) ?? 0) > this.played) continue;
      const sc = w / (20 + dist(hero, d));
      if (sc > score) {
        score = sc;
        best = d;
      }
    }
    return best;
  }

  private huntTask(prey: WildDino): Task {
    const id = prey.id;
    const find = () => this.sim.hunt.wild.find((d) => d.id === id) ?? null;
    const range = () => (this.state.upgrades.range ? LONG_RANGE : DART_RANGE) - 4;
    let shots = 0;
    const task = this.newTask('hunt', {
      target: () => find(),
      near: 0,
      limit: 150,
      arrived: () => false,
    });
    // Walk up to dart range (a running hero scares them off), then shoot; once asleep, catch.
    task.target = () => {
      const d = find();
      if (!d) {
        this.given.set(id, this.played + 120);
        return null;
      }
      task.near = d.mode === 'sleep' ? catchDistance(d) - 0.3 : range();
      return d;
    };
    task.arrived = () => {
      const d = find();
      if (!d) return true;
      if (d.mode === 'sleep') {
        this.snapPhoto(d);
        this.press({ interact: true });
        return !this.sim.hunt.wild.some((w) => w.id === id && w.mode === 'sleep');
      }
      const off = Math.abs(wrap(heading(this.sim.hero, d) - this.sim.hero.angle));
      if (off < 0.3) {
        this.press({ fire: true });
        shots++;
        if (shots > 400) {
          this.given.set(id, this.played + 300);
          return true;
        }
      }
      return false;
    };
    return task;
  }

  /** A photo of a sleeping dinosaur before catching it, while a photo quest waits. */
  private snapPhoto(d: WildDino) {
    const s = this.state;
    const wanted = s.quests.some((q) => q.kind.startsWith('photo') && !questDone(s, q));
    if (!wanted || s.photos.some((p) => p.id === this.played)) return;
    this.report.photos++;
    this.dispatch({
      type: 'photo',
      id: this.played,
      shot: {
        species: d.species,
        color: d.color,
        sleep: true,
        night: dayLight(this.sim.time).isNight,
        biome: this.world.biome(d.x, d.z),
      },
    });
  }

  // ------------------------------------------------------------------ things in the world

  private nearest<T extends Vec2>(list: T[]): T | null {
    const hero = this.sim.hero;
    let best: T | null = null;
    for (const x of list) if (!best || dist(hero, x) < dist(hero, best)) best = x;
    return best;
  }

  /** The way into a building: a point in front of its door, then the box. */
  private viaDoor(p: Vec2): Vec2 {
    const b = this.world.buildingAt(p);
    if (!b) return p;
    const hero = this.sim.hero;
    const inside =
      hero.x > b.rect.minX && hero.x < b.rect.maxX && hero.z > b.rect.minZ && hero.z < b.rect.maxZ;
    if (inside) return p;
    const door = { x: b.x, z: b.z + b.doorSide * (b.d / 2 + 1.2) };
    // Step inside once close to the door: tasks count "arrived" from 1.9 m, so this must be wider.
    const doorway = { x: b.x, z: b.z + b.doorSide * (b.d / 2 - 1) };
    if (dist(hero, doorway) < 2.2) return p;
    return dist(hero, door) < 2.2 ? doorway : door;
  }

  private townTask(): Task {
    return this.newTask('town', {
      target: () => this.world.landmarks.home.gate,
      near: 2.5,
      limit: 600,
      arrived: () => {
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** Darts come only from the shop: worth the walk when there is money and no recent visit. */
  private canBuyDarts(): boolean {
    const price = shopPrice(this.state, 'darts', HOME_PRICE_FACTOR);
    return price !== null && this.state.coins >= price && this.played - this.lastTown > 60;
  }

  /** A lost lab within reach whose flask is still closed: walk in and press E at the flask. */
  private labTask(): Task | null {
    const s = this.state;
    const hero = this.sim.hero;
    const site = this.world
      .labs()
      .filter(
        (l) =>
          !s.flasks[flaskId(l)] &&
          dist(l, hero) < LAB_DETOUR &&
          (this.given.get(flaskId(l)) ?? 0) <= this.played,
      )
      .sort((a, b) => dist(a, hero) - dist(b, hero))[0];
    if (!site) return null;
    const flask = this.world
      .chunksNear(site, 10)
      .flatMap((c) => c.flasks)
      .find((f) => f.id === flaskId(site));
    if (!flask) return null;
    return this.newTask('lab', {
      target: () => this.viaDoor(flask),
      near: 1.9,
      limit: 240,
      arrived: () => {
        if (dist(this.sim.hero, flask) > 2.3) return false;
        this.given.set(flask.id, this.played + 120);
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** A small farm dinosaur comes along (a child would love that), and gets a meal now and then. */
  private buddyCare() {
    const s = this.state;
    if (s.buddy === null) {
      const d = s.dinos.find((x) => canBuddy(x));
      if (d) {
        this.dispatch({ type: 'buddy', id: d.id });
        this.count('buddy along');
      }
      return;
    }
    const d = s.dinos.find((x) => x.id === s.buddy);
    if (!d || isAdult(d) || this.played < this.buddyFedAt + 120) return;
    if (s.veg + s.food < 12) return;
    this.buddyFedAt = this.played;
    this.dispatch({ type: 'feedBuddy' });
    this.count('buddy fed');
  }

  private buddyFedAt = 0;

  /** A mystery place near the way whose puzzle (or stash) waits: walk in and press E. */
  private placeTask(): Task | null {
    const s = this.state;
    const hero = this.sim.hero;
    const night = dayLight(this.sim.time).isNight;
    const site = this.world
      .mysteries()
      .filter(
        (m) =>
          m.kind !== 'bones' &&
          !s.solvedPlaces[placeKey(m.id, m.kind, night)] &&
          dist(m, hero) < PLACE_DETOUR &&
          (this.given.get(`place:${m.id}`) ?? 0) <= this.played,
      )
      .sort((a, b) => dist(a, hero) - dist(b, hero))[0];
    if (!site) return null;
    return this.newTask('mystery place', {
      target: () => site,
      near: 1.5,
      limit: 180,
      arrived: () => {
        if (dist(this.sim.hero, site) > 3) return false;
        this.given.set(`place:${site.id}`, this.played + 90);
        this.press({ interact: true });
        return true;
      },
    });
  }

  /**
   * A dig site near the way: walk up, press E, and the dig opens (solved like a place). The
   * first two digs are worth a trip of their own (a child wants to try the new thing).
   */
  private digTask(): Task | null {
    const hero = this.sim.hero;
    const reach = this.state.arch.digs < 2 ? DIG_TRIP : PLACE_DETOUR;
    const site = this.state.arch.sites
      .filter((d) => dist(d, hero) < reach && (this.given.get(`dig:${d.id}`) ?? 0) <= this.played)
      .sort((a, b) => dist(a, hero) - dist(b, hero))[0];
    if (!site) return null;
    // No shovel and brush yet: first to the old museum for them.
    if (!this.state.arch.tools) return this.museumTask();
    return this.newTask('dig site', {
      target: () => site,
      near: 1.5,
      limit: 180,
      arrived: () => {
        if (dist(this.sim.hero, site) > 2.5) return false;
        this.given.set(`dig:${site.id}`, this.played + 90);
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** To the museum door and in (E). */
  private museumTask(): Task {
    const door = this.world.landmarks.museum.door;
    return this.newTask('museum', {
      target: () => door,
      near: 1.5,
      limit: 240,
      arrived: () => {
        if (dist(this.sim.hero, door) > 3) return false;
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** The hall to repair now (the one with most bones waiting), if there is plenty to pay. */
  private hallToRepair(): HallId | null {
    const s = this.state;
    const waiting = new Map<HallId, number>();
    for (const id of bonesToPlace(s.arch)) {
      const b = boneOf(id);
      if (b) waiting.set(hallOf(b.species), (waiting.get(hallOf(b.species)) ?? 0) + 1);
    }
    const hall = [...waiting.entries()]
      .filter(([h]) => h !== 'entrance' && !s.arch.museum.open.includes(h))
      .sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!hall || hall === 'entrance') return null;
    const c = HALL_COST[hall];
    return s.coins >= c.coins + SPARE_COINS && s.planks >= c.planks && s.metal >= c.metal
      ? hall
      : null;
  }

  /** Enough bones for an open hall, or a hall to repair for them. */
  private museumWorth(): boolean {
    const a = this.state.arch;
    const ready = bonesToPlace(a).filter((id) => {
      const b = boneOf(id);
      return b !== null && a.museum.open.includes(hallOf(b.species));
    });
    return ready.length >= MUSEUM_BONES || this.hallToRepair() !== null;
  }

  /**
   * Inside the museum: a walk round the halls, the tools from the table, a hall repaired when
   * there is plenty to pay with (the one with most bones waiting), the bones put on, and out.
   */
  private museumVisit() {
    this.given.set('museum', this.played + 1200);
    if (!this.state.arch.tools) {
      this.dispatch({ type: 'takeTools' });
      this.count('took the tools in the museum');
    }
    const repair = this.hallToRepair();
    if (repair) {
      this.dispatch({ type: 'repairHall', hall: repair });
      this.count(`repaired hall ${repair}`);
    }
    for (const id of bonesToPlace(this.state.arch)) {
      const b = boneOf(id);
      if (!b || !this.state.arch.museum.open.includes(hallOf(b.species))) continue;
      this.dispatch({ type: 'placeBone', id });
      this.think(10);
      this.count('bones put on skeletons');
    }
    this.count('museum visits');
    this.think(THINK.museum);
    this.dispatch({ type: 'leaveMuseum' });
  }

  /** The 🐾 sign of tracks a few steps away, not studied yet: press E there. */
  private trailTask(): Task | null {
    const hero = this.sim.hero;
    const trail = this.nearest(
      this.world
        .chunksNear(hero, TRAIL_REACH)
        .flatMap((c) => c.trails)
        .filter((t) => dist(t, hero) < TRAIL_REACH && !this.given.has(t.id)),
    );
    if (!trail) return null;
    return this.newTask('study tracks', {
      target: () => trail,
      near: 1.2,
      limit: 40,
      arrived: () => {
        this.given.set(trail.id, Number.POSITIVE_INFINITY);
        if (dist(this.sim.hero, trail) > 2) return false;
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** A diary page a few steps away (in the house or lab the robot is in): pick it up. */
  private pageTask(): Task | null {
    const s = this.state;
    const hero = this.sim.hero;
    const pages = this.world
      .chunksNear(hero, PAGE_REACH)
      .flatMap((c) => c.pages)
      .filter(
        (p) =>
          dist(p, hero) < PAGE_REACH &&
          pageWaits(s.diary, p.id) &&
          (this.given.get(p.id) ?? 0) <= this.played,
      );
    const page = this.nearest(pages);
    if (!page) return null;
    return this.newTask('diary page', {
      target: () => this.viaDoor(page),
      near: 1.4,
      limit: 60,
      arrived: () => {
        if (dist(this.sim.hero, page) > 1.8) return false;
        this.given.set(page.id, this.played + 600);
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** The nearest tree to cut for planks: walk up to its trunk and swing the axe. */
  private treeTask(): Task | null {
    const t = this.sim.time;
    const hero = this.sim.hero;
    const cut = this.sim.cut ?? {};
    const trees = this.world
      .chunksNear(hero, 90)
      .flatMap((c) => c.trees)
      .filter(
        (tr) =>
          WOODY.has(tr.kind) &&
          !treeGone(cut, tr.id, t) &&
          (this.given.get(tr.id) ?? 0) <= this.played &&
          this.world.height(tr.x, tr.z) > WATER_LEVEL,
      );
    const tree = this.nearest(trees);
    if (!tree) return null;
    const away = dist(hero, tree) || 1;
    const spot = {
      x: tree.x + ((hero.x - tree.x) / away) * (tree.r + 0.7),
      z: tree.z + ((hero.z - tree.z) / away) * (tree.r + 0.7),
    };
    return this.newTask('planks', {
      target: () => spot,
      near: 0.9,
      limit: 240,
      arrived: () => {
        this.given.set(tree.id, this.played + 60);
        this.press({ interact: true });
        return true;
      },
    });
  }

  /** The nearest mine with a vein grown back: into the tunnel, to the vein, dig. */
  private mineTask(): Task | null {
    const t = this.sim.time;
    const hero = this.sim.hero;
    const mined = this.sim.mined ?? {};
    const mine = [...this.world.mines]
      .filter((m) => (this.given.get(`mine${m.id}`) ?? 0) <= this.played)
      .sort((a, b) => dist(a, hero) - dist(b, hero))[0];
    if (!mine || dist(mine, hero) > 900) return null;
    const k = MINE_VEINS.findIndex((_, i) => {
      const key = veinKey(mine.id, i);
      const at = mined[key];
      if ((this.given.get(key) ?? 0) > this.played) return false;
      return at === undefined || t - at >= VEIN_REGROW;
    });
    const vein = MINE_VEINS[k];
    if (!vein) {
      this.given.set(`mine${mine.id}`, this.played + 300);
      return null;
    }
    const spot = toWorld(mine, { x: vein.x + vein.out.x * 1.1, z: vein.z + vein.out.z * 1.1 });
    const key = veinKey(mine.id, k);
    return this.newTask('metal', {
      target: () => spot,
      near: 0.7,
      limit: 360,
      arrived: () => {
        // Face the vein, then dig.
        const at = toWorld(mine, vein);
        const turn = wrap(heading(this.sim.hero, at) - this.sim.hero.angle);
        if (Math.abs(turn) > 0.3) {
          this.input = { ...NO_INPUT, turn: Math.max(-1, Math.min(1, turn * 3)) };
          return false;
        }
        this.given.set(key, this.played + 30);
        this.press({ interact: true });
        return true;
      },
    });
  }

  /**
   * Where a kind the farm still lacks (or a rare colour) lives: the Dinopedia tells a child
   * "lives by the water", "far from home", so they head for such a place.
   */
  private wantedSpot(): Vec2 | null {
    const s = this.state;
    const hero = this.sim.hero;
    const goal = STAR_GOALS.find((g) => g.stars === s.farm.stars + 1);
    if (!goal) return null;
    const stats = this.stats();
    const missing = (Object.keys(SPECIES) as Species[]).filter(
      (k) => !s.dinos.some((d) => d.species === k) && this.roomFor(k),
    );
    const rare = stats.rare < goal.need.rare;
    if (stats.species >= goal.need.species && !rare) return null;
    // Looking far is slow (the world is made chunk by chunk): not more than every 20 s.
    if (this.played < this.spotScanAt) return null;
    this.spotScanAt = this.played + 20;
    let best: (Vec2 & { id: string }) | null = null;
    for (const d of this.spotsNear(hero, 420)) {
      if (this.visited.has(d.id)) continue;
      if (!missing.includes(d.species) && !(rare && d.color !== 'normal')) continue;
      if (!best || dist(d, hero) < dist(best, hero)) best = d;
    }
    if (best) this.visited.add(best.id);
    return best;
  }

  /** Dinosaur places around (they never change, so each chunk is read once). */
  private spotsNear(p: Vec2, r: number): DinoSpot[] {
    const out: DinoSpot[] = [];
    const lo = (v: number) => Math.floor((v - r) / CHUNK_SIZE);
    const hi = (v: number) => Math.floor((v + r) / CHUNK_SIZE);
    for (let cx = lo(p.x); cx <= hi(p.x); cx++)
      for (let cz = lo(p.z); cz <= hi(p.z); cz++) {
        const key = `${cx},${cz}`;
        let spots = this.spotCache.get(key);
        if (!spots) {
          spots = this.world.chunk(cx, cz).dinoSpots;
          this.spotCache.set(key, spots);
        }
        out.push(...spots);
      }
    return out;
  }

  private exploreTask(): Task {
    const hero = this.sim.hero;
    const spot = this.wantedSpot();
    if (spot) {
      this.explore = { x: spot.x, z: spot.z };
      return this.newTask('explore', {
        target: () => spot,
        near: 20,
        limit: 90 + dist(hero, spot) / 2,
        arrived: () => true,
      });
    }
    if (!this.explore || dist(hero, this.explore) < 10) {
      const a = this.rng.next() * Math.PI * 2;
      const r = 120 + this.rng.next() * 150;
      // Stay within half a kilometre of home, like a child would.
      const home = this.world.landmarks.home;
      const p = { x: hero.x + Math.sin(a) * r, z: hero.z + Math.cos(a) * r };
      const far = dist(p, home);
      this.explore =
        far > 500
          ? { x: home.x + ((p.x - home.x) * 400) / far, z: home.z + ((p.z - home.z) * 400) / far }
          : p;
    }
    const goal = this.explore;
    return this.newTask('explore', {
      target: () => goal,
      near: 8,
      limit: 60 + dist(hero, goal) / 2,
      arrived: () => true,
    });
  }

  // ------------------------------------------------------------------ poachers' camps

  private campTask(camp: number): Task | null {
    const { camps, dark } = this.world.landmarks;
    const where = camp === DARK_CAMP ? dark.gate : camps[camp];
    if (!where) return null;
    if (process.env.BOT_DEBUG && (this.report.counts['task camp'] ?? 0) % 500 === 3)
      console.log(
        'CAMP',
        camp,
        JSON.stringify(where),
        JSON.stringify(this.sim.hero),
        this.state.message?.key,
        JSON.stringify(
          this.sim.hunt.wild
            .filter((d) => d.guard !== undefined)
            .map((d) => [d.guard, d.mode, Math.round(dist(d, where))]),
        ),
      );
    // Guards first: put every awake guard of this camp to sleep.
    // In the Dark Town yard: the smallest awake guard first.
    // (The game compares real sizes: a baby is half as big.)
    const guard = this.sim.hunt.wild
      // (In the yard every awake guard counts, also one that wandered off on steep ground:
      // the game checks them all, so a far small one must sleep before a near big one.)
      .filter(
        (d) =>
          d.guard === camp && d.mode !== 'sleep' && (camp === DARK_CAMP || dist(d, where) < 60),
      )
      .sort((a, b) => sizeOf(a) - sizeOf(b))[0];
    if (guard && dist(this.sim.hero, where) < 70) {
      if (this.state.darts < needOf(guard)) return this.canBuyDarts() ? this.townTask() : null;
      const t = this.huntTask(guard);
      t.kind = 'camp guard';
      t.arrived = (() => {
        const id = guard.id;
        return () => {
          const d = this.sim.hunt.wild.find((w) => w.id === id);
          if (!d || d.mode === 'sleep') return true;
          // A smaller guard woke up again meanwhile: that one first (choose again).
          if (outOfOrder(this.sim.hunt.wild, d)) return true;
          const off = Math.abs(wrap(heading(this.sim.hero, d) - this.sim.hero.angle));
          // The dart flies to whatever the sight is on: only when that is this guard.
          const aimed = aimTarget(this.sim.hunt, this.sim.hero, this.gear());
          if (off < 0.3 && aimed?.id === id) this.press({ fire: true });
          return false;
        };
      })();
      return t;
    }
    return this.newTask(camp === DARK_CAMP ? 'dark town' : 'camp', {
      target: () => where,
      near: camp === DARK_CAMP ? 2.5 : CAMP_RADIUS + 2.6,
      limit: 400,
      arrived: () => {
        this.press({ interact: true });
        return true;
      },
    });
  }

  // ------------------------------------------------------------------ the farm

  private stats(): FarmStats {
    return farmStats(this.state);
  }

  /** The next building to put up, by what the next star (and the dinosaurs) need. */
  /** Rich: one grand decoration of each kind (a child would show them off). */
  private grandBuild(): FarmKind | null {
    const s = this.state;
    return (
      GRAND.find(
        (k) =>
          s.farm.stars >= ITEM[k].stars &&
          !s.farm.buildings.some((b) => b.kind === k) &&
          s.coins >= ITEM[k].cost.coins + SPARE_COINS,
      ) ?? null
    );
  }

  private nextBuild(): FarmKind | null {
    const s = this.state;
    const b = s.farm.buildings;
    const count = (k: FarmKind) => b.filter((x) => x.kind === k).length;
    const unlocked = (k: FarmKind) => s.farm.stars >= ITEM[k].stars;
    // Grown-ups and babies in pens; homeless babies are left out (a child would not build
    // pen after pen for a heap of babies), and at most four pens of a kind.
    const diet = (pen: FarmKind) =>
      s.dinos.filter((x) => penFor(x.species) === pen && (isAdult(x) || x.pen !== null)).length;
    const goal = STAR_GOALS.find((g) => g.stars === s.farm.stars + 1);
    // The next star wants visitors: the ticket booth comes before more pens.
    const firstPens = count('penPlants') > 0 && (count('penMeat') > 0 || diet('penMeat') === 0);
    if (goal && goal.need.visitors > 0 && firstPens && unlocked('kassa') && count('kassa') === 0)
      return 'kassa';
    // The lab, as soon as it opens: a child wants to make new kinds.
    if (unlocked('lab') && count('lab') === 0 && firstPens) return 'lab';
    // Pens for everyone, with a free place.
    for (const [kind, n] of [
      ['penPlants', diet('penPlants')],
      ['penMeat', diet('penMeat')],
      ['penPool', diet('penPool')],
    ] as const) {
      if (!unlocked(kind)) continue;
      if (count(kind) === 0 && (kind === 'penPlants' || n > 0)) return kind;
      if (n >= count(kind) * PEN_CAPACITY && n > 0 && count(kind) < 4) return kind;
    }
    // Less farm work, more time out hunting: a pump for the water, a feeder for the food.
    const pens = b.filter((x) => isPen(x.kind));
    if (pens.length >= 2 && unlocked('pump') && count('pump') === 0) return 'pump';
    if (pens.length >= 3 && unlocked('autoFeeder') && count('autoFeeder') === 0)
      return 'autoFeeder';
    // Water and toys in every pen.
    for (const pen of pens) {
      const inside = b.filter((x) => x !== pen && isInside(x, pen));
      const watered = inside.some((x) => x.kind === 'trough') || pumpNear(b, pen);
      if (!watered && unlocked('trough')) return 'trough';
      if (!inside.some((x) => x.kind === 'playground') && unlocked('playground'))
        return 'playground';
    }
    const grand = this.grandBuild();
    if (grand) return grand;
    if (!goal || this.stats().buildings >= goal.need.buildings) {
      if (unlocked('kassa') && count('kassa') === 0) return 'kassa';
      return null;
    }
    // Useful things first, then pretty ones (they also make dinosaurs happier).
    const order: FarmKind[] = [
      'garden',
      'kassa',
      'pump',
      'autoFeeder',
      'incubator',
      'lab',
      'flowers',
      'tree',
      'pond',
      'lantern',
      'fountain',
      'tower',
      'garden',
      'flowers',
      'tree',
    ];
    const wantedOnce = new Set<FarmKind>([
      'kassa',
      'pump',
      'autoFeeder',
      'incubator',
      'pond',
      'tower',
      'fountain',
      'lab',
    ]);
    for (const k of order) {
      if (!unlocked(k)) continue;
      if (wantedOnce.has(k) && count(k) > 0) continue;
      if (count(k) >= 3) continue;
      return k;
    }
    return 'flowers';
  }

  private canPay(kind: FarmKind): boolean {
    const { cost } = ITEM[kind];
    const s = this.state;
    return s.coins >= cost.coins && s.planks >= cost.planks && s.metal >= cost.metal;
  }

  /** Where to stand to build `kind`: tried on a grid over the farm, like a child would. */
  private buildSpot(
    kind: FarmKind,
  ): { hero: Vec2 & { angle: number }; rot: Rot; spot: Spot } | null {
    const plot = farmPlotOf(this.state);
    const s = this.state;
    const inPen = ITEM[kind].inPen;
    const pens = s.farm.buildings.filter((b) => isPen(b.kind));
    const step = 2;
    let best: { hero: Vec2 & { angle: number }; rot: Rot; spot: Spot; score: number } | null = null;
    for (let x = -plot.half + 2; x <= plot.half - 2; x += step) {
      for (let z = -plot.half + 2; z <= plot.half - 2; z += step) {
        for (let a = 0; a < 4; a++) {
          const hero = { x: plot.x + x, z: plot.z + z, angle: (a * Math.PI) / 2 };
          for (const rot of [0, 1] as Rot[]) {
            const p = previewBuild(s, plot, { ...openBuild(), kind, rot }, hero);
            if (!p.ok || !p.spot) continue;
            const spot = p.spot;
            let score = -Math.hypot(x, z) * 0.1;
            // Keep a lane of one cell around every building, or the hero gets walled in.
            if (!inPen) {
              const c = cellsOf(spot);
              const crowded = s.farm.buildings.some((o) => {
                if (ITEM[o.kind].inPen) return false;
                const oc = cellsOf(o);
                return c.i0 - 1 < oc.i1 && oc.i0 < c.i1 + 1 && c.j0 - 1 < oc.j1 && oc.j0 < c.j1 + 1;
              });
              if (crowded) continue;
            }
            if (inPen) {
              const pen = pens.find(
                (pn) =>
                  isInside(spot, pn) &&
                  !s.farm.buildings.some((o) => o.kind === kind && isInside(o, pn)),
              );
              if (!pen) continue;
              score += 100;
            }
            // The pump and the auto-feeder look after the pens near them: as many as can be.
            if (kind === 'pump' || kind === 'autoFeeder') {
              const reach = kind === 'pump' ? PUMP_CELLS : AUTO_FEED_CELLS;
              score += pens.filter((pn) => cellGap(spot, pn) <= reach).length * 50;
            }
            if (!best || score > best.score) best = { hero, rot, spot, score };
          }
        }
      }
    }
    return best ? { hero: best.hero, rot: best.rot, spot: best.spot } : null;
  }

  private buildTask(kind: FarmKind): Task | null {
    let spot = this.buildSpot(kind);
    if (!spot && this.squeeze(kind)) spot = this.buildSpot(kind);
    if (!spot) {
      this.trouble(`no room on the farm for ${kind}`);
      this.count(`no room ${kind}`);
      this.wantLand = true;
      // Do something else for a while (the town sells land).
      this.buildPause = this.played + 60;
      return null;
    }
    const goal = spot.hero;
    return this.newTask('build', {
      target: () => goal,
      near: 0.8,
      limit: 300,
      arrived: () => {
        // Pressing E here builds on the spot that was chosen (as the preview showed it).
        const hero = { ...this.sim.hero };
        this.think(THINK.menu);
        const before = this.state.farm.buildings.length;
        const { i, j, rot } = spot.spot;
        this.dispatch({ type: 'build', kind, i, j, rot, hero });
        if (this.state.farm.buildings.length > before) {
          this.count(`built ${kind}`);
          if (before === 0) this.milestone('first building');
        } else {
          this.count(`build failed ${kind}`);
          this.trouble(`could not build ${kind}`);
        }
        return true;
      },
    });
  }

  /** Walk past every farm building: fill the feeders, pick the garden, empty the booth. */
  private farmRound(): Task {
    this.lastFarm = this.played;
    const spots = farmLink(this.state, farmPlotOf(this.state)).spots.filter(
      (f) => f.use === 'building',
    );
    let i = 0;
    const hero = () => this.sim.hero;
    return this.newTask('farm round', {
      // The nearest point of the building: E works within reach of its edge.
      target: () => {
        const a = spots[i]?.area;
        if (!a) return null;
        const h = hero();
        return {
          x: Math.max(a.minX, Math.min(a.maxX, h.x)),
          z: Math.max(a.minZ, Math.min(a.maxZ, h.z)),
        };
      },
      near: 1.9,
      limit: 200,
      arrived: () => {
        const spot = spots[i];
        if (spot) this.dispatch({ type: 'farmUse', id: spot.id });
        i++;
        return i >= spots.length;
      },
    });
  }

  // ------------------------------------------------------------------ the town

  private wantsTown(): boolean {
    const s = this.state;
    if (this.played - this.lastTown < 180) return false;
    const claim = s.quests.some((q) => questDone(s, q));
    const babies = s.dinos.some((d) => !isAdult(d));
    const hungry = s.farm.buildings.some((b) => isPen(b.kind) && b.stock < 3);
    const poorDarts = s.darts < 6 && s.coins >= 5;
    const build = this.nextBuild();
    const needCoins = build !== null && s.coins < ITEM[build].cost.coins;
    const landPrice = shopPrice(s, 'land', HOME_PRICE_FACTOR);
    const land = this.wantLand && landPrice !== null && s.coins >= landPrice;
    const metalPrice = shopPrice(s, 'metal', HOME_PRICE_FACTOR) ?? 99;
    const needMetal =
      build !== null &&
      s.metal < ITEM[build].cost.metal &&
      s.coins >= ITEM[build].cost.coins + metalPrice;
    return (
      claim ||
      land ||
      needMetal ||
      babies ||
      (hungry && s.coins >= 6) ||
      poorDarts ||
      needCoins ||
      this.played - this.lastTown > 900
    );
  }

  private town() {
    this.lastTown = this.played;
    this.count('town visit');
    const act = (a: GameAction) => {
      this.dispatch(a);
      this.think(THINK.menu);
    };
    // Quests.
    for (const q of this.state.quests)
      if (questDone(this.state, q)) act({ type: 'claimQuest', id: q.id });
    // Babies: feed them up.
    for (const d of this.state.dinos.filter((x) => !isAdult(x))) {
      for (let k = 0; k < 6 && !isAdult(this.state.dinos.find((x) => x.id === d.id) ?? d); k++) {
        const kind = SPECIES[d.species].diet === 'plants' ? 'veg' : 'food';
        if (this.state[kind] < 1) {
          const item = kind === 'veg' ? 'veg' : 'meat';
          if (this.state.coins < (shopPrice(this.state, item, HOME_PRICE_FACTOR) ?? 99)) break;
          act({ type: 'buy', item });
        }
        act({ type: 'feed', dinoId: d.id });
      }
    }
    this.lab();
    // Food for the feeders, darts.
    const pens = this.state.farm.buildings.filter((b) => isPen(b.kind));
    const meat = pens.filter((b) => b.kind === 'penMeat').length;
    const plants = pens.filter((b) => b.kind === 'penPlants').length;
    // Keep the money for the next building, and for land when the farm is full.
    const reserve = () => {
      const b = this.nextBuild();
      const land = this.wantLand ? (shopPrice(this.state, 'land', HOME_PRICE_FACTOR) ?? 0) : 0;
      return (b ? ITEM[b].cost.coins : 0) + land;
    };
    // Buy while the shop sells and the money for the next building stays.
    const buy = (item: ShopItemId, more: () => boolean, keep = reserve) => {
      for (let n = 0; n < 60 && more(); n++) {
        const price = shopPrice(this.state, item, HOME_PRICE_FACTOR);
        if (price === null || this.state.coins - price < keep()) break;
        const before = this.state.coins;
        act({ type: 'buy', item });
        if (this.state.coins === before) break;
        this.count(`bought ${item}`);
      }
    };
    // No room left on the farm: more land.
    if (this.wantLand) {
      const grow = this.state.farm.grow;
      buy(
        'land',
        () => this.state.farm.grow === grow,
        () => 0,
      );
      if (this.state.farm.grow > grow) {
        this.wantLand = false;
        this.milestone(`farm grew (bought land, ${this.state.farm.grow})`);
      }
    }
    // Short of metal for the next building: a pickaxe first (veins give metal for free), then
    // buy what is still short (but keep the coins the building costs).
    const next = this.nextBuild();
    if (next && this.state.metal < ITEM[next].cost.metal && !this.state.pickaxe)
      buy(
        'pickaxe',
        () => !this.state.pickaxe,
        () => 0,
      );
    if (next) {
      const need = ITEM[next].cost;
      buy(
        'metal',
        () => this.state.metal < need.metal,
        () => need.coins,
      );
    }
    // Darts only come from here: with few left, buy some whatever the savings.
    buy(
      'darts',
      () => this.state.darts < 10,
      () => 0,
    );
    buy('darts', () => this.state.darts < 25);
    buy('meat', () => meat > 0 && this.state.food < 6 * meat);
    buy('veg', () => plants > 0 && this.state.veg < 6 * plants);
    this.dressUp(reserve());
    // Work for coins when the next building costs more than we have.
    const build = this.nextBuild();
    let jobs = 0;
    while (build && this.state.coins < ITEM[build].cost.coins && jobs < 4) {
      this.work(jobs % 2 === 0 ? 'easy' : 'hard');
      jobs++;
    }
    act({ type: 'leaveCity' });
    if (this.state.screen === 'city') this.state = { ...this.state, screen: 'forest' };
  }

  /** Spare coins: the cheapest hat or backpack not bought yet, one a visit, and put it on. */
  private dressUp(keep: number) {
    const wanted = [
      ...HATS.map((w) => ({ part: 'hat' as const, ...w })),
      ...PACKS.map((w) => ({ part: 'pack' as const, ...w })),
    ]
      .filter((w) => !w.reward && !ownsWear(this.state.outfit, w.part, w.id))
      .sort((a, b) => a.price - b.price)[0];
    if (!wanted || this.state.coins - wanted.price < keep + SPARE_COINS) return;
    this.dispatch({ type: 'wear', part: wanted.part, id: wanted.id });
    this.think(THINK.menu);
    this.count(`bought ${wanted.part} ${wanted.id}`);
  }

  /** The lab: study one more kind now and then, and cross two of them (a couple of times). */
  private lab() {
    const s = this.state;
    if (!hasLab(s)) return;
    const next = studyable(s)[0];
    if (next && s.lab.studied.length < 6) {
      this.dispatch({ type: 'labStudy', species: next });
      const study = this.state.lab.study;
      if (study) {
        this.solve(
          () => this.state.lab.study?.puzzle.board ?? null,
          (index) => {
            this.dispatch({ type: 'labMove', index });
          },
        );
        this.think(THINK.dna[study.puzzle.difficulty]);
        this.count('lab study');
        if (this.state.lab.study) this.dispatch({ type: 'labClose' });
      }
    }
    const studied = this.state.lab.studied;
    if (this.state.lab.hybrids.length >= 2 || this.state.coins < CROSS_COINS + 40) return;
    for (const body of studied)
      for (const parts of studied) {
        if (this.state.lab.hybrids.some((h) => h.body === body && h.parts === parts)) continue;
        if (crossProblem(this.state, body, parts)) continue;
        this.dispatch({ type: 'labCross', body, parts, name: `${body}-${parts}` });
        this.think(THINK.menu * 3);
        this.count('lab cross');
        return;
      }
  }

  private work(difficulty: 'easy' | 'hard') {
    const kinds: PuzzleKind[] = ['slide', 'pairs', 'volcano', 'wires', 'lock'];
    const kind = kinds[Math.floor(this.rng.next() * kinds.length)] ?? 'pairs';
    this.dispatch({ type: 'startPuzzle', kind, difficulty });
    const before = this.state.coins;
    this.solve(
      () => this.state.puzzle?.board ?? null,
      (index) => {
        this.dispatch({ type: 'puzzleMove', index });
      },
    );
    this.think(THINK.puzzle[difficulty]);
    this.count(`work ${kind} ${difficulty}`);
    this.count('coins from work', this.state.coins - before);
    if (this.state.coins === before) this.count(`robot could not solve ${kind} ${difficulty}`);
    this.dispatch({ type: 'closePuzzle' });
  }

  private solve(board: () => PuzzleBoard | null, move: (index: number) => void) {
    // The odd egg goes round by round; every other puzzle is solved in one go.
    for (let round = 0; round < 6; round++) {
      const b = board();
      if (!b) return;
      for (const index of solution(b as never)) move(index);
      const after = board();
      if (after?.kind !== 'oddEgg' || after.round >= after.rounds) return;
    }
  }

  private solveField() {
    const field = this.state.field;
    if (!field) return;
    const kind = field.puzzle.board.kind;
    const finds = Object.keys(this.state.arch.found).length;
    this.solve(
      () => this.state.field?.puzzle.board ?? null,
      (index) => {
        this.dispatch({ type: 'fieldMove', index });
      },
    );
    const level = field.puzzle.difficulty;
    this.think(THINK.place[kind] ?? (kind === 'wires' ? THINK.wires[level] : THINK.lock[level]));
    this.count(`field ${kind}`);
    if (kind === 'dig')
      this.count('finds dug out', Object.keys(this.state.arch.found).length - finds);
    if (this.state.field && !this.state.field.puzzle.solved) {
      // Still closed: a puzzle the robot cannot solve. Never come back to that flask.
      const goal = field.goal;
      if (goal.kind === 'flask') {
        this.given.set(goal.id, Number.POSITIVE_INFINITY);
        this.count(`robot could not open a flask (${kind})`);
      }
      if (goal.kind === 'place') this.count(`robot could not solve a place (${kind})`);
      if (goal.kind === 'dig') this.count('robot could not finish a dig');
    }
    if (this.state.field) this.dispatch({ type: 'closeField' });
  }
}
