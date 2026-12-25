import { useEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, optionOrder, type PretestResult, type TheoryAnswerResult, type TheoryQuestionView } from '@so/shared';
import { splitFormulas } from '../note-markdown.ts';
import { nextPresentation } from '../presentation.ts';
import { spokenFormula } from '../spoken-formula.ts';
import { useApi, useSubject } from '../subject.ts';
import { Formula } from './NoteText.tsx';

export interface QuestionCardProps {
  question: TheoryQuestionView;
  /** `exam`: solo selezione, senza conferma né esito. */
  mode: 'practice' | 'exam';
  /**
   * Con l'id decide l'ordine delle opzioni: stessa presentazione, stesso ordine; `null`, l'ordine del file.
   * Senza, se ne prende una nuova a ogni comparsa. Indici scelti, inviati e ricevuti sono sempre gli originali.
   */
  presentation?: number | string | null;
  /** Indici originali delle opzioni scelte (selezione controllata, facoltativa). */
  selected?: number[];
  onChange?(s: number[]): void;
  /** Solo `practice`: esito già noto (report di una simulazione): la domanda è in sola lettura. */
  result?: TheoryAnswerResult;
  /** Solo `practice`: chiamata quando il server ha corretto la risposta. */
  onAnswered?(r: TheoryAnswerResult | PretestResult): void;
  /**
   * Chi corregge, al posto dell'invio normale (che conta per tentativi e Leitner). Se restituisce solo
   * `correct` la risposta giusta non viene mostrata: è la prova prima di leggere.
   */
  grade?(selected: number[]): Promise<TheoryAnswerResult | PretestResult>;
  /** Risposta già data e corretta, da mostrare così com'era. */
  answered?: { selected: number[]; result: TheoryAnswerResult };
  /** Dentro una lezione: rilegge il passaggio senza lasciarla. */
  onReread?(): void;
}

/**
 * Testo semplice con `codice` e blocchi ```: niente markdown, che mangerebbe `*`, `<` e `$@`.
 * Un backtick spaiato resta com'è; per mostrare dei backtick si racchiudono tra doppi: `` `date` ``.
 * Le formule `$…$` si disegnano, tranne in Sistemi Operativi: lì `$1` e `$?` sono shell.
 * `naming`: il testo dà il nome a un comando (la domanda, un’opzione), quindi le formule si dicono a parole.
 */
export function RichText({ text, naming = false }: { text: string; naming?: boolean }) {
  const withFormulas = useSubject().id !== 'so';
  const blocks = text.split(/```(?:\w*\n)?/);
  return (
    <span class={`rich-text${blocks.length > 1 && blocks[0]!.trim() === '' ? ' starts-with-code' : ''}`}>
      {blocks.map((block, i) =>
        i % 2 === 1
          ? <pre key={i}>{block.replace(/\n$/, '')}</pre>
          // l'a capo accanto a un blocco di codice lascerebbe una riga vuota
          : block.slice(i > 0 && block.startsWith('\n') ? 1 : 0, i < blocks.length - 1 && block.endsWith('\n') ? -1 : undefined).split(/(``.+?``|`[^`]+`)/).map((part, j) => (j % 2 === 1
              ? <code key={`${i}.${j}`}>{part.startsWith('``') ? part.slice(2, -2).trim() : part.slice(1, -1)}</code>
              : !withFormulas ? part
              : splitFormulas(part).map((piece, k) => (k % 2 === 1 ? <Formula key={`${i}.${j}.${k}`} tex={piece} source={`$${piece}$`} label={naming ? spokenFormula(piece) : undefined} /> : piece)))),
      )}
    </span>
  );
}

export const sectionLabel = (sezione: string): string => {
  if (sezione === 'extra') return 'Extra (non nel PDF)';
  if (sezione === 'approfondimenti') return 'Approfondimenti (non nel PDF)';
  return sezione.startsWith('lab.') ? `Laboratorio ${sezione.slice(4)}` : `Sezione ${sezione}`;
};

/** Cambiando domanda lo stato riparte da zero. */
export function QuestionCard(props: QuestionCardProps) {
  return <Card key={props.question.id} {...props} />;
}

