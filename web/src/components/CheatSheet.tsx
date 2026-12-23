import { useEffect, useState } from 'preact/hooks';
import type { Promemoria, PromemoriaKey } from '@so/shared';
import { api } from '../api.ts';
import { Markdown } from './Markdown.tsx';

/** Schede di sintassi accanto all'editor; si caricano alla prima apertura del pannello. */
export function CheatSheet({ keys }: { keys: PromemoriaKey[] }) {
  const [sheets, setSheets] = useState<Promemoria[] | null>(null);
  const [current, setCurrent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all(keys.map((k) => api.promemoria(k))).then(
      (s) => { if (!cancelled) setSheets(s); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, []);
  return (
    <aside class="cheatsheet" id="promemoria" aria-label="Promemoria" tabIndex={0}>
      {error && <p class="error" role="alert">Promemoria non disponibile: {error}</p>}
      {!sheets && !error && <p>Caricamento…</p>}
      {sheets && sheets.length > 1 && (
        <div class="sheet-tabs">
          {sheets.map((s, i) => (
            <button key={s.title} type="button" aria-pressed={i === current} onClick={() => setCurrent(i)}>{s.title}</button>
          ))}
        </div>
      )}
      {sheets?.map((s, i) => (
        <div key={s.title} hidden={i !== current}>
          <h2>{s.title}</h2>
          <Markdown text={s.markdown} />
        </div>
      ))}
    </aside>
  );
}
