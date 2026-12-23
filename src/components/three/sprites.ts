import { CanvasTexture, SRGBColorSpace } from 'three';

const cache = new Map<string, CanvasTexture | null>();

/** A small texture with text or emoji, for icons that float over things. */
export function textSprite(
  key: string,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 128,
  h = 64,
) {
  if (cache.has(key)) return cache.get(key) ?? null;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  let texture: CanvasTexture | null = null;
  if (ctx) {
    draw(ctx, w, h);
    texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
  }
  cache.set(key, texture);
  return texture;
}

export const zzzTexture = () =>
  textSprite('zzz', (ctx) => {
    ctx.font = 'bold 44px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2a2a6a';
    ctx.fillStyle = '#ffffff';
    ctx.strokeText('Zzz', 10, 48);
    ctx.fillText('Zzz', 10, 48);
  });

export const sparkleTexture = () =>
  textSprite('sparkle', (ctx) => {
    ctx.font = '48px sans-serif';
    ctx.fillText('✨', 36, 50);
  });

/** Dots showing how sleepy a dinosaur is: filled ones are darts that hit. */
export const sleepTexture = (sleepiness: number, need: number) =>
  textSprite(`sleep-${sleepiness}-${need}`, (ctx, w, h) => {
    const r = 11;
    const gap = 30;
    const start = w / 2 - ((need - 1) * gap) / 2;
    for (let i = 0; i < need; i++) {
      ctx.beginPath();
      ctx.arc(start + i * gap, h / 2, r, 0, Math.PI * 2);
      ctx.fillStyle = i < sleepiness ? '#b48cff' : 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3a2a6a';
      ctx.stroke();
    }
  });

/** A rounded white label with dark text, for signs over farm buildings. */
export const labelTexture = (text: string) =>
  textSprite(
    `farm-label-${text}`,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 18);
      ctx.fill();
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3b2a17';
      ctx.fillText(text, w / 2, h / 2 + 2);
    },
    256,
    72,
  );

/** One big emoji, for moods over farm dinosaurs. */
export const emojiTexture = (emoji: string) =>
  textSprite(
    `emoji-${emoji}`,
    (ctx, w, h) => {
      ctx.font = '52px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, w / 2, h / 2 + 3);
    },
    64,
    64,
  );
