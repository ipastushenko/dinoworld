import { useEffect, useRef, type RefObject } from 'react';

import { canvasFont } from '@/components/three/sprites';
import type { Vec2 } from '@/game/world3d/geometry';
import type { Biome } from '@/game/world3d/noise';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';
import { getLang, textFor, useText, type Text } from '@/i18n/lang';

const MAP_PX = 180;
/** Metres per minimap pixel. */
const SCALE = 2;
const SAMPLE = 6;
const SNAP = 24;
const COMPASS_W = 460;
const COMPASS_H = 46;
/** Pixels per radian on the compass strip. */
const PX_PER_RAD = 150;

const BIOME_COLORS: Record<Biome, string> = {
  forest: '#4f8f36',
  pine: '#3c6e33',
  meadow: '#8cc152',
  rocky: '#8d8f80',
  lake: '#d8c48a',
};

interface Marker {
  at: Vec2;
  icon: string;
}

function markers(world: World, sim: SimState): Marker[] {
  const { home, dark, camps } = world.landmarks;
  const list: Marker[] = [
    { at: home, icon: '🏠' },
    { at: world.landmarks.farm, icon: '🌾' },
    { at: dark, icon: '🏯' },
    ...camps.map((c) => ({ at: c, icon: '⛺' })),
  ];
  if (sim.glow) list.push({ at: sim.glow, icon: '✨' });
  for (const d of sim.hunt.wild) if (d.raid !== undefined) list.push({ at: d, icon: '🦹' });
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
  world: World,
  sim: SimState,
  terrain: { canvas: HTMLCanvasElement; center: Vec2 },
  t: Text['t'],
) {
  const { hero } = sim;
  const half = MAP_PX / 2;
  ctx.save();
  ctx.clearRect(0, 0, MAP_PX, MAP_PX);
  ctx.beginPath();
  ctx.arc(half, half, half - 1, 0, Math.PI * 2);
  ctx.clip();
  const offX = (hero.x - terrain.center.x) / SCALE;
  const offY = -(hero.z - terrain.center.z) / SCALE;
  const size = terrain.canvas.width;
  ctx.drawImage(terrain.canvas, half - size / 2 + offX, half - size / 2 - offY);

  const toScreen = (p: Vec2) => ({
    x: half - (p.x - hero.x) / SCALE,
    y: half - (p.z - hero.z) / SCALE,
  });
  ctx.fillStyle = '#5b4a3a';
  for (const chunk of world.chunksNear(hero, MAP_PX)) {
    for (const b of chunk.buildings) {
      const s = toScreen(b);
      if (Math.abs(s.x - half) > half || Math.abs(s.y - half) > half) continue;
      ctx.fillRect(s.x - b.w / SCALE / 2, s.y - b.d / SCALE / 2, b.w / SCALE, b.d / SCALE);
    }
  }
  ctx.font = canvasFont('16px');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const m of markers(world, sim)) {
    const s = toScreen(m.at);
    const dx = s.x - half;
    const dy = s.y - half;
    const d = Math.hypot(dx, dy);
    const max = half - 12;
    // Far places stay on the edge of the map, pointing the way.
    const k = d > max ? max / d : 1;
    ctx.fillText(m.icon, half + dx * k, half + dy * k);
  }
  ctx.translate(half, half);
  ctx.rotate(-hero.angle);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ff4d4d';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(half, half, half - 1, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = canvasFont('bold 13px');
  ctx.fillText(t('ui.compass.n'), half, 10);
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function drawCompass(ctx: CanvasRenderingContext2D, world: World, sim: SimState, t: Text['t']) {
  const { hero } = sim;
  ctx.clearRect(0, 0, COMPASS_W, COMPASS_H);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(0, 0, COMPASS_W, COMPASS_H, 12);
  ctx.fill();
  const mid = COMPASS_W / 2;
  const xFor = (bearing: number) => mid - wrapAngle(bearing - hero.angle) * PX_PER_RAD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Directions: north is +z, east is -x (the hero turns left with A).
  const sides: [string, number][] = [
    [t('ui.compass.n'), 0],
    [t('ui.compass.e'), -Math.PI / 2],
    [t('ui.compass.s'), Math.PI],
    [t('ui.compass.w'), Math.PI / 2],
  ];
  ctx.fillStyle = '#fff';
  ctx.font = canvasFont('bold 15px');
  for (const [label, b] of sides) {
    const x = xFor(b);
    if (x > 10 && x < COMPASS_W - 10) ctx.fillText(label, x, 14);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 16; i++) {
    const x = xFor((i * Math.PI) / 8);
    if (x > 4 && x < COMPASS_W - 4) ctx.fillRect(x - 0.5, 26, 1, 5);
  }
  ctx.font = canvasFont('15px');
  for (const m of markers(world, sim)) {
    const dx = m.at.x - hero.x;
    const dz = m.at.z - hero.z;
    const d = Math.hypot(dx, dz);
    if (d < 8) continue;
    const x = Math.max(14, Math.min(COMPASS_W - 14, xFor(Math.atan2(dx, dz))));
    ctx.fillStyle = '#fff';
    ctx.fillText(m.icon, x, 32);
    ctx.font = canvasFont('bold 10px');
    ctx.fillText(
      d >= 1000 ? t('ui.km', { n: (d / 1000).toFixed(1) }) : t('ui.m', { n: Math.round(d) }),
      x,
      41,
    );
    ctx.font = canvasFont('15px');
  }
  ctx.fillStyle = '#ffd23a';
  ctx.beginPath();
  ctx.moveTo(mid - 6, 0);
  ctx.lineTo(mid + 6, 0);
  ctx.lineTo(mid, 7);
  ctx.fill();
}

/** Minimap (top-down, north up) and a compass strip with arrows to important places. */
export function Navigator({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  const mapRef = useRef<HTMLCanvasElement>(null);
  const compassRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let terrain: { canvas: HTMLCanvasElement; center: Vec2; key: string } | null = null;
    const draw = () => {
      const sim = simRef.current;
      const map = mapRef.current?.getContext('2d');
      const compass = compassRef.current?.getContext('2d');
      if (!sim) return;
      const snapped = {
        x: Math.round(sim.hero.x / SNAP) * SNAP,
        z: Math.round(sim.hero.z / SNAP) * SNAP,
      };
      const key = `${snapped.x},${snapped.z}`;
      if (terrain?.key !== key) {
        terrain = { canvas: paintTerrain(world, snapped), center: snapped, key };
      }
      const { t } = textFor(getLang());
      if (map) drawMap(map, world, sim, terrain, t);
      if (compass) drawCompass(compass, world, sim, t);
    };
    draw();
    const timer = window.setInterval(draw, 100);
    return () => {
      window.clearInterval(timer);
    };
  }, [world, simRef]);

  const { t } = useText();
  return (
    <>
      <canvas
        ref={compassRef}
        className="hud-compass"
        width={COMPASS_W}
        height={COMPASS_H}
        aria-label={t('ui.compass')}
      />
      <canvas
        ref={mapRef}
        className="hud-minimap"
        width={MAP_PX}
        height={MAP_PX}
        aria-label={t('ui.map')}
      />
    </>
  );
}
