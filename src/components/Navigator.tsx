import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

import { canvasFont } from '@/components/three/sprites';
import { SNIFF_ICON, type SniffWhat } from '@/game/buddy';
import { pageWaits, type Diary } from '@/game/diary';
import type { MapMark } from '@/game/explore';
import {
  getHidden,
  LEGEND,
  LENS_GROUPS,
  LOCKED,
  minimapSigns,
  onHidden,
  ONLY_MAIN,
  setHidden,
  shown,
  toggleGroup,
  type MapGroup,
} from '@/game/mapFilter';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { nearestSpotFor } from '@/game/world3d/biomeMap';
import { dist, type Vec2 } from '@/game/world3d/geometry';
import type { DigPoint } from '@/game/world3d/hunt';
import { flaskId } from '@/game/world3d/labs';
import { mouthOf } from '@/game/world3d/mines';
import { MYSTERY_ICON, placeKey } from '@/game/world3d/mystery';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';
import { getLang, textFor, useText, type Text } from '@/i18n/lang';

import { BIOME_COLORS } from './mapColors';
import { Paper, PlankButton } from './ui/Wood';

/** The minimap's size on the page (CSS pixels); it draws sharper on dense screens. */
const MAP_PX = 320;
/** Metres per minimap pixel. */
const SCALE = 2;
const SAMPLE = 6;
const SNAP = 24;
/** Signs this near the hero sit under the arrow: no need to show them. */
const UNDER_FOOT = 8;

interface Marker {
  at: Vec2;
  icon: string;
  /** Its group on the 🔍 lens (and on the big map's legend). */
  group: MapGroup;
  /** A freed camp: drawn pale, with a tick. */
  done?: boolean;
  /** A camp holding one of our own dinosaurs: drawn larger, in gold. */
  hot?: boolean;
  /** The nearest place where the kind the guide asks for lives. */
  goal?: boolean;
}

/** A closed lost lab shows on the compass and the map once the hero is this near. */
const LAB_SEEN = 120;
/** Diary pages show on the compass this close. */
const PAGE_SEEN = 45;
/** Mystery places show on the compass this close. */
const MYSTERY_SEEN = 110;

/** What the explorer has found: opened flasks and diary pages. */
interface Found {
  flasks: Readonly<Record<string, true>>;
  diary: Diary;
  /** Mystery places done: drawn pale, with a tick. */
  places: Readonly<Record<string, true>>;
  /** The herd some studied tracks lead to. */
  track: (Vec2 & { species: Species }) | null;
  /** What the buddy sniffed out. */
  sniff: (Vec2 & { what: SniffWhat }) | null;
  /** Own marks from the big map. */
  marks: readonly MapMark[];
  /** Open dig sites: always shown. */
  digs: readonly DigPoint[];
}

