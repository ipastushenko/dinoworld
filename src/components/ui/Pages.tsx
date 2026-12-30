import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';

import { useText } from '@/i18n/lang';

import { PlankButton } from './Wood';

/** The gap between columns (CSS px); a page is the box's width plus one gap. */
const GAP = 28;

interface PagesProps extends HTMLAttributes<HTMLDivElement> {
  /** How wide a column is at least (CSS px): cards want narrow ones, text wider. */
  column?: number;
  /** One page that is never cut into columns (a puzzle on its board). */
  whole?: boolean;
  children?: ReactNode;
}

/**
 * Long contents in pages, like a book, instead of a scrollbar: the text and cards flow into
 * columns as high as the window, and ◀ ▶ (or ← →) turn to the next screenful. Everything stays
 * in the page (nothing is cut or hidden from search); a click on something further on turns
 * to it by itself.
 */
export function Pages({
  column = 260,
  whole = false,
  className,
  children,
  style,
  ...rest
}: PagesProps) {
  const { t } = useText();
  const flow = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(1);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const el = flow.current;
    if (!el) return;
    const measure = () => {
      const step = el.clientWidth + GAP;
      if (el.clientWidth === 0) return;
      setCount(Math.max(1, Math.round((el.scrollWidth + GAP) / step)));
      setPage(Math.round(el.scrollLeft / step));
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    // Things bought, read or opened change how much there is.
    const changes = new MutationObserver(measure);
    changes.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener('scroll', measure);
    return () => {
      sizes.disconnect();
      changes.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, []);

  const turn = (to: number) => {
    const el = flow.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(count - 1, to)) * (el.clientWidth + GAP) });
  };

  useEffect(() => {
    if (count < 2) return;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight') turn(page + 1);
      else if (e.code === 'ArrowLeft') turn(page - 1);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  });

  return (
    <div className={`pages ${whole ? 'pages-whole' : ''} ${className ?? ''}`} {...rest}>
      <div
        ref={flow}
        className="pages-flow"
        style={whole ? style : { ...style, columnWidth: column, columnGap: GAP }}
      >
        {children}
      </div>
      {count > 1 && !whole && (
        <nav className="pages-bar" aria-label={t('ui.pages.of', { n: page + 1, total: count })}>
          <PlankButton
            className="pages-prev"
            disabled={page === 0}
            aria-label={t('ui.pages.prev')}
            onClick={() => {
              turn(page - 1);
            }}
          >
            ◀
          </PlankButton>
          <span className="pages-count">{t('ui.pages.of', { n: page + 1, total: count })}</span>
          <PlankButton
            className="pages-next"
            disabled={page >= count - 1}
            aria-label={t('ui.pages.next')}
            onClick={() => {
              turn(page + 1);
            }}
          >
            ▶
          </PlankButton>
        </nav>
      )}
    </div>
  );
}
