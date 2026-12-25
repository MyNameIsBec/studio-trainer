import { useEffect, useState } from 'preact/hooks';
import type { CalcListItem } from '@so/shared';
import { calcApi, calcPath } from './client.ts';

export interface CalcIndexProps {
  /** Prefisso della materia: "/fisica", "/statistica". */
  prefix: string;
  /** Titolo di un capitolo della materia; senza, si vede solo il numero. */
  chapterTitle?(chapter: number): string;
}

/** `<materia>/calcolo`: gli esercizi, capitolo per capitolo. */
export function CalcIndex({ prefix, chapterTitle }: CalcIndexProps) {
  const [list, setList] = useState<CalcListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setList(null); setError(null);
    calcApi.list(prefix).then((l) => { if (alive) setList(l); }, (e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [prefix]);

  const chapters = [...new Set(list?.map((e) => e.chapter))].sort((a, b) => a - b);
  return (
    <div class="exercise-list">
      <h1>Esercizi di calcolo</h1>
      <p class="hint">Ogni esercizio si può rifare con dati nuovi. La prima volta si apre con quelli {prefix === '/statistica' ? 'di un appello o della nota' : 'originali'}.</p>
      {error && <p class="error" role="alert">Esercizi non caricati: {error}</p>}
      {!list && !error && <p>Caricamento…</p>}
      {list?.length === 0 && <p>Non ci sono ancora esercizi di calcolo.</p>}
      {chapters.map((n) => (
        <section key={n}>
          <h2>Capitolo {n}{chapterTitle ? `. ${chapterTitle(n)}` : ''}</h2>
          <ul>
            {list!.filter((e) => e.chapter === n).map((e) => <li key={e.id}><a href={calcPath(prefix, e.id)}>{e.title}</a>{e.passed && <span class="badge">✓ superato</span>}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