function markers(
  world: World,
  sim: SimState,
  freed: readonly number[],
  stolen: readonly number[],
  seek: Species | null,
  found: Found,
): Marker[] {
  const { home, dark, camps } = world.landmarks;
  const list: Marker[] = [
    { at: home, icon: '🏕️', group: 'home' },
    { at: world.landmarks.farm, icon: '🌾', group: 'farm' },
    { at: dark, icon: '🏯', group: 'dark' },
    ...camps.map((c): Marker =>
      stolen.includes(c.id)
        ? { at: c, icon: '⛺🦖', hot: true, group: 'camp' }
        : { at: c, icon: '⛺', done: freed.includes(c.id), group: 'camp' },
    ),
  ];
  // Lost labs: an opened one stays on the map, a closed one shows up when the hero is near.
  for (const lab of world.labs()) {
    if (found.flasks[flaskId(lab)]) list.push({ at: lab, icon: '🧪', done: true, group: 'lab' });
    else if (dist(lab, sim.hero) < LAB_SEEN) list.push({ at: lab, icon: '🧪', group: 'lab' });
  }
  for (const d of found.digs) list.push({ at: d, icon: '⛏️', group: 'dig' });
  // The mines (metal): every one, at its mouth.
  for (const m of world.mines) list.push({ at: mouthOf(m), icon: '⚒️', group: 'mine' });
  // Mystery places show up when the hero is near (the giant bones are only to look at).
  for (const m of world.mysteries()) {
    if (dist(m, sim.hero) >= MYSTERY_SEEN || m.kind === 'bones') continue;
    const done =
      found.places[placeKey(m.id, m.kind, false)] === true &&
      (m.kind !== 'stones' || found.places[placeKey(m.id, m.kind, true)] === true);
    list.push({ at: m, icon: MYSTERY_ICON[m.kind], done, group: 'mystery' });
  }
  // A page of the old diary shows up when the hero is near.
  for (const chunk of world.chunksNear(sim.hero, PAGE_SEEN)) {
    for (const p of chunk.pages) {
      if (dist(p, sim.hero) < PAGE_SEEN && pageWaits(found.diary, p.id))
        list.push({ at: p, icon: '📖', group: 'page' });
    }
  }
  if (found.sniff)
    list.push({
      at: found.sniff,
      icon: `🐾${SNIFF_ICON[found.sniff.what]}`,
      goal: true,
      group: 'goal',
    });
  if (found.track) {
    list.push({
      at: found.track,
      icon: `🎯🐾${SPECIES[found.track.species].emoji}`,
      goal: true,
      group: 'goal',
    });
  }
  if (seek) {
    const at = nearestSpotFor(world.seed, seek, sim.hero);
    if (at) list.push({ at, icon: `🎯${SPECIES[seek].emoji}`, goal: true, group: 'goal' });
  }
  // A poacher on the way to the farm: always shown, like the goal.
  for (const d of sim.hunt.wild)
    if (d.raid !== undefined) list.push({ at: d, icon: '🦹', goal: true, group: 'goal' });
  for (const m of found.marks) list.push({ at: m, icon: m.icon, group: 'mark' });
  return list;
}

