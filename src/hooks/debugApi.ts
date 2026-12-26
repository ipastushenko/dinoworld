/**
 * Hooks for automated browser tests (Playwright). Only exposed as `window.__dino` in dev builds
 * and in a test build made with VITE_DEBUG_API=1 (to measure speed without dev slowness).
 */
export type DinoDebug = Record<string, unknown>;

declare global {
  interface Window {
    __dino?: DinoDebug;
  }
}

export const debugApi: DinoDebug = {};

if ((import.meta.env.DEV || import.meta.env.VITE_DEBUG_API) && typeof window !== 'undefined') {
  window.__dino = debugApi;
}
