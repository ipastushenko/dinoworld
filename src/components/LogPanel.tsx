import { useState } from 'react';

import type { LogEntry } from '@/game/log';
import { useText } from '@/i18n/lang';

interface LogPanelProps {
  count: number;
  getEntries: () => LogEntry[];
  clear: () => void;
}

export function LogPanel({ count, getEntries, clear }: LogPanelProps) {
  const { t } = useText();
  const [status, setStatus] = useState('');

  const download = () => {
    const blob = new Blob([JSON.stringify(getEntries(), null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dinoworld-log-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus(t('ui.log.downloaded'));
  };

  const copy = () => {
    navigator.clipboard.writeText(JSON.stringify(getEntries())).then(
      () => {
        setStatus(t('ui.log.copied'));
      },
      () => {
        setStatus(t('ui.log.copyFailed'));
      },
    );
  };

  const reset = () => {
    if (window.confirm(t('ui.log.confirmClear'))) {
      clear();
      setStatus(t('ui.log.cleared'));
    }
  };

  return (
    <details className="log-panel">
      <summary>{t('ui.log.title', { n: count })}</summary>
      <div className="row">
        <button type="button" onClick={download}>
          {t('ui.log.download')}
        </button>
        <button type="button" onClick={copy}>
          {t('ui.log.copy')}
        </button>
        <button type="button" onClick={reset}>
          {t('ui.log.clear')}
        </button>
      </div>
      {status && <p className="about">{status}</p>}
    </details>
  );
}
