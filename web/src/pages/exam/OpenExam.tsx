/** La prova in corso: quattro esercizi, tempo che informa e non interrompe, consegna. Nessun aiuto e nessun esito. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { hasCode, type ROpenExam, type RSlot } from '@so/shared';
import { NoteText } from '../../components/NoteText.tsx';
import { useSubject } from '../../subject.ts';
import { isStarted, pendingChoice, readWork, useField, type Field } from './draft.ts';
import { RWorkbench } from './RWorkbench.tsx';

const TICK_MS = 500;
const SOON_MIN = 15;

/** Secondi che mancano, negativi oltre il tempo; dall'avvio, così ricariche e pagina chiusa non li spostano. */
function useLeft({ startedAt, durationMin }: ROpenExam['spec']): number {
  const left = () => Math.ceil((Date.parse(startedAt) + durationMin * 60_000 - Date.now()) / 1000);
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    const tick = () => setSeconds(left());
    const timer = setInterval(tick, TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [startedAt, durationMin]);
  return seconds;
}

function Clock({ left }: { left: number }) {
  const over = left < 0;
  const s = Math.abs(left);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    <span class={left <= 0 ? 'timer urgent' : 'timer'} role="timer" aria-label={over ? 'Tempo oltre la durata' : 'Tempo rimanente'}>
      {over && '+'}{Math.floor(s / 3600)}:{two(Math.floor(s / 60) % 60)}:{two(s % 60)}
    </span>
  );
}

function Conflict({ what, field }: { what: string; field: Field }) {
  if (!field.conflict) return null;
  return (
    <div class="confirm" role="alert">
      <p>{what} di questo esercizio è cambiato in un’altra scheda. Ci sono due versioni, conservate entrambe: qui vedi quella non ancora salvata.</p>
      <div class="actions">
        <button type="button" onClick={() => field.resolve('questa')}>Tieni questa versione</button>
        <button type="button" onClick={() => field.resolve('altra')}>Usa l’altra versione</button>
      </div>
    </div>
  );
}

interface PanelState { code: boolean; comment: boolean; conflict: boolean; saved: boolean }

function ExercisePanel({ examId, exercise, active, busy, setBusy, onState }: {
  examId: string; exercise: ROpenExam['exercises'][number]; active: boolean; busy: boolean; setBusy(b: boolean): void; onState(slot: RSlot, s: PanelState): void;
}) {
  const { slot, id, trace, starter } = exercise;
  const code = useField(examId, slot, 'codice', starter);
  const comment = useField(examId, slot, 'commento', '');
  const state: PanelState = {
    code: hasCode(code.text, starter), comment: comment.text.trim() !== '', conflict: code.conflict || comment.conflict, saved: code.saved && comment.saved,
  };
  useLayoutEffect(() => onState(slot, state), Object.values(state));
  const commentId = `prova-commento-${slot}`;
  return (
    <div role="tabpanel" id={`prova-${slot}`} aria-labelledby={`prova-tab-${slot}`} hidden={!active}>
      <h1 class="exam-slot">Esercizio {slot.slice(1)}</h1>
      <NoteText text={trace} cover={false} />
      <Conflict what="Il codice" field={code} />
      <RWorkbench id={id} label={`Codice R, ${slot}`} code={code.text} onCode={code.set} active={active} busy={busy} setBusy={setBusy} />
      <section class="r-comment">
        <h2><label for={commentId}>Commento<span class="sr-only">, {slot}</span></label></h2>
        <p class="hint" id={`${commentId}-nota`}>All’esame i risultati vanno commentati: scrivi qui, o nel codice con #. L’app non corregge i commenti.</p>
        <Conflict what="Il commento" field={comment} />
        <textarea id={commentId} rows={6} aria-describedby={`${commentId}-nota`} value={comment.text} onInput={(e) => comment.set((e.target as HTMLTextAreaElement).value)} />
      </section>
    </div>
  );
}

/** Nella pagina e non con `confirm()`, che fermerebbe tutto il resto. */
function ConfirmSubmit({ missing, onCancel, onConfirm }: { missing: string[]; onCancel(): void; onConfirm(): void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancel.current?.focus(); }, []);
  return (
    <div class="confirm" role="alertdialog" aria-labelledby="prova-consegna" aria-describedby="prova-manca">
      <p id="prova-consegna"><strong>Consegnare la prova?</strong> Dopo la consegna non si può più modificare.</p>
      <div id="prova-manca">{missing.length > 0 && <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>}</div>
      <div class="actions">
        <button type="button" ref={cancel} onClick={onCancel}>Continua la prova</button>
        <button type="button" class="primary" onClick={onConfirm}>Consegna definitivamente</button>
      </div>
    </div>
  );
}

