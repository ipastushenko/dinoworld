import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react';

import { canvasFont } from '@/components/three/sprites';
import { SNIFF_ICON, type SniffWhat } from '@/game/buddy';
import { pageWaits, type Diary } from '@/game/diary';
import {
  bit,
  blockBits,
  blockCorner,
  EXPLORE_BLOCK,
  EXPLORE_CELL,
  EXPLORE_GRID,
  exploredBlocks,
  exploredReach,
  exploredShare,
  isExplored,
  type FarExplored,
  MARK_ICONS,
  MAX_MARKS,
  type MapMark,
  type MapSeen,
  type MarkIcon,
} from '@/game/explore';
import {
  getHidden,
  LEGEND,
  LOCKED,
  onHidden,
  setHidden,
  shown,
  toggleGroup,
  type MapGroup,
} from '@/game/mapFilter';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { nearestSpotFor } from '@/game/world3d/biomeMap';
import type { Vec2 } from '@/game/world3d/geometry';
import type { DigPoint } from '@/game/world3d/hunt';
import { flaskId } from '@/game/world3d/labs';
import { mouthOf } from '@/game/world3d/mines';
import { MYSTERY_ICON, placeKey } from '@/game/world3d/mystery';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { portalKey } from '@/game/world3d/portals';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';
import { useText } from '@/i18n/lang';

import { BIOME_COLORS, ROAD_COLOR, WATER_COLOR } from './mapColors';

/** The canvas size (it is shrunk by CSS on small screens). */
const MAP_PX = 640;
/** Metres per pixel of the painted land (painted once per block of the world). */
const PAINT = 16;
/** Zoom levels: metres per map pixel. The far ones open as the explored land grows. */
const ZOOMS = [1, 2, 4, 8, 16, 32, 64] as const;
/** Zooms always open, however little is explored. */
const ZOOM_OPEN = 3;
const FOG = '#d9ccaa';
const FOG_DOT = 'rgba(140, 110, 60, 0.35)';

const painted = new Map<string, HTMLCanvasElement>();

