import { useSyncExternalStore } from 'react';

import { bodyIdOf, bodyOf } from '@/components/jungle/creatures/allBodies';
import { assetOf, type CreatureAsset } from '@/components/jungle/creatures/creatureAsset';
import { unpackCreature } from '@/components/jungle/creatures/creatureFile';
import { hybridDesc } from '@/components/jungle/creatures/hybrid';
import type { HybridJob } from '@/components/jungle/creatures/hybrid.worker';
import { bakeHash } from '@/components/jungle/creatures/species';
import type { Species } from '@/game/types';

/**
 * The lab's hybrids in their own bodies (the head of the second species on the first one's
 * neck): baked in a worker the first time (several seconds, while the lab is at work), then
 * kept in the browser (IndexedDB), so the next time the game opens they are there at once.
 * Until a body is ready a hybrid shows its body species' own.
 */

const DB = 'dinoworld-hybrids';
const STORE = 'bodies';

const ready = new Map<string, CreatureAsset>();
const asked = new Set<string>();
/** Hybrids being read from the browser's store (the world waits for these, they are quick). */
const reading = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

const changed = () => {
  version++;
  for (const l of listeners) l();
};

export const hybridKey = (body: Species, parts: Species) => `${body}+${parts}`;

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      resolve(null);
    };
  });
}

async function stored(key: string): Promise<ArrayBuffer | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    req.onsuccess = () => {
      resolve(req.result instanceof ArrayBuffer ? req.result : null);
    };
    req.onerror = () => {
      resolve(null);
    };
  });
}

async function store(key: string, buf: ArrayBuffer): Promise<void> {
  const db = await open();
  if (!db) return;
  db.transaction(STORE, 'readwrite').objectStore(STORE).put(buf, key);
}

let worker: Worker | null = null;
const waiting: HybridJob[] = [];
let busy = false;

function next(): void {
  if (busy) return;
  const job = waiting.shift();
  if (!job) return;
  busy = true;
  worker ??= new Worker(new URL('../jungle/creatures/hybrid.worker.ts', import.meta.url), {
    type: 'module',
  });
  worker.onmessage = (e: MessageEvent<{ key: string; buf: ArrayBuffer }>) => {
    const { key, buf } = e.data;
    const copy = buf.slice(0);
    take(key, job.body as Species, job.parts as Species, buf);
    void store(storeKey(job.body as Species, job.parts as Species), copy);
    busy = false;
    next();
  };
  worker.onerror = () => {
    busy = false;
    next();
  };
  worker.postMessage(job);
}

/** The stored copy is only good for the same shapes (a species' shape may change in an update). */
const descOf = (body: Species, parts: Species) =>
  hybridDesc(bodyOf(bodyIdOf(body)), bodyOf(bodyIdOf(parts)));
const storeKey = (body: Species, parts: Species) =>
  `${hybridKey(body, parts)}#${String(bakeHash(descOf(body, parts)))}`;

function take(key: string, body: Species, parts: Species, buf: ArrayBuffer): boolean {
  const desc = descOf(body, parts);
  const baked = unpackCreature(buf);
  if (baked.joints !== desc.joints.length || baked.hash !== bakeHash(desc)) return false;
  ready.set(key, assetOf(desc, baked));
  changed();
  return true;
}

/** Makes sure a hybrid's body is (or is being) made: from the store, or baked anew. */
export function ensureHybrid(body: Species, parts: Species): void {
  const key = hybridKey(body, parts);
  if (asked.has(key)) return;
  asked.add(key);
  reading.add(key);
  changed();
  void stored(storeKey(body, parts))
    .then((buf) => {
      if (buf && take(key, body, parts, buf)) return;
      waiting.push({ key, body, parts });
      next();
    })
    .finally(() => {
      reading.delete(key);
      changed();
    });
}

/** Every asked hybrid has been looked for in the store (baking ones are not waited for). */
export const hybridsRead = () => reading.size === 0;

export const hybridAsset = (body: Species, parts: Species | undefined) =>
  parts ? ready.get(hybridKey(body, parts)) : undefined;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** A hybrid's body once it is ready (the component draws again then). */
export function useHybridAsset(body: Species, parts: Species | undefined) {
  useSyncExternalStore(subscribe, () => version);
  return hybridAsset(body, parts);
}

/** A hybrid's body when it is ready (the showcase waits for it to be baked). */
export function hybridReady(body: Species, parts: Species): Promise<CreatureAsset> {
  ensureHybrid(body, parts);
  return new Promise((resolve) => {
    const check = () => {
      const a = hybridAsset(body, parts);
      if (!a) return false;
      listeners.delete(check);
      resolve(a);
      return true;
    };
    if (!check()) listeners.add(check);
  });
}
