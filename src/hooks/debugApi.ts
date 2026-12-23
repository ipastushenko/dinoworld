/**
 * Hooks for automated browser tests (Playwright). Only exposed as `window.__dino` in dev builds.
 */
export type DinoDebug = Record<string, unknown>;

declare global {
  interface Window {
    __dino?: DinoDebug;
  }
}

export const debugApi: DinoDebug = {};

if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__dino = debugApi;
}