/** Renders the ground colours around a point into an offscreen canvas. */
function paintTerrain(world: World, center: Vec2): HTMLCanvasElement {
  const size = MAP_PX + SNAP * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const cell = SAMPLE / SCALE;
  for (let py = 0; py < size; py += cell) {
    for (let px = 0; px < size; px += cell) {
      const x = center.x - (px - size / 2) * SCALE;
      const z = center.z - (py - size / 2) * SCALE;
      const h = world.height(x, z);
      ctx.fillStyle = h < WATER_LEVEL ? '#3b8fd0' : BIOME_COLORS[world.biome(x, z, h)];
      ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    }
  }
  ctx.strokeStyle = '#d9b77a';
  ctx.lineWidth = 2;
  for (const road of world.landmarks.roads) {
    ctx.beginPath();
    road.forEach((p, i) => {
      const px = size / 2 - (p.x - center.x) / SCALE;
      const py = size / 2 - (p.z - center.z) / SCALE;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  return canvas;
}

function drawMap(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  world: World,
  sim: SimState,
  terrain: { canvas: HTMLCanvasElement; center: Vec2; key: string },
  t: Text['t'],
  freed: readonly number[],
  stolen: readonly number[],
  seek: Species | null,
  found: Found,
  last: { key: string },
) {
  const { hero } = sim;
  const half = MAP_PX / 2;
  const toScreen = (p: Vec2) => ({
    x: half - (p.x - hero.x) / SCALE,
    y: half - (p.z - hero.z) / SCALE,
  });
  const max = half - 16;
  const signs = markers(world, sim, freed, stolen, seek, found).map((m) => {
    const s = toScreen(m.at);
    const dx = s.x - half;
    const dy = s.y - half;
    const px = Math.hypot(dx, dy);
    return { ...m, dx, dy, px, far: px > max, d: px * SCALE };
  });
  // The nearest drawn last, on top.
  const shownSigns = minimapSigns(
    signs.filter((m) => m.d >= UNDER_FOOT),
    getHidden(),
  ).sort((a, b) => b.d - a.d);
  // Nothing on the map moved by half a pixel (standing, reading, looking around): the picture
  // stays as it is and nothing over the 3D view is painted again.
  const step = (v: number) => Math.round(v * 2);
  const key = [
    terrain.key,
    step(hero.x / SCALE),
    step(hero.z / SCALE),
    Math.round(hero.angle * 40),
    t('ui.compass.n'),
    ...shownSigns.map((m) => `${m.icon}${m.done ? 1 : 0}${step(m.dx)},${step(m.dy)}`),
  ].join('|');
  if (key === last.key) return;
  last.key = key;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.clearRect(0, 0, MAP_PX, MAP_PX);
  ctx.beginPath();
  ctx.arc(half, half, half - 1, 0, Math.PI * 2);
  ctx.clip();
  const offX = (hero.x - terrain.center.x) / SCALE;
  const offY = -(hero.z - terrain.center.z) / SCALE;
  const size = terrain.canvas.width;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terrain.canvas, half - size / 2 + offX, half - size / 2 - offY);

  ctx.fillStyle = '#5b4a3a';
  for (const chunk of world.chunksNear(hero, MAP_PX)) {
    for (const b of chunk.buildings) {
      const s = toScreen(b);
      if (Math.abs(s.x - half) > half || Math.abs(s.y - half) > half) continue;
      ctx.fillRect(s.x - b.w / SCALE / 2, s.y - b.d / SCALE / 2, b.w / SCALE, b.d / SCALE);
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const m of shownSigns) {
    // Far places stay on the edge of the map, pointing the way.
    const k = m.far ? max / m.px : 1;
    const x = half + m.dx * k;
    const y = half + m.dy * k;
    ctx.globalAlpha = m.done ? 0.45 : 1;
    ctx.font = canvasFont(m.hot ? '21px' : '18px');
    ctx.fillText(m.done ? `${m.icon}✓` : m.icon, x, y);
    // The way home and the goal also say how far they are.
    if (m.far && LOCKED.includes(m.group)) {
      const label =
        m.d >= 1000
          ? t('ui.km', { n: (m.d / 1000).toFixed(1) })
          : t('ui.m', { n: Math.round(m.d) });
      ctx.font = canvasFont('bold 11px');
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(40, 22, 6, 0.85)';
      const ly = y + (y > half ? -15 : 15);
      ctx.strokeText(label, x, ly);
      ctx.fillStyle = m.goal ? '#c9f5a0' : '#fff3d6';
      ctx.fillText(label, x, ly);
    }
    ctx.globalAlpha = 1;
  }
  ctx.translate(half, half);
  ctx.rotate(-hero.angle);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = '#ff4d4d';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = canvasFont('bold 15px');
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(40, 22, 6, 0.85)';
  ctx.strokeText(t('ui.compass.n'), half, 12);
  ctx.fillStyle = '#ffd23a';
  ctx.fillText(t('ui.compass.n'), half, 12);
}

/** The minimap (top-down, north up) in a wooden ring, with the 🔍 lens. */
interface NavigatorProps {
  world: World;
  simRef: RefObject<SimState | null>;
  /** Camps already freed: pale, with a tick. */
  freed: readonly number[];
  /** Camps holding a dinosaur stolen from the farm. */
  stolen: readonly number[];
  /** The kind the guide asks to catch: a 🎯 sign at the nearest place it lives. */
  seek: Species | null;
  /** Flasks of lost labs already opened. */
  flasks: Readonly<Record<string, true>>;
  /** Diary pages found. */
  diary: Diary;
  /** Mystery places done. */
  places: Readonly<Record<string, true>>;
  /** The herd some studied tracks lead to. */
  track: (Vec2 & { species: Species }) | null;
  /** What the buddy sniffed out. */
  sniff: (Vec2 & { what: SniffWhat }) | null;
  /** Own marks from the big map. */
  marks: readonly MapMark[];
  /** Open dig sites. */
  digs: readonly DigPoint[];
  /** Keys work (walking in the world, no window open): L opens the lens. */
  keys: boolean;
}

const LENS_LABEL = new Map(
  LEGEND.flatMap(([sign, key, group]) => (group ? [[group, { sign, key }] as const] : [])),
);

export function Navigator({
  world,
  simRef,
  freed,
  stolen,
  seek,
  flasks,
  diary,
  places,
  track,
  sniff,
  marks,
  digs,
  keys,
}: NavigatorProps) {
  const mapRef = useRef<HTMLCanvasElement>(null);
  const [dpr] = useState(() => Math.min(2, Math.max(1, window.devicePixelRatio || 1)));
  const [lens, setLens] = useState(false);
  const hidden = useSyncExternalStore(onHidden, getHidden);

  useEffect(() => {
    let terrain: { canvas: HTMLCanvasElement; center: Vec2; key: string } | null = null;
    // Props changed (a new sign, the lens): draw once more even if nothing moved.
    const last = { key: '' };
    const draw = () => {
      const sim = simRef.current;
      const el = mapRef.current;
      // Hidden (Z, a window over the valley): nothing to draw.
      if (!sim || !el || el.offsetParent === null) return;
      const map = el.getContext('2d');
      if (!map) return;
      const snapped = {
        x: Math.round(sim.hero.x / SNAP) * SNAP,
        z: Math.round(sim.hero.z / SNAP) * SNAP,
      };
      const key = `${snapped.x},${snapped.z}`;
      if (terrain?.key !== key) {
        terrain = { canvas: paintTerrain(world, snapped), center: snapped, key };
      }
      const { t } = textFor(getLang());
      const found = { flasks, diary, places, track, sniff, marks, digs };
      drawMap(map, dpr, world, sim, terrain, t, freed, stolen, seek, found, last);
    };
    draw();
    const timer = window.setInterval(draw, 100);
    return () => {
      window.clearInterval(timer);
    };
  }, [world, simRef, dpr, freed, stolen, seek, flasks, diary, places, track, sniff, marks, digs]);

  useEffect(() => {
    if (!keys) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyL') setLens((v) => !v);
      else if (e.code === 'Escape') setLens(false);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [keys]);

  const { t } = useText();
  return (
    <div className="hud-nav">
      <div className="hud-nav-ring w-wood">
        <canvas
          ref={mapRef}
          className="hud-minimap"
          data-seek={seek ?? ''}
          width={MAP_PX * dpr}
          height={MAP_PX * dpr}
          aria-label={t('ui.map')}
        />
      </div>
      <PlankButton
        round
        className="hud-lens-button"
        aria-expanded={lens}
        aria-label={t('ui.lens.open')}
        title={t('ui.lens.open')}
        onClick={() => {
          setLens((v) => !v);
        }}
      >
        🔍
      </PlankButton>
      {lens && (
        <Paper pin="nail" className="hud-lens w-appear">
          <h3 className="w-caps">🔍 {t('ui.lens')}</h3>
          <ul>
            {LENS_GROUPS.map((g) => {
              const label = LENS_LABEL.get(g);
              const locked = LOCKED.includes(g);
              return (
                <li key={g}>
                  <button
                    type="button"
                    className="lens-toggle"
                    data-group={g}
                    aria-pressed={shown(hidden, g)}
                    disabled={locked}
                    title={locked ? t('ui.lens.locked') : undefined}
                    onClick={() => {
                      setHidden(toggleGroup(hidden, g));
                    }}
                  >
                    <span className="lens-check" aria-hidden="true">
                      {locked ? '🔒' : shown(hidden, g) ? '✔' : ''}
                    </span>
                    <span className="lens-sign">{label && Array.from(label.sign)[0]}</span>
                    {label && t(label.key)}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hud-lens-all">
            <PlankButton
              className="lens-all"
              onClick={() => {
                setHidden([]);
              }}
            >
              {t('ui.lens.all')}
            </PlankButton>
            <PlankButton
              className="lens-main"
              onClick={() => {
                setHidden(ONLY_MAIN);
              }}
            >
              {t('ui.lens.main')}
            </PlankButton>
          </div>
        </Paper>
      )}
    </div>
  );
}
