/**
 * Editor R con «Esegui» ed «Esegui la selezione», senza correzione: è la pagina degli esercizi senza ciò che all'esame
 * non c'è. L'esecuzione ripete quella di CodeExercisePage: se là cambia che cosa si manda a R, qui si cambia `execute`.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { RRunView } from '@so/shared';
import { CodeEditor, type CodeSelection } from '../../components/CodeEditor.tsx';
import { RRunOutput } from '../../components/RRunOutput.tsx';
import { useApi } from '../../subject.ts';

export function RWorkbench({ id, label, code, onCode, active, busy, setBusy }: {
  id: string; label: string; code: string; onCode(v: string): void;
  /** Vero se è l'esercizio in vista: solo lui mostra l'uscita, che ha un id fisso. */
  active: boolean;
  /** R lavora per uno qualunque degli esercizi: uno alla volta. */
  busy: boolean; setBusy(b: boolean): void;
}) {
  const api = useApi();
  const [mine, setMine] = useState(false);
  const [output, setOutput] = useState<{ view: RRunView; selectionLine: number | null } | null>(null);
  const [selected, setSelected] = useState<CodeSelection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const execute = async (part: CodeSelection | null) => {
    if (busy || running.current) return;
    running.current = true;
    setBusy(true); setMine(true); setError(null); setOutput(null); setAnnounce('');
    try {
      const view = await api.runR(id, part ? { before: part.before, code: part.text } : { source: code });
      if (!alive.current) return;
      setOutput({ view, selectionLine: part && part.linesAbove + 1 });
      const { error: failure, beforeError } = view;
      setAnnounce(beforeError?.stopped ? 'Selezione non eseguita: errore nelle righe precedenti'
        : view.infrastructure ? 'R non si è potuto avviare'
          : (failure ? `Esecuzione finita con un errore${failure.line === undefined ? '' : ` alla riga ${failure.line}`}` : 'Esecuzione finita')
            + (beforeError ? '; ci sono errori nelle righe prima della selezione' : ''));
    } catch (e) {
      if (alive.current) setError(`Esecuzione non riuscita: ${(e as Error).message}`);
    } finally {
      running.current = false;
      if (alive.current) { setMine(false); setBusy(false); }
    }
  };

  return (
    <>
      <CodeEditor value={code} language="r" label={label} onChange={onCode} onSelection={setSelected} onRun={(part) => void execute(part)} />
      <div class="actions">
        <button type="button" disabled={busy} onClick={() => execute(null)}>{mine ? 'Esecuzione in corso…' : 'Esegui'}</button>
        <button type="button" disabled={busy || !selected} onClick={() => execute(selected)}>Esegui la selezione</button>
      </div>
      <p class="hint">Ctrl+Invio esegue la selezione, o la riga del cursore: le righe sopra vengono eseguite prima, in silenzio.</p>
      <p class="sr-only" role="status">{mine ? 'R sta lavorando…' : announce}</p>
      {error && <p class="error" role="alert">{error}</p>}
      {active && output && <RRunOutput output={output.view} selectionLine={output.selectionLine} />}
    </>
  );
}
