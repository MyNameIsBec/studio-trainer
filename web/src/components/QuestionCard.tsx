import { useEffect, useRef, useState } from 'preact/hooks';
import type { TheoryAnswerResult, TheoryQuestionView } from '@so/shared';
import { api } from '../api.ts';

export interface QuestionCardProps {
  question: TheoryQuestionView;
  /** `exam`: solo selezione, senza conferma né esito. */
  mode: 'practice' | 'exam';
  /** Indici originali delle opzioni scelte (selezione controllata, facoltativa). */
  selected?: number[];
  onChange?(s: number[]): void;
  /** Solo `practice`: chiamata quando il server ha corretto la risposta. */
  onAnswered?(r: TheoryAnswerResult): void;
}

/**
 * Testo semplice con `codice` e blocchi ```: niente markdown, che mangerebbe `*`, `<` e `$@`.
 * Un backtick spaiato resta com'è; per mostrare dei backtick si racchiudono tra doppi: `` `date` ``.
 */
function RichText({ text }: { text: string }) {
  return (
    <span class="rich-text">
      {text.split(/```(?:\w*\n)?/).map((block, i) =>
        i % 2 === 1
          ? <pre key={i}>{block.replace(/\n$/, '')}</pre>
          : block.split(/(``.+?``|`[^`]+`)/).map((part, j) => (j % 2 === 1
              ? <code key={`${i}.${j}`}>{part.startsWith('``') ? part.slice(2, -2).trim() : part.slice(1, -1)}</code>
              : part)),
      )}
    </span>
  );
}

const sectionLabel = (sezione: string): string => {
  if (sezione === 'extra') return 'Extra (non nel PDF)';
  if (sezione === 'approfondimenti') return 'Approfondimenti (non nel PDF)';
  return `Sezione ${sezione}`;
};

/** Cambiando domanda lo stato riparte da zero. */
export function QuestionCard(props: QuestionCardProps) {
  return <Card key={props.question.id} {...props} />;
}

function Card({ question, mode, selected, onChange, onAnswered }: QuestionCardProps) {
  const [own, setOwn] = useState<number[]>([]);
  const [result, setResult] = useState<TheoryAnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const chosen = selected ?? own;
  const toggle = (i: number) => {
    const next = !question.multiple ? [i]
      : chosen.includes(i) ? chosen.filter((c) => c !== i)
      : [...chosen, i].sort((a, b) => a - b);
    setOwn(next);
    onChange?.(next);
  };

  const submit = async (e: Event) => {
    e.preventDefault();
    // `busy` si aggiorna al render successivo: un doppio invio sposterebbe la scatola due volte.
    if (mode === 'exam' || result || sending.current || chosen.length === 0) return;
    sending.current = true;
    setBusy(true); setError(null);
    try {
      const r = await api.answerTheory(question.id, chosen);
      if (!alive.current) return;
      setResult(r);
      onAnswered?.(r);
    } catch (err) {
      sending.current = false;
      if (alive.current) setError(`Risposta non inviata: ${(err as Error).message}`);
    } finally { if (alive.current) setBusy(false); }
  };

  const mark = (i: number): { cls: string; text: string } | null => {
    if (!result) return null;
    const right = result.correctIndices.includes(i);
    const mine = chosen.includes(i);
    if (right) return { cls: 'ok', text: mine ? '✓ risposta corretta (la tua)' : '✓ risposta corretta' };
    return mine ? { cls: 'ko', text: '✗ la tua risposta (sbagliata)' } : null;
  };

  return (
    <div class="question-card">
      <form onSubmit={submit}>
        <fieldset disabled={busy || result !== null}>
          <legend><RichText text={question.stem} /></legend>
          {question.multiple && <p class="hint">Più risposte corrette: selezionale tutte.</p>}
          {question.options.map((option, i) => {
            const m = mark(i);
            return (
              <label key={i} class={`option ${m?.cls ?? ''}`}>
                <input
                  type={question.multiple ? 'checkbox' : 'radio'} name={`q-${question.id}`} value={i}
                  checked={chosen.includes(i)} onChange={() => toggle(i)}
                />
                <RichText text={option} />
                {m && <em class="mark">{m.text}</em>}
              </label>
            );
          })}
        </fieldset>
        {mode === 'practice' && !result && (
          <button type="submit" disabled={busy || chosen.length === 0}>{busy ? 'Invio…' : 'Conferma'}</button>
        )}
      </form>
      {error && <p class="error" role="alert">{error}</p>}
      {result && (
        <div class={`feedback ${result.correct ? 'ok' : 'ko'}`} role="status">
          <strong>{result.correct ? 'Risposta corretta' : 'Risposta sbagliata'}</strong>
          <p><RichText text={result.spiegazione} /></p>
          <p><a href={result.link}>{sectionLabel(result.sezione)}</a></p>
          <Flag questionId={question.id} />
        </div>
      )}
    </div>
  );
}

function Flag({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  if (state === 'sent') return <p>Segnalazione salvata.</p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)}>Segnala</button>;
  const send = async (e: Event) => {
    e.preventDefault();
    if (state === 'busy' || !reason.trim()) return;
    setState('busy'); setError(null);
    try {
      await api.flagQuestion(questionId, reason.trim());
      setState('sent');
    } catch (err) {
      setState('idle');
      setError(`Segnalazione non inviata: ${(err as Error).message}`);
    }
  };
  return (
    <form class="flag" onSubmit={send}>
      <label>Motivo della segnalazione <input type="text" maxLength={500} value={reason} onInput={(e) => setReason((e.target as HTMLInputElement).value)} /></label>
      <button type="submit" disabled={state === 'busy' || !reason.trim()}>Invia segnalazione</button>
      {error && <p class="error" role="alert">{error}</p>}
    </form>
  );
}