/** One block of land, one pixel per PAINT metres (north up, east to the right). */
function paintBlock(world: World, key: string): HTMLCanvasElement {
  const id = `${world.seed}:${key}`;
  const have = painted.get(id);
  if (have) return have;
  const size = EXPLORE_BLOCK / PAINT;
  const c = blockCorner(key);
  const top = { x: c.x + EXPLORE_BLOCK, z: c.z + EXPLORE_BLOCK };
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let py = 0; py < size; py++)
      for (let px = 0; px < size; px++) {
        const x = top.x - (px + 0.5) * PAINT;
        const z = top.z - (py + 0.5) * PAINT;
        const h = world.height(x, z);
        ctx.fillStyle = h < WATER_LEVEL ? WATER_COLOR : BIOME_COLORS[world.biome(x, z, h)];
        ctx.fillRect(px, py, 1, 1);
      }
    ctx.strokeStyle = ROAD_COLOR;
    ctx.lineWidth = 1;
    for (const road of world.landmarks.roads) {
      ctx.beginPath();
      road.forEach((p, i) => {
        const px = (top.x - p.x) / PAINT;
        const py = (top.z - p.z) / PAINT;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }
  painted.set(id, canvas);
  return canvas;
}

/** A block's land where it is explored, see-through elsewhere (the fog shows there). */
const landShown = new Map<string, { bits: string; canvas: HTMLCanvasElement }>();

function exploredLand(world: World, key: string, bits: string): HTMLCanvasElement {
  const id = `${world.seed}:${key}`;
  const have = landShown.get(id);
  if (have?.bits === bits) return have.canvas;
  const land = paintBlock(world, key);
  const mask = document.createElement('canvas');
  mask.width = EXPLORE_GRID;
  mask.height = EXPLORE_GRID;
  const m = mask.getContext('2d');
  const canvas = document.createElement('canvas');
  canvas.width = land.width;
  canvas.height = land.height;
  const ctx = canvas.getContext('2d');
  if (m && ctx) {
    m.fillStyle = '#000';
    for (let n = 0; n < EXPLORE_GRID * EXPLORE_GRID; n++)
      if (bit(bits, n))
        m.fillRect(
          EXPLORE_GRID - 1 - (n % EXPLORE_GRID),
          EXPLORE_GRID - 1 - Math.floor(n / EXPLORE_GRID),
          1,
          1,
        );
    ctx.drawImage(land, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
  }
  landShown.set(id, { bits, canvas });
  return canvas;
}

/** The signs the big map can show, with their names for the legend and their group. */

interface Sign {
  at: Vec2;
  icon: string;
  group: MapGroup;
  done?: boolean;
  goal?: boolean;
  /** Own marks can be taken away by a click. */
  mark?: number;
}

export interface BigMapProps {
  world: World;
  simRef: { current: SimState | null };
  explored: string;
  exploredFar: FarExplored;
  mapSeen: Readonly<Record<string, MapSeen>>;
  marks: readonly MapMark[];
  freed: readonly number[];
  stolen: readonly number[];
  seek: Species | null;
  flasks: Readonly<Record<string, true>>;
  diary: Diary;
  places: Readonly<Record<string, true>>;
  /** Open dig sites: always on the map, so the way there is known. */
  digs: readonly DigPoint[];
  track: (Vec2 & { species: Species }) | null;
  sniff: (Vec2 & { what: SniffWhat }) | null;
  onAddMark: (at: Vec2, icon: MarkIcon) => void;
  onRemoveMark: (id: number) => void;
  onClose: () => void;
}

function signsFor(p: BigMapProps, hero: Vec2): Sign[] {
  const { world, explored, exploredFar } = p;
  const seen = (at: Vec2) => isExplored(explored, at.x, at.z, exploredFar);
  const { home, dark, camps, farm, museum } = world.landmarks;
  const list: Sign[] = [
    { at: home, icon: '🏕️', group: 'home' },
    { at: farm, icon: '🌾', group: 'farm' },
    { at: museum.door, icon: '🏛️', group: 'museum' },
    { at: dark, icon: '🏯', group: 'dark' },
  ];
  for (const c of camps) {
    if (p.stolen.includes(c.id)) list.push({ at: c, icon: '⛺🦖', goal: true, group: 'camp' });
    else if (p.freed.includes(c.id)) list.push({ at: c, icon: '⛺', done: true, group: 'camp' });
    else if (seen(c)) list.push({ at: c, icon: '⛺', group: 'camp' });
  }
  for (const s of Object.values(p.mapSeen))
    if (s.kind === 'ruin') list.push({ at: s, icon: '🏚️', group: 'ruin' });
  // The portal arches: the first always, the others once seen; ✓ when awake.
  const first = world.portals.first;
  list.push({
    at: first,
    icon: '🌀',
    done: p.places[portalKey(first.id)] === true,
    group: 'portal',
  });
  for (const [id, s] of Object.entries(p.mapSeen))
    if (s.kind === 'portal')
      list.push({ at: s, icon: '🌀', done: p.places[id] === true, group: 'portal' });
  for (const [id, s] of Object.entries(p.mapSeen))
    if (s.kind === 'page' && pageWaits(p.diary, id))
      list.push({ at: s, icon: '📖', group: 'page' });
  for (const lab of world.labs()) {
    if (p.flasks[flaskId(lab)]) list.push({ at: lab, icon: '🧪', done: true, group: 'lab' });
    else if (seen(lab)) list.push({ at: lab, icon: '🧪', group: 'lab' });
  }
  for (const d of p.digs) list.push({ at: d, icon: '⛏️', group: 'dig' });
  // The mines: the nearest always (metal is needed early), the others once seen.
  world.mines.forEach((m, i) => {
    if (i === 0 || seen(m)) list.push({ at: mouthOf(m), icon: '⚒️', group: 'mine' });
  });
  for (const m of world.mysteries()) {
    // The giant bones are only to look at now; digs open there.
    if (!seen(m) || m.kind === 'bones') continue;
    const done =
      p.places[placeKey(m.id, m.kind, false)] === true &&
      (m.kind !== 'stones' || p.places[placeKey(m.id, m.kind, true)] === true);
    list.push({ at: m, icon: MYSTERY_ICON[m.kind], done, group: 'mystery' });
  }
  if (p.sniff)
    list.push({ at: p.sniff, icon: `🐾${SNIFF_ICON[p.sniff.what]}`, goal: true, group: 'goal' });
  if (p.track)
    list.push({
      at: p.track,
      icon: `🎯🐾${SPECIES[p.track.species].emoji}`,
      goal: true,
      group: 'goal',
    });
  if (p.seek) {
    const at = nearestSpotFor(world.seed, p.seek, hero);
    if (at) list.push({ at, icon: `🎯${SPECIES[p.seek].emoji}`, goal: true, group: 'goal' });
  }
  for (const m of p.marks) list.push({ at: m, icon: m.icon, mark: m.id, group: 'mark' });
  return list;
}

/** The big map (M): the land explored so far, what was found there, and own marks. */
export function BigMap(props: BigMapProps) {
  const { world, simRef, explored, exploredFar, marks, onAddMark, onRemoveMark, onClose } = props;
  const { t } = useText();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  /** Where the map looks; null: at the hero. */
  const [center, setCenter] = useState<Vec2 | null>(null);
  const [icon, setIcon] = useState<MarkIcon | null>(null);
  // Shared with the minimap's 🔍 lens.
  const hidden = useSyncExternalStore(onHidden, getHidden);
  const drag = useRef<{ x: number; y: number; moved: boolean; from: Vec2 } | null>(null);
  const mpp = ZOOMS[zoom] ?? 4;
  const half = MAP_PX / 2;
  // The farthest zoom shows all the explored land: the map grows with every trip.
  const reach = useMemo(() => exploredReach(explored, exploredFar), [explored, exploredFar]);
  const fits = ZOOMS.findIndex((m) => m * half >= reach * 1.15);
  const maxZoom = Math.max(ZOOM_OPEN, fits < 0 ? ZOOMS.length - 1 : fits);
  const look = useCallback((): Vec2 => {
    if (center) return center;
    const h = simRef.current?.hero;
    return h ? { x: h.x, z: h.z } : { x: 0, z: 0 };
  }, [center, simRef]);
  const toScreen = useCallback(
    (p: Vec2) => {
      const c = look();
      return { x: half - (p.x - c.x) / mpp, y: half - (p.z - c.z) / mpp };
    },
    [look, mpp, half],
  );
  const toWorld = useCallback(
    (sx: number, sy: number): Vec2 => {
      const c = look();
      return { x: c.x - (sx - half) * mpp, z: c.z - (sy - half) * mpp };
    },
    [look, mpp, half],
  );

  const signs = useRef<Sign[]>([]);
  useEffect(() => {
    const draw = () => {
      const ctx = canvasRef.current?.getContext('2d');
      const sim = simRef.current;
      if (!ctx || !sim) return;
      ctx.fillStyle = FOG;
      ctx.fillRect(0, 0, MAP_PX, MAP_PX);
      // A faint hatching on the fog: old parchment where nobody has been yet.
      const cell = EXPLORE_CELL / mpp;
      if (cell >= 10) {
        ctx.fillStyle = FOG_DOT;
        const from = toWorld(MAP_PX, MAP_PX);
        const to = toWorld(0, 0);
        const i0 = Math.floor(from.x / EXPLORE_CELL);
        const j0 = Math.floor(from.z / EXPLORE_CELL);
        for (let j = j0; j * EXPLORE_CELL <= to.z; j++)
          for (let i = i0; i * EXPLORE_CELL <= to.x; i++) {
            if ((i + j) % 2 !== 0) continue;
            const p = toScreen({ x: (i + 0.5) * EXPLORE_CELL, z: (j + 0.5) * EXPLORE_CELL });
            ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
          }
      }
      // The land, block by block, where the explorer has been.
      ctx.imageSmoothingEnabled = mpp >= PAINT;
      const side = EXPLORE_BLOCK / mpp;
      for (const key of exploredBlocks(explored, exploredFar)) {
        const c = blockCorner(key);
        const p = toScreen({ x: c.x + EXPLORE_BLOCK, z: c.z + EXPLORE_BLOCK });
        if (p.x > MAP_PX || p.y > MAP_PX || p.x + side < 0 || p.y + side < 0) continue;
        ctx.drawImage(
          exploredLand(world, key, blockBits(explored, exploredFar, key)),
          p.x,
          p.y,
          side,
          side,
        );
      }
      // Signs.
      const list = signsFor(props, sim.hero).filter((x) => shown(hidden, x.group));
      signs.current = list;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const s of list) {
        const p = toScreen(s.at);
        if (p.x < -20 || p.y < -20 || p.x > MAP_PX + 20 || p.y > MAP_PX + 20) continue;
        ctx.globalAlpha = s.done ? 0.55 : 1;
        if (s.mark !== undefined || s.goal) {
          ctx.fillStyle = s.goal ? 'rgba(80, 200, 90, 0.85)' : 'rgba(255, 255, 255, 0.85)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = canvasFont(s.mark !== undefined ? '20px' : '18px');
        ctx.fillStyle = '#222';
        ctx.fillText(s.done ? `${s.icon}✓` : s.icon, p.x, p.y);
        ctx.globalAlpha = 1;
      }
      // The hero: a red arrow.
      const h = toScreen(sim.hero);
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(-sim.hero.angle);
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(8, 9);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fillStyle = '#ff4d4d';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#5b4a3a';
      ctx.font = canvasFont('bold 16px');
      ctx.fillText(t('ui.compass.n'), half, 12);
    };
    draw();
    const timer = window.setInterval(draw, 250);
    return () => {
      window.clearInterval(timer);
    };
  }, [world, simRef, explored, exploredFar, toScreen, toWorld, mpp, half, props, t, hidden]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyM') {
        e.preventDefault();
        onClose();
      } else if (e.key === '+' || e.key === '=') setZoom((z) => Math.max(0, z - 1));
      else if (e.key === '-') setZoom((z) => Math.min(maxZoom, z + 1));
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [onClose, maxZoom]);

  const local = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * MAP_PX,
      y: ((e.clientY - r.top) / r.height) * MAP_PX,
    };
  };
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = local(e);
    drag.current = { ...p, moved: false, from: look() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = local(e);
    if (Math.hypot(p.x - d.x, p.y - d.y) > 5) d.moved = true;
    if (d.moved) setCenter({ x: d.from.x + (p.x - d.x) * mpp, z: d.from.z + (p.y - d.y) * mpp });
  };
  const onUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    const p = local(e);
    // A click on an own mark takes it away; with a sign chosen, a click puts it there.
    const hit = signs.current.find((s) => {
      if (s.mark === undefined) return false;
      const q = toScreen(s.at);
      return Math.hypot(q.x - p.x, q.y - p.y) < 16;
    });
    if (hit?.mark !== undefined) onRemoveMark(hit.mark);
    else if (icon) onAddMark(toWorld(p.x, p.y), icon);
  };

  const share = Math.round(exploredShare(explored) * 100);
  return (
    <div className="overlay big-map-overlay">
      <div className="panel big-map" role="dialog" aria-label={t('ui.bigMap')}>
        <h2>{t('ui.bigMap')}</h2>
        <button type="button" className="big-map-close" onClick={onClose}>
          {t('ui.bigMap.close')}
        </button>
        <div className="big-map-body">
          <div className="big-map-view">
            <canvas
              ref={canvasRef}
              className="big-map-canvas"
              width={MAP_PX}
              height={MAP_PX}
              data-zoom={mpp}
              aria-label={t('ui.bigMap')}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onWheel={(e) => {
                setZoom((z) => Math.max(0, Math.min(maxZoom, z + (e.deltaY > 0 ? 1 : -1))));
              }}
            />
            <div className="big-map-zoom">
              <button
                type="button"
                className="zoom-in"
                onClick={() => {
                  setZoom((z) => Math.max(0, z - 1));
                }}
              >
                ➕
              </button>
              <button
                type="button"
                className="zoom-out"
                onClick={() => {
                  setZoom((z) => Math.min(maxZoom, z + 1));
                }}
              >
                ➖
              </button>
              <button
                type="button"
                className="zoom-hero"
                onClick={() => {
                  setCenter(null);
                }}
              >
                {t('ui.bigMap.toHero')}
              </button>
            </div>
          </div>
          <div className="big-map-side">
            <p className="big-map-explored">{t('ui.bigMap.explored', { n: share })}</p>
            <h3>{t('ui.bigMap.marks', { n: marks.length, max: MAX_MARKS })}</h3>
            <p className="big-map-hint">{t('ui.bigMap.markHint')}</p>
            <div className="big-map-icons">
              {MARK_ICONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`mark-icon ${icon === m ? 'chosen' : ''}`}
                  aria-pressed={icon === m}
                  data-icon={m}
                  onClick={() => {
                    setIcon((x) => (x === m ? null : m));
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
            <h3>{t('ui.bigMap.legend')}</h3>
            <p className="big-map-hint">{t('ui.bigMap.filterHint')}</p>
            <ul className="big-map-legend">
              {LEGEND.map(([sign, key, group]) => (
                <li key={key}>
                  {group ? (
                    <button
                      type="button"
                      className="legend-toggle"
                      data-group={group}
                      aria-pressed={shown(hidden, group)}
                      disabled={LOCKED.includes(group)}
                      onClick={() => {
                        setHidden(toggleGroup(hidden, group));
                      }}
                    >
                      <span className="legend-sign">{sign}</span> {t(key)}
                      {LOCKED.includes(group) && ' 🔒'}
                    </button>
                  ) : (
                    <>
                      <span className="legend-sign">{sign}</span> {t(key)}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
