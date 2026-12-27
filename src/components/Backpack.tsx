import { useEffect, useState } from 'react';

import { bagItems, type InventoryProps } from '@/game/bag';
import { DIARY_PAGES, pagesFound, pageText, pageTitle, type Diary } from '@/game/diary';
import { MAP_NOTES, mapsRead, noteText, noteTitle, type Maps } from '@/game/maps';
import type { Photo } from '@/game/photos';
import { useText } from '@/i18n/lang';

import { Album } from './Album';
import { KeyLine } from './KeyText';

/** What the explorer carries, each thing with what it is for, and every button of the game. */
export function Backpack({
  state,
  pad,
  onClose,
  onDeletePhoto,
}: {
  state: InventoryProps & {
    diary: Diary;
    maps?: Maps;
    photos: readonly Photo[];
    volcanoSeen?: true;
  };
  pad: boolean;
  onClose: () => void;
  onDeletePhoto: (id: number) => void;
}) {
  const { t } = useText();
  const [reading, setReading] = useState<number | null>(null);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      if (reading !== null) setReading(null);
      else onClose();
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [onClose, reading]);
  return (
    <div className="overlay backpack-overlay">
      <div className="panel backpack" role="dialog" aria-label={t('ui.bag')}>
        <h2>{t('ui.bag')}</h2>
        <ul className="bag-list">
          {bagItems(state).map((x) => (
            <li key={x.id} data-item={x.id} className={x.n > 0 ? '' : 'bag-none'}>
              <span className="bag-emoji">{x.emoji}</span>
              <span className="bag-text">
                <strong>
                  {t(x.name)}: {x.n}
                </strong>
                <span>{t(x.about)}</span>
              </span>
            </li>
          ))}
        </ul>
        <DiaryBook diary={state.diary} reading={reading} onRead={setReading} />
        <MapNotes maps={state.maps ?? {}} />
        <NatureNotes volcano={state.volcanoSeen === true} />
        <Album photos={state.photos} onDelete={onDeletePhoto} />
        <h3>{t('ui.bag.keys')}</h3>
        <p className="bag-keys">
          <KeyLine text={t(pad ? 'ui.help.pad' : 'ui.help.keys')} />
        </p>
        <button type="button" className="bag-close" onClick={onClose}>
          {t('ui.bag.close')}
        </button>
      </div>
    </div>
  );
}

/** Tom's maps: the notes read so far, each one opens like Mira's plant notes. */
function MapNotes({ maps }: { maps: Maps }) {
  const { t } = useText();
  const read = Array.from({ length: MAP_NOTES }, (_, i) => i + 1).filter((n) => maps[n]);
  return (
    <details className="diary nature map-notes">
      <summary>
        <h3>{t('ui.maps')}</h3>
      </summary>
      <p className="nature-intro">{t('ui.maps.intro')}</p>
      <p className="map-count">{t('ui.maps.count', { have: mapsRead(maps), total: MAP_NOTES })}</p>
      <dl className="map-list">
        {read.map((n) => (
          <div key={n} data-map={n}>
            <dt>
              {n}. {t(noteTitle(n))}
            </dt>
            <dd className="map-text">{t(noteText(n))}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** The ancient plants and finds of the valley, in Mira's words (always there to read). */
const NATURE = [
  'ginkgo',
  'magnolia',
  'araucaria',
  'sequoia',
  'treeFern',
  'cycad',
  'horsetail',
  'lepidodendron',
  'prototaxites',
  'ammonite',
  'amber',
  'fossils',
  'standingStones',
] as const;

function NatureNotes({ volcano }: { volcano: boolean }) {
  const { t } = useText();
  const notes = volcano ? (['volcano', ...NATURE] as const) : NATURE;
  return (
    <details className="diary nature">
      <summary>
        <h3>{t('ui.nature')}</h3>
      </summary>
      <p className="nature-intro">{t('ui.nature.intro')}</p>
      <dl className="nature-notes">
        {notes.map((id) => (
          <div key={id} data-note={id}>
            <dt>{t(`nature.${id}.title`)}</dt>
            <dd className="nature-text">{t(`nature.${id}.text`)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** The diary of the lost expedition: the pages found, and the one being read. */
function DiaryBook({
  diary,
  reading,
  onRead,
}: {
  diary: Diary;
  reading: number | null;
  onRead: (n: number | null) => void;
}) {
  const { t } = useText();
  const found = pagesFound(diary);
  if (reading !== null && diary[reading]) {
    return (
      <section className="diary diary-reading" data-page={reading}>
        <h3>
          {t('ui.diary.page', { n: reading })}. {t(pageTitle(reading))}
        </h3>
        <p className="diary-text">{t(pageText(reading))}</p>
        <button
          type="button"
          className="diary-back"
          onClick={() => {
            onRead(null);
          }}
        >
          {t('ui.diary.back')}
        </button>
      </section>
    );
  }
  return (
    <section className="diary">
      <h3>{t('ui.diary')}</h3>
      <p className="diary-count">
        {found > 0 ? t('ui.diary.count', { n: found, total: DIARY_PAGES }) : t('ui.diary.none')}
      </p>
      <ol className="diary-pages">
        {Array.from({ length: DIARY_PAGES }, (_, i) => i + 1).map((n) =>
          diary[n] ? (
            <li key={n}>
              <button
                type="button"
                className="diary-page"
                data-page={n}
                onClick={() => {
                  onRead(n);
                }}
              >
                <span className="diary-n">{n}</span> {t(pageTitle(n))}
              </button>
            </li>
          ) : (
            <li key={n} className="diary-missing">
              <span className="diary-n">{n}</span> {t('ui.diary.missing')}
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
