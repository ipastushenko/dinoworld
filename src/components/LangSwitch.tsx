import { LANGS } from '@/i18n';
import { setLang, useText } from '@/i18n/lang';

/** Three flags: the game speaks the chosen language and remembers it. */
export function LangSwitch() {
  const { lang, t } = useText();
  return (
    <div className="lang-switch" role="group" aria-label={t('ui.language')}>
      {LANGS.map((l) => (
        <button
          key={l.lang}
          type="button"
          title={l.label}
          aria-label={l.label}
          aria-pressed={l.lang === lang}
          onClick={() => {
            setLang(l.lang);
          }}
        >
          {l.flag}
        </button>
      ))}
    </div>
  );
}
