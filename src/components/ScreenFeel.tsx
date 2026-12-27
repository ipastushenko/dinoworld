import { useEffect, useRef } from 'react';

import { type Drop, newDrop } from '@/components/screenDrops';
import { frameState } from '@/components/three/frameState';
import { getGpuState, gpuNotWorking } from '@/game/gpuCheck';
import { getStats } from '@/game/graphicsStats';

/** Frost crystals growing in from the edges: drawn once into a picture. */
function frostPicture(w: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const edge = Math.min(w, h) * 0.13;
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    // A point near one of the four edges, then a little feathery branch growing inwards.
    const side = i % 4;
    const t = Math.random();
    const d = Math.random() ** 2 * edge;
    let x = side === 0 ? d : side === 1 ? w - d : t * w;
    let y = side === 2 ? d : side === 3 ? h - d : t * h;
    let a =
      (side === 0 ? 0 : side === 1 ? Math.PI : side === 2 ? Math.PI / 2 : -Math.PI / 2) +
      (Math.random() - 0.5) * 1.4;
    const len = 6 + Math.random() * 18;
    ctx.strokeStyle = `rgba(235, 246, 255, ${0.25 + Math.random() * 0.35})`;
    ctx.lineWidth = 0.6 + Math.random() * 1.2;
    for (let s = 0; s < 3; s++) {
      const nx = x + Math.cos(a) * len;
      const ny = y + Math.sin(a) * len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      // Little side needles.
      for (const turn of [-0.8, 0.8]) {
        ctx.beginPath();
        ctx.moveTo((x + nx) / 2, (y + ny) / 2);
        ctx.lineTo(
          (x + nx) / 2 + Math.cos(a + turn) * len * 0.4,
          (y + ny) / 2 + Math.sin(a + turn) * len * 0.4,
        );
        ctx.stroke();
      }
      x = nx;
      y = ny;
      a += (Math.random() - 0.5) * 0.9;
    }
  }
  return c.toDataURL();
}

/** Most drops on the glass at once ("Fast": fewer). */
const MAX_DROPS = 40;
const MAX_DROPS_FAST = 15;

/**
 * How the weather feels on the screen: frost creeps in from the edges in the snow (more at
 * night), and raindrops sit on the edges of the "glass" and slide down in the rain. Only at
 * the edges and under the game's panels, so no text is covered.
 *
 * Each drop is a small element moved only by `transform` to whole pixels (a full-screen canvas
 * redrawn every frame cost much). Drops get no layers of their own: many small layers cost the
 * browser more than repainting a few small spots.
 */
export function ScreenFeel() {
  const frost = useRef<HTMLDivElement>(null);
  const rain = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = frost.current;
    const glass = rain.current;
    if (!f || !glass) return;
    f.style.backgroundImage = `url(${frostPicture(960, 600)})`;
    // A pool of drop elements, made once.
    const pool: HTMLDivElement[] = [];
    for (let i = 0; i < MAX_DROPS; i++) {
      const el = document.createElement('div');
      el.className = 'screen-drop';
      el.style.display = 'none';
      glass.appendChild(el);
      pool.push(el);
    }
    const live = new Map<Drop, HTMLDivElement>();
    let drops: Drop[] = [];
    let frostNow = 0;
    let frostShown = -1;
    let frostOn = '';
    let rainOn = '';
    let rainNow = 0;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const indoors = frameState.insideBuilding !== null;
      const night = 1 - frameState.daylight;
      const snow = Math.max(0, Math.min(1, (frameState.sky.snow - 0.45) / 0.35));
      const frostWant = indoors ? 0 : snow * (0.4 + 0.45 * night);
      const w = frameState.weather;
      const wet = w.kind === 'rain' || w.kind === 'storm' ? w.strength : 0;
      const rainWant = indoors ? 0 : wet;
      frostNow += (frostWant - frostNow) * Math.min(1, dt * 0.4);
      rainNow += (rainWant - rainNow) * Math.min(1, dt * 0.8);
      // Styles are touched only when they change.
      const shown = Math.round(frostNow * 200) / 200;
      if (shown !== frostShown) {
        frostShown = shown;
        f.style.opacity = String(shown);
      }
      const fOn = frostNow > 0.05 ? '1' : '0';
      if (fOn !== frostOn) f.dataset.on = frostOn = fOn;
      const rOn = rainNow > 0.05 ? '1' : '0';
      if (rOn !== rainOn) glass.dataset.on = rainOn = rOn;

      if (rainNow > 0.01 || drops.length > 0) {
        const cw = glass.clientWidth;
        const ch = glass.clientHeight;
        // New drops come only while it rains; when it stops, the glass dries in a few seconds.
        // Without the graphics card the browser puts every moving thing over the 3D picture
        // together on the processor: no drops then (the rain in the world stays).
        const most = gpuNotWorking(getGpuState())
          ? 0
          : getStats().level === 'low'
            ? MAX_DROPS_FAST
            : MAX_DROPS;
        const want = Math.min(most, Math.round(rainNow * most));
        if (rainNow > 0.05 && drops.length < want && Math.random() < dt * 30) {
          const d = newDrop(cw, ch);
          const el = pool.find((p) => p.style.display === 'none');
          if (el) {
            const size = d.r * 2;
            el.style.width = `${(size * 0.85).toFixed(1)}px`;
            el.style.height = `${size.toFixed(1)}px`;
            el.style.setProperty('--trail', `${(d.r * 2).toFixed(1)}px`);
            el.style.display = '';
            live.set(d, el);
            drops.push(d);
          }
        }
        const drying = rainNow < 0.05;
        drops = drops.filter((d) => {
          d.wait -= dt;
          // A drop sits still, then slides down a little, faster and faster, and dries up.
          if (d.wait <= 0 && d.slide > 0) {
            d.speed = Math.min(160, d.speed + dt * 120 + d.r * dt * 8);
            const step = d.speed * dt;
            d.y += step;
            d.slide -= step;
          }
          if (d.slide <= 0 || drying) d.wet -= dt * (drying ? 0.5 : 0.8);
          const el = live.get(d);
          const keep = d.wet > 0 && d.y - d.r < ch;
          if (!el) return keep;
          if (!keep) {
            el.style.display = 'none';
            el.classList.remove('sliding');
            live.delete(d);
            return false;
          }
          el.style.transform = `translate(${Math.round(d.x - d.r * 0.85)}px, ${Math.round(d.y - d.r)}px)`;
          el.style.opacity = d.wet.toFixed(2);
          el.classList.toggle('sliding', d.speed > 20 && d.slide > 0);
          return true;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      for (const el of pool) el.remove();
    };
  }, []);
  return (
    <div className="screen-feel" aria-hidden="true">
      <div ref={frost} className="screen-frost" />
      <div ref={rain} className="screen-rain" />
    </div>
  );
}
