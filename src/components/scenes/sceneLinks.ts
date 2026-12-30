import { THINGS, isThing } from '@/components/worldLook/things';

/** Which scene is shown: "scene:forest", "look:farm", "dino:trex". */
export type SceneKey = `scene:${string}` | `look:${string}` | `dino:${string}`;

/** The link to a scene; a showcase keeps the place if it is shown there. */
export function sceneUrl(key: string, from: URL, biome?: string): string {
  const [kind, id = ''] = key.split(':');
  const u = new URL(from.origin + from.pathname);
  if (kind === 'look' && isThing(id)) {
    u.searchParams.set('look', id);
    const own = THINGS[id].biomes;
    u.searchParams.set(
      'biome',
      biome && (own as readonly string[]).includes(biome) ? biome : (own[0] ?? 'forest'),
    );
  } else if (kind === 'dino') {
    u.searchParams.set('scene', 'jungle');
    u.searchParams.set('creature', id);
  } else {
    u.searchParams.set('scene', id);
  }
  const quality = from.searchParams.get('quality');
  if (quality) u.searchParams.set('quality', quality);
  return u.toString();
}
