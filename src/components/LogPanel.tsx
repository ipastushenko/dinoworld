import { useState } from 'react';

import type { LogEntry } from '@/game/log';

interface LogPanelProps {
  count: number;
  getEntries: () => LogEntry[];
  clear: () => void;
}

export function LogPanel({ count, getEntries, clear }: LogPanelProps) {
  const [status, setStatus] = useState('');

  const download = () => {
    const blob = new Blob([JSON.stringify(getEntries(), null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dinoworld-log-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus('Файл скачан.');
  };

  const copy = () => {
    navigator.clipboard.writeText(JSON.stringify(getEntries())).then(
      () => {
        setStatus('Скопировано!');
      },
      () => {
        setStatus('Не получилось скопировать — скачай файл.');
      },
    );
  };

  const reset = () => {
    if (window.confirm('Удалить весь лог игры?')) {
      clear();
      setStatus('Лог очищен.');
    }
  };

  return (
    <details className="log-panel">
      <summary>🗒️ Лог для взрослых ({count} записей)</summary>
      <div className="row">
        <button type="button" onClick={download}>
          💾 Скачать лог
        </button>
        <button type="button" onClick={copy}>
          📋 Скопировать
        </button>
        <button type="button" onClick={reset}>
          🗑️ Очистить
        </button>
      </div>
      {status && <p className="about">{status}</p>}
    </details>
  );
}
