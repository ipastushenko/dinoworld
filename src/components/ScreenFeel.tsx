import { useEffect, useRef } from 'react';

import { type Drop, newDrop } from '@/components/screenDrops';
import { frameState } from '@/components/three/frameState';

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

/**
 * How the weather feels on the screen: frost creeps in from the edges in the snow (more at
 * night), and raindrops sit on the edges of the "glass" and slide down in the rain. Only at
 * the edges and under the game's panels, so no text is covered.
 */
export function ScreenFeel() {
  const frost = useRef<HTMLDivElement>(null);
  const rain = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const f = frost.current;
    const canvas = rain.current;
    if (!f || !canvas) return;
    f.style.backgroundImage = `url(${frostPicture(960, 600)})`;
    let drops: Drop[] = [];
    let frostNow = 0;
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
      f.style.opacity = frostNow.toFixed(3);
      f.dataset.on = frostNow > 0.05 ? '1' : '0';
      canvas.dataset.on = rainNow > 0.05 ? '1' : '0';

      const ctx = canvas.getContext('2d');
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (ctx && (rainNow > 0.01 || drops.length > 0)) {
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw;
          canvas.height = ch;
        }
        // New drops come only while it rains; when it stops, the glass dries in a few seconds.
        const want = Math.round(rainNow * 40);
        if (rainNow > 0.05 && drops.length < want && Math.random() < dt * 30) {
          drops.push(newDrop(cw, ch));
        }
        ctx.clearRect(0, 0, cw, ch);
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
          return d.wet > 0 && d.y - d.r < ch;
        });
        for (const d of drops) {
          const a = d.wet;
          const g = ctx.createRadialGradient(
            d.x - d.r * 0.3,
            d.y - d.r * 0.4,
            d.r * 0.1,
            d.x,
            d.y,
            d.r,
          );
          g.addColorStop(0, `rgba(255,255,255,${(0.55 * a).toFixed(3)})`);
          g.addColorStop(0.6, `rgba(220,234,246,${(0.18 * a).toFixed(3)})`);
          g.addColorStop(1, `rgba(200,218,232,${(0.25 * a).toFixed(3)})`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r * 0.85, d.r, 0, 0, Math.PI * 2);
          ctx.fill();
          if (d.speed > 20 && d.slide > 0) {
            ctx.fillStyle = `rgba(220,232,244,${(0.1 * a).toFixed(3)})`;
            ctx.fillRect(d.x - d.r * 0.2, d.y - d.r * 2.6, d.r * 0.4, d.r * 2);
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="screen-feel" aria-hidden="true">
      <div ref={frost} className="screen-frost" />
      <canvas ref={rain} className="screen-rain" />
    </div>
  );
}
