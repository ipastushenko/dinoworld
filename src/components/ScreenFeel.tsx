import { useEffect, useRef } from 'react';

import { frameState } from '@/components/three/frameState';

interface Drop {
  x: number;
  y: number;
  r: number;
  speed: number;
  wait: number;
}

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

/** A new drop somewhere near the edges of the screen (never over the middle). */
function newDrop(w: number, h: number): Drop {
  const side = Math.floor(Math.random() * 4);
  const band = 0.17;
  const x =
    side === 0
      ? Math.random() * w * band
      : side === 1
        ? w - Math.random() * w * band
        : Math.random() * w;
  const y =
    side === 2
      ? Math.random() * h * band
      : side === 3
        ? h - Math.random() * h * band * 1.2
        : Math.random() * h;
  return { x, y, r: 5 + Math.random() * 9, speed: 0, wait: Math.random() * 3 };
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
        const want = Math.round(rainNow * 46);
        while (drops.length < want) drops.push(newDrop(cw, ch));
        if (drops.length > want && Math.random() < 0.05) drops.pop();
        ctx.clearRect(0, 0, cw, ch);
        drops = drops.map((d) => {
          d.wait -= dt;
          // A drop sits still, then slides down, faster and faster, and a new one comes.
          if (d.wait <= 0) d.speed = Math.min(260, d.speed + dt * 160 + d.r * dt * 8);
          d.y += d.speed * dt;
          return d.y - d.r > ch ? newDrop(cw, ch) : d;
        });
        for (const d of drops) {
          const g = ctx.createRadialGradient(
            d.x - d.r * 0.3,
            d.y - d.r * 0.4,
            d.r * 0.1,
            d.x,
            d.y,
            d.r,
          );
          g.addColorStop(0, 'rgba(255,255,255,0.75)');
          g.addColorStop(0.55, 'rgba(210,228,242,0.3)');
          g.addColorStop(1, 'rgba(90,110,130,0.5)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r * 0.85, d.r, 0, 0, Math.PI * 2);
          ctx.fill();
          if (d.speed > 20) {
            ctx.fillStyle = 'rgba(210,225,240,0.18)';
            ctx.fillRect(d.x - d.r * 0.25, d.y - d.r * 3, d.r * 0.5, d.r * 2.4);
          }
        }
        if (rainNow <= 0.01 && drops.every((d) => d.speed === 0)) drops = [];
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
