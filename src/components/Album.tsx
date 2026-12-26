import { useEffect, useState } from 'react';

import { ALBUM_SIZE, type Photo } from '@/game/photos';
import { SPECIES } from '@/game/species';
import { BIOME_INFO } from '@/game/world3d/noise';
import { useText } from '@/i18n/lang';
import { deletePicture, loadPicture } from '@/storage/photoStore';

/** One photo from the browser's storage (a grey card until it is loaded). */
function Picture({ id, alt }: { id: number; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadPicture(id).then((u) => {
      if (live) setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [id]);
  return url ? (
    <img className="album-pic" src={url} alt={alt} />
  ) : (
    <span className="album-pic album-empty">📷</span>
  );
}

/** The photo album in the backpack: small pictures, and a big one with what it shows. */
export function Album({
  photos,
  onDelete,
}: {
  photos: readonly Photo[];
  onDelete: (id: number) => void;
}) {
  const { t, dict } = useText();
  const [open, setOpen] = useState<number | null>(null);
  const caption = (p: Photo) => {
    const who = p.species
      ? `${SPECIES[p.species].emoji} ${dict.species[p.species].name}`
      : t('ui.album.view');
    const notes = [
      p.sleep ? t('ui.album.sleep') : '',
      p.night ? t('ui.album.night') : '',
      `${BIOME_INFO[p.biome].emoji} ${dict.biome[p.biome]}`,
    ].filter(Boolean);
    return `${who} · ${notes.join(' · ')}`;
  };
  const shown = photos.find((p) => p.id === open);
  if (shown) {
    return (
      <section className="album album-open" data-photo={shown.id}>
        <h3>{t('ui.album')}</h3>
        <Picture id={shown.id} alt={caption(shown)} />
        <p className="album-caption">{caption(shown)}</p>
        <div className="album-buttons">
          <button
            type="button"
            className="album-back"
            onClick={() => {
              setOpen(null);
            }}
          >
            {t('ui.album.back')}
          </button>
          <button
            type="button"
            className="album-delete"
            onClick={() => {
              if (!window.confirm(t('ui.album.deleteAsk'))) return;
              void deletePicture(shown.id);
              onDelete(shown.id);
              setOpen(null);
            }}
          >
            {t('ui.album.delete')}
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="album">
      <h3>{t('ui.album')}</h3>
      <p className="album-count">
        {photos.length > 0
          ? t('ui.album.count', { n: photos.length, total: ALBUM_SIZE })
          : t('ui.album.none')}
      </p>
      <ul className="album-grid">
        {photos.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="album-photo"
              data-photo={p.id}
              data-species={p.species ?? ''}
              title={caption(p)}
              onClick={() => {
                setOpen(p.id);
              }}
            >
              <Picture id={p.id} alt={caption(p)} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
