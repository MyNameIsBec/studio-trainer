import { useRef, useState } from 'preact/hooks';
import type { CodeKind } from '@so/shared';
import { useApi } from '../subject.ts';
import { Markdown } from './Markdown.tsx';

/** Suggerimenti graduali: il successivo si può chiedere solo dopo il precedente. Va montato con `key` per esercizio. */
export function HintPanel({ kind, id, count }: { kind: CodeKind; id: string; count: number }) {
  const api = useApi();
  const [shown, setShown] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Un ref, non lo stato: due clic nello stesso istante vedrebbero entrambi `busy` ancora falso.
  const pending = useRef(false);

  if (count === 0) return null;
  const next = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(null);
    try {
      const { text } = await api.hint(kind, id, shown.length + 1);
      setShown((s) => [...s, text]);
    } catch (e) {
      setError(`Suggerimento non disponibile: ${(e as Error).message}`);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <section class="hints" aria-label="Suggerimenti">
      {shown.length > 0 && <ol aria-live="polite">{shown.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ol>}
      {error && <p class="error" role="alert">{error}</p>}
      {shown.length < count && (
        <button type="button" disabled={busy} onClick={next}>Suggerimento {shown.length + 1} di {count}</button>
      )}
    </section>
  );
}
