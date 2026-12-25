/** «Esegui» in R, uguale nella pagina degli esercizi e nelle prove: che cosa si manda, che cosa si mostra e si annuncia. */
import type { RRunView } from '@so/shared';
import type { CodeRun } from './components/CodeEditor.tsx';
import type { useApi } from './subject.ts';

/** `selectionLine` e `cursor` come li vuole `RRunOutput`. */
export interface RunOutput { view: RRunView; selectionLine: number | null; cursor: boolean }

export const RUN_KEY_HINT = 'Ctrl+Invio esegue la selezione, oppure tutta l’istruzione sulla riga del cursore e poi passa alla successiva: le righe sopra vengono eseguite prima, in silenzio.';

/**
 * Esegue tutto il codice (`part` null), una selezione o l'istruzione del cursore.
 * Di una selezione si manda anche ciò che la precede: R lo esegue in silenzio, e le righe restano quelle dell'editor.
 * Dal cursore si manda tutto il file con la riga, e la risposta dice dove andare dopo (`view.next`).
 */
export async function runCode(api: ReturnType<typeof useApi>, id: string, code: string, part: CodeRun | null): Promise<RunOutput> {
  const cursor = part !== null && 'line' in part;
  const view = await api.runR(id, part === null ? { source: code }
    : 'line' in part ? { source: part.source, line: part.line } : { before: part.before, code: part.text, after: part.after });
  const selectionLine = part === null ? null : 'line' in part ? view.ran?.from ?? part.line : part.linesAbove + 1;
  return { view, selectionLine, cursor };
}

/** Per i lettori di schermo. */
export function runAnnouncement({ view, cursor }: RunOutput): string {
  const { error, beforeError } = view;
  return beforeError?.stopped ? `${cursor ? 'Istruzione non eseguita' : 'Selezione non eseguita'}: errore nelle righe precedenti`
    : view.infrastructure ? 'R non si è potuto avviare'
      : cursor && !view.ran && !error ? 'Nessuna istruzione da eseguire'
        : (error ? `Esecuzione finita con un errore${error.line === undefined ? '' : ` alla riga ${error.line}`}` : 'Esecuzione finita')
          + (beforeError ? `; ci sono errori nelle righe prima ${cursor ? 'dell’istruzione' : 'della selezione'}` : '');
}
