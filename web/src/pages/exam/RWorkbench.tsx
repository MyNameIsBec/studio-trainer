/**
 * Editor R con «Esegui» ed «Esegui la selezione», senza correzione: è la pagina degli esercizi senza ciò che all'esame
 * non c'è. Che cosa si manda a R e come lo si mostra sta in `rRun.ts`, comune alle due.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CodeEditor, type CodeRun, type CodeSelection } from '../../components/CodeEditor.tsx';
import { RRunOutput } from '../../components/RRunOutput.tsx';
import { RUN_KEY_HINT, runAnnouncement, runCode, type RunOutput } from '../../rRun.ts';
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
  const [output, setOutput] = useState<RunOutput | null>(null);
  const [selected, setSelected] = useState<CodeSelection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const execute = async (part: CodeRun | null): Promise<number | undefined> => {
    if (busy || running.current) return;
    running.current = true;
    setBusy(true); setMine(true); setError(null); setOutput(null); setAnnounce('');
    try {
      const result = await runCode(api, id, code, part);
      if (!alive.current) return;
      setOutput(result); setAnnounce(runAnnouncement(result));
      return result.view.next;
    } catch (e) {
      if (alive.current) setError(`Esecuzione non riuscita: ${(e as Error).message}`);
    } finally {
      running.current = false;
      setBusy(false); // è della prova intera: va tolto anche se questo riquadro non c'è più
      if (alive.current) setMine(false);
    }
  };

  return (
    <>
      <CodeEditor value={code} language="r" label={label} onChange={onCode} onSelection={setSelected} onRun={(part) => (busy || running.current ? undefined : execute(part))} />
      <div class="actions">
        <button type="button" disabled={busy} onClick={() => execute(null)}>{mine ? 'Esecuzione in corso…' : 'Esegui'}</button>
        <button type="button" disabled={busy || !selected} onClick={() => execute(selected)}>Esegui la selezione</button>
      </div>
      <p class="hint">{RUN_KEY_HINT}</p>
      <p class="sr-only" role="status">{mine ? 'R sta lavorando…' : announce}</p>
      {error && <p class="error" role="alert">{error}</p>}
      {active && output && <RRunOutput output={output.view} selectionLine={output.selectionLine} cursor={output.cursor} />}
    </>
  );
}
