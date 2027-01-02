import { bodyIdOf, bodyOf } from './allBodies';
import { bakeCreature } from './bake';
import { packCreature } from './creatureFile';
import { hybridDesc } from './hybrid';

/** Bakes a lab hybrid's body away from the game's thread (several seconds each). */
export interface HybridJob {
  key: string;
  /** The game's species (their bodies' names are found here). */
  body: string;
  parts: string;
}

interface Scope {
  onmessage: ((e: MessageEvent<HybridJob>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;

scope.onmessage = (e) => {
  const { key, body, parts } = e.data;
  const buf = packCreature(
    bakeCreature(hybridDesc(bodyOf(bodyIdOf(body)), bodyOf(bodyIdOf(parts)))),
  );
  scope.postMessage({ key, buf }, [buf]);
};