function Card({ question, mode, selected, onChange, onAnswered, grade, answered, onReread, result: known, presentation }: QuestionCardProps) {
  const api = useApi();
  const { id: subject, prefix } = useSubject();
  const [drawn] = useState(() => (presentation === undefined ? nextPresentation(subject) : null));
  const order = optionOrder(question, presentation === undefined ? drawn : presentation);
  const [own, setOwn] = useState<number[]>(answered?.selected ?? []);
  const [result, setResult] = useState<TheoryAnswerResult | PretestResult | null>(known ?? answered?.result ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = result && 'correctIndices' in result ? result : null;
  const sending = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const root = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const stemId = `stem-${question.id}`;
  const hintId = `hint-${question.id}`;

  // "Conferma" sparisce e il focus andrebbe perso: lo si porta sull'esito. Con `onAnswered` ci pensa
  // la pagina; se intanto lo studente è passato altrove, non lo si sposta.
  useEffect(() => {
    const active = document.activeElement;
    if (result && !known && !onAnswered && (active === document.body || root.current?.contains(active))) {
      feedback.current?.focus({ preventScroll: true });
    }
  }, [result]);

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
      const r = await (grade?.(chosen) ?? api.answerTheory(question.id, chosen));
      if (!alive.current) return;
      setResult(r);
      onAnswered?.(r);
    } catch (err) {
      sending.current = false;
      if (alive.current) setError(`Risposta non inviata: ${(err as Error).message}`);
    } finally { if (alive.current) setBusy(false); }
  };

  const mark = (i: number): { cls: string; text: string } | null => {
    if (!full) return null;
    const right = full.correctIndices.includes(i);
    const mine = chosen.includes(i);
    if (right) return { cls: 'ok', text: mine ? '✓ risposta corretta (la tua)' : '✓ risposta corretta' };
    return mine ? { cls: 'ko', text: '✗ la tua risposta (sbagliata)' } : null;
  };

  return (
    <div class="question-card" ref={root}>
      <form onSubmit={submit}>
        {/* Il testo sta fuori dal fieldset: in una <legend> codice e più righe rompono bordo e larghezza. */}
        <div class="stem" id={stemId}><RichText text={question.stem} naming /></div>
        <fieldset disabled={busy || result !== null} aria-labelledby={stemId} aria-describedby={question.multiple ? hintId : undefined}>
          {question.multiple && <p class="hint" id={hintId}>Più risposte corrette: selezionale tutte.</p>}
          {order.map((i) => {
            const option = question.options[i]!;
            const m = mark(i);
            return (
              <label key={i} class={`option ${m?.cls ?? ''}`}>
                <input
                  type={question.multiple ? 'checkbox' : 'radio'} name={`q-${question.id}`} value={i}
                  checked={chosen.includes(i)} onChange={() => toggle(i)}
                />
                <span class="option-body">
                  <RichText text={option} naming />
                  {m && <em class="mark">{m.text}</em>}
                </span>
              </label>
            );
          })}
        </fieldset>
        {mode === 'practice' && !result && (
          <button type="submit" disabled={busy || chosen.length === 0}>{busy ? 'Invio…' : 'Conferma'}</button>
        )}
      </form>
      {error && <p class="error" role="alert">{error}</p>}
      {mode === 'practice' && (
        // La regione live esiste prima del contenuto, altrimenti l'esito non viene annunciato.
        <div role="status">
          {result && !full && (
            <div class="feedback" ref={feedback} tabIndex={-1}>
              {result.correct
                ? <><strong>Giusto.</strong> Leggi comunque: nel testo c’è il perché.</>
                : <><strong>Non è questa, ed è normale.</strong> Cercala nel testo.</>}
            </div>
          )}
          {full && (
            <div class={`feedback ${full.correct ? 'ok' : 'ko'}`} ref={feedback} tabIndex={-1}>
              <strong>{full.correct ? 'Risposta corretta' : chosen.length === 0 ? 'Nessuna risposta' : 'Risposta sbagliata'}</strong>
              <div class="explanation"><RichText text={full.spiegazione} /></div>
              <p class="actions">
                {!full.correct && !question.extra && (onReread
                  ? <button type="button" onClick={onReread}>Rileggi il passaggio</button>
                  : <a href={lessonPath(question.chapter, full.sezione, true, prefix)}>Ripassa: {sectionLabel(full.sezione)}</a>)}
                <a href={full.link}>{question.extra ? sectionLabel(full.sezione) : `${sectionLabel(full.sezione)} in Obsidian`}</a>
              </p>
            </div>
          )}
        </div>
      )}
      {full && <Flag questionId={question.id} />}
    </div>
  );
}

function Flag({ questionId }: { questionId: string }) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const saved = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  // Il modulo sparisce con il pulsante appena premuto: il focus passa alla conferma.
  useEffect(() => { if (state === 'sent') saved.current?.focus({ preventScroll: true }); }, [state]);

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
    <>
      {state !== 'sent' && !open && <button type="button" onClick={() => setOpen(true)}>Segnala</button>}
      {state !== 'sent' && open && (
        <form class="flag" onSubmit={send}>
          <label>Motivo della segnalazione <input ref={input} type="text" maxLength={500} value={reason} onInput={(e) => setReason((e.target as HTMLInputElement).value)} /></label>
          <button type="submit" disabled={state === 'busy' || !reason.trim()}>Invia segnalazione</button>
          {error && <p class="error" role="alert">{error}</p>}
        </form>
      )}
      {/* Presente da prima, vuota: altrimenti la conferma non viene annunciata. */}
      <div aria-live="polite">{state === 'sent' && <p ref={saved} tabIndex={-1}>Segnalazione salvata.</p>}</div>
    </>
  );
}
