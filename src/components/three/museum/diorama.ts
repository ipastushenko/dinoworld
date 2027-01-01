/**
 * Dioramas: pictures of the animals' old worlds painted round a hall's walls (volcanoes at
 * sunset behind the hunters, plains and far forests behind the long-necks, mesas behind the
 * horned ones...). All of them are painted once at the start on one canvas, a row each, and
 * every hall's band of wall points into its own row: one texture and one material for all.
 * Each row repeats seamlessly along the wall (only whole waves round its width).
 */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

import type { RoomId } from '@/game/museumLayout';

import { dice } from '../museumDecay';

import type { Stretch } from './rooms/props';

export type Scene =
  | 'volcanoes'
  | 'plains'
  | 'mesas'
  | 'swamp'
  | 'forest'
  | 'clouds'
  | 'underwater'
  | 'river'
  | 'strata'
  | 'camp';

/** Which row of the canvas each painted world has. */
const ROWS: Scene[] = [
  'volcanoes',
  'plains',
  'mesas',
  'swamp',
  'forest',
  'clouds',
  'underwater',
  'river',
  'strata',
  'camp',
];
const W = 2048;
const RH = 300;
/** Metres of wall one width of the picture covers. */
const METRES = 42;

/** The painted band along walls: each stretch from y0 up to y1, its picture continuing. */
export function dioramaGeometry(
  scene: Scene,
  stretches: readonly Stretch[],
  y0: number,
  y1: number,
): BufferGeometry {
  const row = ROWS.indexOf(scene);
  // The canvas is flipped into the texture: row 0 at the top (v = 1).
  const pad = 0.03;
  const vTop = 1 - (row + pad) / ROWS.length;
  const vBottom = 1 - (row + 1 - pad) / ROWS.length;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  let s = 0;
  for (const t of stretches) {
    const len = Math.hypot(t.x1 - t.x0, t.z1 - t.z0);
    // Facing left of the way it runs (the walls run round with the room on their left).
    const nx = -(t.z1 - t.z0) / len;
    const nz = (t.x1 - t.x0) / len;
    const u0 = s / METRES;
    const u1 = (s + len) / METRES;
    const corners: [number, number, number, number, number][] = [
      [t.x0, y0, t.z0, u0, vBottom],
      [t.x1, y0, t.z1, u1, vBottom],
      [t.x1, y1, t.z1, u1, vTop],
      [t.x0, y0, t.z0, u0, vBottom],
      [t.x1, y1, t.z1, u1, vTop],
      [t.x0, y1, t.z0, u0, vTop],
    ];
    for (const [x, y, z, u, v] of corners) {
      pos.push(x, y, z);
      nor.push(nx, 0, nz);
      uv.push(u, v);
      col.push(1, 1, 1);
    }
    s += len;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

// ---- The painting --------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;

/** A wavy line across the whole width, seamless (whole waves only). */
function wave(rnd: () => number, waves: number[][]): (x: number) => number {
  const w = waves.map(([k = 1, a = 1]) => ({ k, a, p: rnd() * Math.PI * 2 }));
  return (x) => w.reduce((s, { k, a, p }) => s + a * Math.sin((x / W) * Math.PI * 2 * k + p), 0);
}

/** A band of land: filled from its ridge line down to the bottom of the row. */
function land(c: Ctx, y: (x: number) => number, fill: string | CanvasGradient) {
  c.beginPath();
  c.moveTo(0, RH);
  for (let x = 0; x <= W; x += 4) c.lineTo(x, y(x));
  c.lineTo(W, RH);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

/** Draws at x and once more a width to each side (so shapes cross the seam whole). */
function wrapped(x: number, draw: (x: number) => void) {
  for (const dx of [-W, 0, W]) draw(x + dx);
}

function sky(c: Ctx, stops: [number, string][]) {
  const g = c.createLinearGradient(0, 0, 0, RH);
  for (const [t, col] of stops) g.addColorStop(t, col);
  c.fillStyle = g;
  c.fillRect(0, 0, W, RH);
}

function glow(c: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  const col = new Color(color);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function cloud(c: Ctx, x: number, y: number, size: number, color: string, rnd: () => number) {
  c.fillStyle = color;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    c.ellipse(
      x + (rnd() - 0.5) * size * 2.2,
      y + (rnd() - 0.5) * size * 0.35,
      size * (0.5 + rnd() * 0.6),
      size * (0.28 + rnd() * 0.2),
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
}

/** Volcanoes at sunset: a red sky, smoke, glowing lava, black ridges in front. */
function volcanoes(c: Ctx) {
  const rnd = dice('diorama-volcanoes');
  sky(c, [
    [0, '#2a0d12'],
    [0.45, '#7a1f1c'],
    [0.72, '#d2572a'],
    [0.86, '#f0a04a'],
    [1, '#f6c46a'],
  ]);
  glow(c, W * 0.62, RH * 0.78, 180, '#ffd27a', 0.55);
  c.fillStyle = '#ffe2a0';
  c.beginPath();
  c.arc(W * 0.62, RH * 0.8, 26, 0, Math.PI * 2);
  c.fill();
  const far = wave(rnd, [
    [3, 14],
    [7, 6],
    [13, 3],
  ]);
  land(c, (x) => RH * 0.7 + far(x), '#5a2230');
  // The volcanoes: smoke first, then the cones with their lava running down.
  const cones = [0.08, 0.3, 0.47, 0.78, 0.93].map((t, i) => ({
    x: t * W,
    h: RH * (0.38 + (i % 2) * 0.14 + rnd() * 0.08),
    w: 150 + rnd() * 110,
  }));
  for (const v of cones)
    wrapped(v.x, (x) => {
      const top = RH * 0.86 - v.h;
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(${60 + i * 6},${40 + i * 4},${45 + i * 4},${0.5 - i * 0.04})`;
        c.beginPath();
        c.ellipse(
          x + Math.sin(i * 1.3) * 14 + i * 9,
          top - 14 - i * 16,
          20 + i * 7,
          13 + i * 4,
          0,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      glow(c, x, top, 60, '#ff7a2a', 0.6);
      c.fillStyle = '#2b1218';
      c.beginPath();
      c.moveTo(x - v.w, RH);
      c.quadraticCurveTo(x - v.w * 0.35, top + v.h * 0.35, x - 14, top);
      c.lineTo(x + 14, top);
      c.quadraticCurveTo(x + v.w * 0.35, top + v.h * 0.35, x + v.w, RH);
      c.closePath();
      c.fill();
      c.strokeStyle = '#ff8a2e';
      c.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        let lx = x + (k - 1) * 8;
        let ly = top + 2;
        c.moveTo(lx, ly);
        for (let j = 0; j < 8; j++) {
          lx += (rnd() - 0.5) * 16 + (k - 1) * 6;
          ly += v.h / 10;
          c.lineTo(lx, ly);
        }
        c.stroke();
      }
    });
  const near = wave(rnd, [
    [2, 10],
    [5, 8],
    [17, 3],
  ]);
  land(c, (x) => RH * 0.9 + near(x), '#140a0c');
}

/** Plains under a big blue sky: white clouds, blue hills, a dark line of old forest. */
function plains(c: Ctx) {
  const rnd = dice('diorama-plains');
  sky(c, [
    [0, '#5f9bd1'],
    [0.6, '#a9cde8'],
    [1, '#e6eddc'],
  ]);
  for (let i = 0; i < 14; i++) {
    const x = rnd() * W;
    wrapped(x, (xx) => {
      cloud(c, xx, RH * (0.12 + rnd() * 0.3), 26 + rnd() * 26, '#ffffffd0', rnd);
    });
  }
  const hills = wave(rnd, [
    [2, 18],
    [5, 9],
  ]);
  land(c, (x) => RH * 0.62 + hills(x), '#8aa6c0');
  const mid = wave(rnd, [
    [3, 10],
    [8, 5],
  ]);
  land(c, (x) => RH * 0.72 + mid(x), '#7d9a6a');
  // Old conifers: dark spikes along the far edge of the plain.
  c.fillStyle = '#3d5a3a';
  for (let x = 0; x < W; x += 9 + rnd() * 14) {
    const h = 18 + rnd() * 30;
    const y = RH * 0.74 + mid(x);
    c.beginPath();
    c.moveTo(x - 6, y + 2);
    c.lineTo(x, y - h);
    c.lineTo(x + 6, y + 2);
    c.fill();
  }
  const ground = c.createLinearGradient(0, RH * 0.78, 0, RH);
  ground.addColorStop(0, '#9bb26a');
  ground.addColorStop(1, '#6f8a48');
  const near = wave(rnd, [
    [4, 4],
    [9, 2],
  ]);
  land(c, (x) => RH * 0.8 + near(x), ground);
  // A lake catching the sky.
  for (const t of [0.2, 0.66])
    wrapped(t * W, (x) => {
      c.fillStyle = '#b9d6ea';
      c.beginPath();
      c.ellipse(x, RH * 0.86, 120, 9, 0, 0, Math.PI * 2);
      c.fill();
    });
}

/** Mesas in a hot orange evening: flat-topped rocks striped in layers, dunes in front. */
function mesas(c: Ctx) {
  const rnd = dice('diorama-mesas');
  sky(c, [
    [0, '#e98a4c'],
    [0.55, '#f5b872'],
    [1, '#fbe0a8'],
  ]);
  glow(c, W * 0.3, RH * 0.55, 160, '#fff1c0', 0.5);
  const far = wave(rnd, [
    [3, 8],
    [7, 4],
  ]);
  land(c, (x) => RH * 0.7 + far(x), '#d99a6a');
  const layers = ['#b5603a', '#cf8550', '#a64f2e', '#dca06a', '#8e4127'];
  for (let i = 0; i < 7; i++) {
    const x = ((i + rnd() * 0.5) / 7) * W;
    const w = 90 + rnd() * 160;
    const top = RH * (0.32 + rnd() * 0.2);
    wrapped(x, (xx) => {
      const foot = RH * 0.82;
      const steps = 5;
      for (let k = 0; k < steps; k++) {
        const y0 = top + ((foot - top) * k) / steps;
        const y1 = top + ((foot - top) * (k + 1)) / steps;
        const spread = (k / steps) * 40;
        c.fillStyle = layers[(k + i) % layers.length] ?? '#b5603a';
        c.beginPath();
        c.moveTo(xx - w / 2 - spread, y0);
        c.lineTo(xx + w / 2 + spread, y0);
        c.lineTo(xx + w / 2 + spread + 8, y1);
        c.lineTo(xx - w / 2 - spread - 8, y1);
        c.fill();
      }
    });
  }
  const dunes = wave(rnd, [
    [3, 9],
    [7, 5],
    [15, 2],
  ]);
  const sand = c.createLinearGradient(0, RH * 0.8, 0, RH);
  sand.addColorStop(0, '#e9b97e');
  sand.addColorStop(1, '#c98c55');
  land(c, (x) => RH * 0.84 + dunes(x), sand);
}

/** A misty swamp forest: green haze, trees with hanging moss, still water shining. */
function swamp(c: Ctx) {
  const rnd = dice('diorama-swamp');
  sky(c, [
    [0, '#6f8a6a'],
    [0.6, '#a8bb98'],
    [1, '#c9d2b0'],
  ]);
  const rows = [
    { y: 0.7, col: '#8ea383', n: 26, h: 0.5 },
    { y: 0.78, col: '#617a57', n: 18, h: 0.62 },
    { y: 0.86, col: '#33452f', n: 11, h: 0.8 },
  ];
  for (const r of rows) {
    const line = wave(rnd, [
      [4, 5],
      [9, 3],
    ]);
    land(c, (x) => RH * r.y + line(x), r.col);
    for (let i = 0; i < r.n; i++) {
      const x = ((i + rnd()) / r.n) * W;
      const h = RH * r.h * (0.7 + rnd() * 0.4);
      wrapped(x, (xx) => {
        const foot = RH * r.y + 4;
        c.fillStyle = r.col;
        c.fillRect(xx - 4, foot - h, 8, h);
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.ellipse(
            xx + (rnd() - 0.5) * 50,
            foot - h + (rnd() - 0.3) * 30,
            26 + rnd() * 22,
            14 + rnd() * 10,
            0,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
        // Moss hanging from the branches.
        c.strokeStyle = r.col;
        c.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const mx = xx + (rnd() - 0.5) * 70;
          const my = foot - h + 8;
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(mx + (rnd() - 0.5) * 6, my + 20 + rnd() * 30);
          c.stroke();
        }
      });
    }
  }
  const water = c.createLinearGradient(0, RH * 0.9, 0, RH);
  water.addColorStop(0, '#9fb9a4');
  water.addColorStop(1, '#4d6b58');
  c.fillStyle = water;
  c.fillRect(0, RH * 0.9, W, RH * 0.1);
  c.strokeStyle = 'rgba(230,240,220,0.5)';
  c.lineWidth = 1.5;
  for (let i = 0; i < 60; i++) {
    const x = rnd() * W;
    const y = RH * (0.91 + rnd() * 0.08);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 20 + rnd() * 40, y);
    c.stroke();
  }
}

/** The forest floor: layers of green, fern fronds, light falling in spots between trunks. */
function forest(c: Ctx) {
  const rnd = dice('diorama-forest');
  sky(c, [
    [0, '#1f3a22'],
    [0.5, '#3f6a38'],
    [1, '#6f9550'],
  ]);
  for (let layer = 0; layer < 3; layer++) {
    const shade = ['#4f7a40', '#355a2e', '#203b1e'][layer] ?? '#355a2e';
    // Trunks.
    for (let i = 0; i < 10 + layer * 3; i++) {
      const x = rnd() * W;
      const w = 10 + layer * 8 + rnd() * 10;
      wrapped(x, (xx) => {
        c.fillStyle = ['#3e5236', '#2e3d27', '#1d2718'][layer] ?? '#2e3d27';
        c.fillRect(xx - w / 2, 0, w, RH);
      });
    }
    const line = wave(rnd, [
      [5, 8],
      [11, 5],
    ]);
    land(c, (x) => RH * (0.6 + layer * 0.12) + line(x), shade);
    // Fern fronds arching up out of the undergrowth.
    c.strokeStyle = shade;
    c.lineWidth = 3 + layer;
    for (let i = 0; i < 30; i++) {
      const x = rnd() * W;
      const y = RH * (0.62 + layer * 0.12);
      const h = 30 + layer * 20 + rnd() * 30;
      wrapped(x, (xx) => {
        for (let k = -2; k <= 2; k++) {
          c.beginPath();
          c.moveTo(xx, y);
          c.quadraticCurveTo(xx + k * h * 0.25, y - h, xx + k * h * 0.55, y - h * 0.55);
          c.stroke();
        }
      });
    }
  }
  // Spots of sun.
  for (let i = 0; i < 24; i++) {
    const x = rnd() * W;
    wrapped(x, (xx) => {
      glow(c, xx, RH * (0.2 + rnd() * 0.6), 20 + rnd() * 30, '#e8f0a0', 0.35);
    });
  }
}

/** High in the sky: clouds all round, sea cliffs far below with their tops in the sun. */
function clouds(c: Ctx) {
  const rnd = dice('diorama-clouds');
  sky(c, [
    [0, '#4f8fd6'],
    [0.55, '#9cc8ef'],
    [1, '#e4f1fb'],
  ]);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W;
    const y = RH * (0.1 + rnd() * 0.55);
    const size = 24 + rnd() * 40;
    wrapped(x, (xx) => {
      cloud(c, xx, y + size * 0.15, size, 'rgba(170,190,215,0.55)', rnd);
      cloud(c, xx, y, size, 'rgba(255,255,255,0.92)', rnd);
    });
  }
  const sea = c.createLinearGradient(0, RH * 0.84, 0, RH);
  sea.addColorStop(0, '#7fb2d6');
  sea.addColorStop(1, '#4d86b5');
  c.fillStyle = sea;
  c.fillRect(0, RH * 0.86, W, RH * 0.14);
  // Cliffs standing out of the sea.
  for (let i = 0; i < 6; i++) {
    const x = ((i + rnd()) / 6) * W;
    const w = 40 + rnd() * 70;
    const h = RH * (0.06 + rnd() * 0.07);
    wrapped(x, (xx) => {
      c.fillStyle = '#8a7a66';
      c.beginPath();
      c.moveTo(xx - w, RH * 0.9);
      c.lineTo(xx - w * 0.6, RH * 0.9 - h);
      c.lineTo(xx + w * 0.5, RH * 0.9 - h * 1.05);
      c.lineTo(xx + w, RH * 0.9);
      c.fill();
      c.fillStyle = '#5f8a4a';
      c.fillRect(xx - w * 0.6, RH * 0.9 - h * 1.06, w * 1.1, 6);
    });
  }
}

/** Under the sea: blue going dark downwards, rays from the surface, weed, fish in shoals. */
function underwater(c: Ctx) {
  const rnd = dice('diorama-underwater');
  sky(c, [
    [0, '#5fb6d8'],
    [0.4, '#1f6f9a'],
    [1, '#0b2f4a'],
  ]);
  c.fillStyle = 'rgba(200,240,255,0.08)';
  for (let i = 0; i < 18; i++) {
    const x = rnd() * W;
    const w = 20 + rnd() * 40;
    wrapped(x, (xx) => {
      c.beginPath();
      c.moveTo(xx - w / 2, 0);
      c.lineTo(xx + w / 2, 0);
      c.lineTo(xx + w * 1.6 + 60, RH);
      c.lineTo(xx - w + 60, RH);
      c.fill();
    });
  }
  const floor = wave(rnd, [
    [3, 6],
    [8, 3],
  ]);
  land(c, (x) => RH * 0.88 + floor(x), '#c2b48a');
  // Weed waving up from the bottom.
  for (let i = 0; i < 50; i++) {
    const x = rnd() * W;
    const h = RH * (0.15 + rnd() * 0.35);
    const col = rnd() < 0.5 ? '#2f6b4a' : '#3f7f3a';
    wrapped(x, (xx) => {
      c.strokeStyle = col;
      c.lineWidth = 3 + rnd() * 3;
      c.beginPath();
      c.moveTo(xx, RH * 0.9);
      c.bezierCurveTo(
        xx + 14,
        RH * 0.9 - h * 0.35,
        xx - 14,
        RH * 0.9 - h * 0.7,
        xx + 6,
        RH * 0.9 - h,
      );
      c.stroke();
    });
  }
  // Shoals of little fish, dark against the light.
  for (let s = 0; s < 8; s++) {
    const x0 = rnd() * W;
    const y0 = RH * (0.2 + rnd() * 0.45);
    const dir = rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < 14; i++) {
      const x = x0 + (rnd() - 0.5) * 120;
      const y = y0 + (rnd() - 0.5) * 40;
      wrapped(x, (xx) => {
        c.fillStyle = 'rgba(10,40,60,0.7)';
        c.beginPath();
        c.ellipse(xx, y, 7, 3, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(xx - dir * 6, y);
        c.lineTo(xx - dir * 11, y - 3);
        c.lineTo(xx - dir * 11, y + 3);
        c.fill();
      });
    }
  }
}

/** A river in the late afternoon: the far bank, willows, the water shining. */
function river(c: Ctx) {
  const rnd = dice('diorama-river');
  sky(c, [
    [0, '#8fb3d9'],
    [0.5, '#f0c98f'],
    [1, '#f7dfb0'],
  ]);
  glow(c, W * 0.75, RH * 0.5, 150, '#fff0c0', 0.5);
  const hills = wave(rnd, [
    [2, 10],
    [6, 5],
  ]);
  land(c, (x) => RH * 0.58 + hills(x), '#9aa97a');
  // Willows along the far bank.
  for (let i = 0; i < 22; i++) {
    const x = rnd() * W;
    const h = 40 + rnd() * 40;
    wrapped(x, (xx) => {
      c.fillStyle = '#5a6a3a';
      c.fillRect(xx - 3, RH * 0.66 - h * 0.4, 6, h * 0.4);
      c.fillStyle = '#6f8a44';
      c.beginPath();
      c.ellipse(xx, RH * 0.66 - h * 0.55, h * 0.45, h * 0.35, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#6f8a44';
      c.lineWidth = 2;
      for (let k = 0; k < 8; k++) {
        const mx = xx + (k - 3.5) * h * 0.1;
        c.beginPath();
        c.moveTo(mx, RH * 0.66 - h * 0.5);
        c.lineTo(mx + 2, RH * 0.66 - h * 0.05);
        c.stroke();
      }
    });
  }
  land(c, () => RH * 0.68, '#6c8a6e');
  const water = c.createLinearGradient(0, RH * 0.68, 0, RH * 0.86);
  water.addColorStop(0, '#b9cfc6');
  water.addColorStop(1, '#6f9590');
  c.fillStyle = water;
  c.fillRect(0, RH * 0.69, W, RH * 0.17);
  c.strokeStyle = 'rgba(255,245,215,0.6)';
  c.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = RH * (0.7 + rnd() * 0.15);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 14 + rnd() * 30, y);
    c.stroke();
  }
  const bank = wave(rnd, [
    [4, 4],
    [11, 2],
  ]);
  land(c, (x) => RH * 0.88 + bank(x), '#7a6448');
}

/** A cut through the earth: layers of rock and soil, shells and bones caught in them. */
function strata(c: Ctx) {
  const rnd = dice('diorama-strata');
  const cols = ['#7a5a3a', '#a47c52', '#c7a472', '#8d6a48', '#b38a5a', '#6a4a30', '#d2b482'];
  let y = 0;
  let k = 0;
  while (y < RH) {
    const h = 18 + rnd() * 34;
    const line = wave(rnd, [
      [3, 4],
      [9, 2],
    ]);
    c.fillStyle = cols[k % cols.length] ?? '#a47c52';
    c.beginPath();
    c.moveTo(0, RH);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, y + line(x));
    c.lineTo(W, RH);
    c.fill();
    y += h;
    k++;
  }
  // Pebbles.
  for (let i = 0; i < 400; i++) {
    c.fillStyle = `rgba(60,40,25,${0.2 + rnd() * 0.3})`;
    c.beginPath();
    c.arc(rnd() * W, rnd() * RH, 1 + rnd() * 2.5, 0, Math.PI * 2);
    c.fill();
  }
  // Ammonites: spirals of pale shell.
  for (let i = 0; i < 16; i++) {
    const x = rnd() * W;
    const yy = RH * (0.15 + rnd() * 0.75);
    const r = 8 + rnd() * 16;
    wrapped(x, (xx) => {
      c.strokeStyle = '#efe0c0';
      c.lineWidth = 2;
      c.beginPath();
      for (let t = 0; t < 14; t += 0.2) {
        const rr = r * Math.exp(-t * 0.16);
        const px = xx + Math.cos(t) * rr;
        const py = yy + Math.sin(t) * rr;
        if (t === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
    });
  }
  // A few bones: a long one with knobs at the ends.
  for (let i = 0; i < 10; i++) {
    const x = rnd() * W;
    const yy = RH * (0.2 + rnd() * 0.7);
    const len = 20 + rnd() * 30;
    const a = rnd() * Math.PI;
    wrapped(x, (xx) => {
      c.save();
      c.translate(xx, yy);
      c.rotate(a);
      c.fillStyle = '#eadcc0';
      c.fillRect(-len / 2, -2.5, len, 5);
      for (const e of [-1, 1]) {
        c.beginPath();
        c.arc((e * len) / 2, -3, 4, 0, Math.PI * 2);
        c.arc((e * len) / 2, 3, 4, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    });
  }
}

/** An explorers' camp at dusk: a purple sky, dunes, far palms, the first stars. */
function camp(c: Ctx) {
  const rnd = dice('diorama-camp');
  sky(c, [
    [0, '#2a2a5a'],
    [0.5, '#8a5a7a'],
    [0.8, '#e89a6a'],
    [1, '#f5c58a'],
  ]);
  for (let i = 0; i < 80; i++) {
    c.fillStyle = `rgba(255,255,230,${0.4 + rnd() * 0.5})`;
    c.fillRect(rnd() * W, rnd() * RH * 0.4, 2, 2);
  }
  const dunes = wave(rnd, [
    [2, 12],
    [5, 7],
  ]);
  land(c, (x) => RH * 0.72 + dunes(x), '#a8705a');
  // Far palms.
  for (let i = 0; i < 12; i++) {
    const x = rnd() * W;
    const h = 40 + rnd() * 30;
    wrapped(x, (xx) => {
      const base = RH * 0.74 + dunes(xx);
      c.strokeStyle = '#3a2a3a';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(xx, base);
      c.quadraticCurveTo(xx + 8, base - h * 0.6, xx + 4, base - h);
      c.stroke();
      c.lineWidth = 3;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        c.beginPath();
        c.moveTo(xx + 4, base - h);
        c.quadraticCurveTo(
          xx + 4 + Math.cos(a) * 18,
          base - h - 8,
          xx + 4 + Math.cos(a) * 26,
          base - h + 10,
        );
        c.stroke();
      }
    });
  }
  const near = wave(rnd, [
    [3, 6],
    [9, 3],
  ]);
  land(c, (x) => RH * 0.85 + near(x), '#6a4438');
}

const PAINT: Record<Scene, (c: Ctx) => void> = {
  volcanoes,
  plains,
  mesas,
  swamp,
  forest,
  clouds,
  underwater,
  river,
  strata,
  camp,
};

/** The painted worlds of the halls, one row each (painted once, when first asked for). */
export function dioramaMaterial(): MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = RH * ROWS.length;
  const c = canvas.getContext('2d');
  if (c)
    ROWS.forEach((scene, i) => {
      c.save();
      c.translate(0, i * RH);
      c.beginPath();
      c.rect(0, 0, W, RH);
      c.clip();
      PAINT[scene](c);
      c.restore();
    });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.anisotropy = 4;
  // Lit like the walls, with a little light of its own (a painted sky is never dark).
  return new MeshStandardMaterial({
    map,
    emissive: new Color('#ffffff'),
    emissiveMap: map,
    emissiveIntensity: 0.35,
    roughness: 1,
  });
}

/** Which painted world each hall has round its walls. */
export const DIORAMA: Partial<Record<RoomId, Scene>> = {
  predators: 'volcanoes',
  longnecks: 'plains',
  horned: 'mesas',
  duckbills: 'swamp',
  small: 'forest',
  sky: 'clouds',
  sea: 'underwater',
  neighbours: 'river',
  fossils: 'strata',
  expedition: 'camp',
};
