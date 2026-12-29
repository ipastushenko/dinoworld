import { LANGS } from '@/i18n/index';
import { textFor } from '@/i18n/lang';
import '@/styles/wood.css';

/**
 * Only for development (?gallery=ui): every piece of the "wooden camp" look on one sheet, to
 * check how planks, paper, rope, buttons and meters look together.
 */
export function UiGallery() {
  return (
    <div className="ui-gallery">
      <section className="w-wood w-nailed ui-gallery-board">
        <h1 className="ui-gallery-head">
          {LANGS.map(({ lang }) => textFor(lang).t('ui.city.title')).join(' · ')}
        </h1>
        <div className="ui-gallery-row">
          <button className="w-wood w-thin w-btn">🔨 Plank</button>
          <button className="w-wood w-thin w-btn w-moss">🎁 Moss</button>
          <button className="w-wood w-thin w-btn w-gold">📜 Gold</button>
          <button className="w-wood w-thin w-btn w-pressed">Pressed</button>
          <button className="w-wood w-thin w-btn" disabled>
            Disabled
          </button>
          <button className="w-wood w-thin w-btn w-round">🎒</button>
          <button className="w-wood w-thin w-btn w-close">×</button>
          <span className="w-key">E</span>
          <span className="w-key">Shift</span>
        </div>
        <div className="w-rope ui-gallery-rope" />
        <div className="ui-gallery-row">
          {LANGS.map(({ lang, flag }) => (
            <article key={lang} className="w-paper w-pin ui-gallery-sheet">
              <h2 className="w-title">
                {flag} {textFor(lang).t('ui.city.title')}
              </h2>
              <p>{textFor(lang).t('guide.rare')}</p>
              <div className="w-meter">
                <i style={{ width: '60%' }} />
              </div>
            </article>
          ))}
          <article className="w-paper w-pin w-pin-green w-green ui-gallery-sheet">
            <span className="w-caps">✔ ✔ ✔</span>
            <h2 className="w-title">🍃 💗</h2>
            <div className="w-meter w-food">
              <i style={{ width: '80%' }} />
            </div>
            <br />
            <div className="w-meter w-joy">
              <i style={{ width: '45%' }} />
            </div>
          </article>
          <article className="w-paper w-nail w-gold ui-gallery-sheet">
            <span className="w-caps">🎯</span>
            <p>{textFor('sr').t('ui.city.title')}</p>
          </article>
        </div>
        <div className="ui-gallery-row">
          {[400, 600, 700, 800, 900].map((w) => (
            <span key={w} style={{ fontWeight: w }} className="ui-gallery-weight">
              {w} {LANGS.map(({ lang }) => textFor(lang).t('ui.city.title')).join(' ')}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