export function OpenExam({ exam, sending, error, onSubmit }: {
  exam: ROpenExam; sending: boolean; error: string | null; onSubmit(work: ReturnType<typeof readWork>): void;
}) {
  const { id: subject } = useSubject();
  const { spec, exercises } = exam;
  const [active, setActive] = useState(0);
  const [states, setStates] = useState<Partial<Record<RSlot, PanelState>>>({});
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [choose, setChoose] = useState(false);
  /** Riquadri da rimontare perché rileggano una scelta rimasta aperta in un'altra scheda. */
  const [reread, setReread] = useState<Partial<Record<RSlot, number>>>({});
  const [started] = useState(() => isStarted(subject, spec.id));
  const left = useLeft(spec);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const submitButton = useRef<HTMLButtonElement>(null);
  // Ogni esercizio si riapre dove lo si era lasciato.
  const scrolls = useRef<number[]>([]);
  const show = (i: number) => { scrolls.current[active] = window.scrollY; setActive(i); };
  useLayoutEffect(() => { window.scrollTo(0, scrolls.current[active] ?? 0); }, [active]);

  const onKey = (e: KeyboardEvent) => {
    const n = exercises.length;
    const to = { ArrowRight: (active + 1) % n, ArrowLeft: (active + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
    tabs.current[to]?.focus();
  };

  const without = (what: 'code' | 'comment') => exercises.map((e) => e.slot).filter((s) => !states[s]?.[what]).join(', ');
  const missing = [
    ...(without('code') ? [`Senza codice: ${without('code')}.`] : []),
    ...(without('comment') ? [`Senza commento: ${without('comment')}.`] : []),
  ];
  const conflicted = exercises.findIndex((e) => states[e.slot]?.conflict);
  const submit = () => {
    setConfirming(false);
    if (conflicted >= 0) { setChoose(true); show(conflicted); return; }
    const pending = pendingChoice(subject, spec.id);
    if (pending) {
      setReread((r) => ({ ...r, [pending]: (r[pending] ?? 0) + 1 }));
      setChoose(true);
      show(exercises.findIndex((e) => e.slot === pending));
      return;
    }
    setChoose(false);
    onSubmit(readWork(subject, exam));
  };

  return (
    <>
      <div class="exam-top">
        <div class="exam-bar">
          <strong>{spec.label}</strong>
          <Clock left={left} />
          <button type="button" class="primary" ref={submitButton} disabled={sending} onClick={() => setConfirming(true)}>{sending ? 'Consegna in corso…' : 'Consegna'}</button>
        </div>
        <div class="tabs exam-tabs" role="tablist" aria-label="Esercizi della prova" onKeyDown={onKey}>
          {exercises.map(({ slot }, i) => {
            const written = states[slot]?.code === true;
            return (
              <button
                key={slot} type="button" role="tab" id={`prova-tab-${slot}`} aria-controls={`prova-${slot}`} aria-selected={i === active} tabIndex={i === active ? 0 : -1}
                aria-label={`${slot}, ${written ? 'codice scritto' : 'senza codice'}`} ref={(el) => { tabs.current[i] = el; }} onClick={() => show(i)}
              >{slot} <small>{written ? 'scritto' : 'vuoto'}</small></button>
            );
          })}
        </div>
        {confirming && <ConfirmSubmit missing={missing} onCancel={() => { setConfirming(false); submitButton.current?.focus(); }} onConfirm={submit} />}
        {choose && conflicted >= 0 && <p class="error" role="alert">Prima di consegnare scegli quale versione tenere in {exercises[conflicted]!.slot}.</p>}
        {error && <p class="error" role="alert">{error}</p>}
        {Object.values(states).some((s) => !s.saved) && (
          <p class="error" role="alert">Il browser non riesce a salvare il lavoro: non chiudere né ricaricare la pagina prima della consegna.</p>
        )}
        {/* Presente da prima, vuota: altrimenti il cambio non viene annunciato. */}
        <p class="hint exam-time" role="status">
          {left <= 0 ? 'Il tempo è finito, ma puoi continuare: il resoconto dirà di quanto sei andato oltre.' : left <= SOON_MIN * 60 && spec.durationMin > SOON_MIN ? `Mancano meno di ${SOON_MIN} minuti.` : ''}
        </p>
      </div>
      {!started && <p class="hint">In questo browser non c’è lavoro salvato per questa prova: si riparte dagli scheletri.</p>}
      {/* Tutti montati: cambiando esercizio ogni editor tiene il proprio cursore e il proprio annulla. */}
      {exercises.map((e, i) => (
        <ExercisePanel
          key={`${e.slot}-${reread[e.slot] ?? 0}`} examId={spec.id} exercise={e} active={i === active} busy={busy} setBusy={setBusy}
          onState={(slot, s) => setStates((all) => ({ ...all, [slot]: s }))}
        />
      ))}
    </>
  );
}
