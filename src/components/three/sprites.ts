import { CanvasTexture, SRGBColorSpace, type Sprite, Vector3 } from 'three';

const cache = new Map<string, CanvasTexture | null>();

/** Our own emoji font (see global.css) first, so 🪙 is never a square. */
export const EMOJI_FONT = '"Dino Emoji"';
export const canvasFont = (style: string) => `${style} ${EMOJI_FONT}, system-ui, sans-serif`;

/** Textures drawn before the emoji font arrived; they are drawn again once it has. */
const redraws: (() => void)[] = [];
let fontReady = typeof document === 'undefined' || !('fonts' in document);
if (!fontReady) {
  void document.fonts
    .load(canvasFont('40px'), '\u{1FA99}\u{1FAA4}\u{1FAB5}\u{1FABA}🇬🇧🇷🇺🇷🇸')
    .catch(() => [])
    .then(() => {
      fontReady = true;
      for (const redraw of redraws.splice(0)) redraw();
    });
}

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
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    texture = made;
    if (!fontReady) {
      redraws.push(() => {
        ctx.clearRect(0, 0, w, h);
        draw(ctx, w, h);
        made.needsUpdate = true;
      });
    }
  }
  cache.set(key, texture);
  return texture;
}

export const zzzTexture = () =>
  textSprite('zzz', (ctx) => {
    ctx.font = canvasFont('bold 44px');
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2a2a6a';
    ctx.fillStyle = '#ffffff';
    ctx.strokeText('Zzz', 10, 48);
    ctx.fillText('Zzz', 10, 48);
  });

export const sparkleTexture = () =>
  textSprite('sparkle', (ctx) => {
    ctx.font = canvasFont('48px');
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
      ctx.font = canvasFont('bold 40px');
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
      ctx.font = canvasFont('52px');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, w / 2, h / 2 + 3);
    },
    64,
    64,
  );

/** An orange bubble with emoji, for "this pen needs help" over a pen. */
export const alertTexture = (text: string) =>
  textSprite(
    `farm-alert-${text}`,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgba(255,170,40,0.95)';
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 30);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#7a3d00';
      ctx.stroke();
      ctx.font = canvasFont('48px');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 3);
    },
    256,
    80,
  );

const signAt = new Vector3();

/**
 * Fades a flat sign out when the camera comes close (from `far` to `near` metres), so a big
 * flat picture never fills the screen right in front of the camera.
 */
export function fadeNear(sprite: Sprite, camera: Vector3, near = 5, far = 9) {
  sprite.getWorldPosition(signAt);
  const d = signAt.distanceTo(camera);
  const k = Math.max(0, Math.min(1, (d - near) / (far - near)));
  sprite.material.opacity = k;
  sprite.visible = k > 0.02;
}

/** A soft round glow, white in the middle (tinted by the sprite's colour). */
export const glowTexture = () =>
  textSprite(
    'glow',
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    64,
  );
