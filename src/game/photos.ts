/**
 * Photo hunting: P frames a shot, P again takes it. A wild dinosaur in the middle of the
 * frame and close enough is what the photo is of: its kind, colour, whether it sleeps,
 * whether it is night, and where. The pictures themselves live in the browser's storage
 * (photoStore.ts); the game keeps only what each one shows. The first photo of a kind puts it
 * in the Dinopedia as "seen".
 */
import type { DinoColor, GameState, Species } from '@/game/types';
import type { Biome } from '@/game/world3d/noise';
import { msg } from '@/i18n/msg';

export const ALBUM_SIZE = 36;
/** A dinosaur counts in a photo up to this far. */
export const PHOTO_REACH = 35;

export interface Photo {
  id: number;
  species: Species | null;
  color: DinoColor | null;
  sleep: boolean;
  night: boolean;
  biome: Biome;
}

export type Shot = Omit<Photo, 'id'>;

/** The photo was taken (the page has already stored its picture under `id`). */
export function takePhoto(state: GameState, id: number, shot: Shot): GameState {
  const full = state.photos.length >= ALBUM_SIZE;
  const photos = full ? state.photos : [...state.photos, { id, ...shot }];
  const { species } = shot;
  if (!species)
    return {
      ...state,
      photos,
      message: msg(full ? 'msg.photo.full' : 'msg.photo.view', { n: ALBUM_SIZE }),
    };
  const first = !state.seen[species];
  const t = state.tally;
  const tally = {
    ...t,
    photoKinds: (t.photoKinds ?? 0) + (first ? 1 : 0),
    photoNight: (t.photoNight ?? 0) + (shot.night ? 1 : 0),
    ...(shot.sleep
      ? { photoSleep: { ...t.photoSleep, [species]: (t.photoSleep?.[species] ?? 0) + 1 } }
      : {}),
  };
  const known = (state.dinopedia[species] ?? []).length > 0;
  const key = full
    ? 'msg.photo.full'
    : first && !known
      ? 'msg.photo.seen'
      : shot.sleep
        ? 'msg.photo.sleep'
        : 'msg.photo.dino';
  return {
    ...state,
    photos,
    tally,
    seen: first ? { ...state.seen, [species]: true } : state.seen,
    message: msg(key, { species, n: ALBUM_SIZE }),
  };
}

export function deletePhoto(state: GameState, id: number): GameState {
  return { ...state, photos: state.photos.filter((p) => p.id !== id) };
}
