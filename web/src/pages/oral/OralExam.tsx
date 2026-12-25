/** `<materia>/orale/prova`: un esercizio e tre domande, poi che cosa è mancato. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { oralVerdict, parseStudyRef, type CalcView, type OralExam as Exam, type OralView, type StudyLink } from '@so/shared';
import { removeKey } from '../../storedDraft.ts';
import { subjectKey, useSubject } from '../../subject.ts';
import { calcApi, calcPath, firstResult } from '../calc/client.ts';
import { Work } from '../calc/CalcPage.tsx';
import { clock, EXAM_KEY, examDraftKey, newOralDraft, oralApi, oralIndexPath, oralPath, readJson, useElapsed, useStored, type OralDraft } from './client.ts';
import { Missed, NOT_LISTENING, OralWork, outcomeNote, SectionLinks } from './OralWork.tsx';

export interface ExamState {
  run: string;
  exam: Exam;
  /** A che punto si è: 0 è l'esercizio, se c'è. */
  at: number;
  exerciseMs: number;
  finished: boolean;
}

type Step = { kind: 'esercizio' } | { kind: 'domanda'; view: OralView; n: number };
const ORDINAL = ['prima', 'seconda', 'terza'];
const stepsOf = (exam: Exam): Step[] => [
  ...(exam.exercise ? [{ kind: 'esercizio' as const }] : []),
  ...exam.questions.map((view, n) => ({ kind: 'domanda' as const, view, n })),
];
const nameOf = (s: Step): string => (s.kind === 'esercizio' ? 'esercizio' : `${ORDINAL[s.n] ?? s.n + 1} domanda`);

export function OralExamPage() {
  const { id: subject, prefix } = useSubject();
  const key = subjectKey(subject, EXAM_KEY);
  const [started, setStarted] = useState(() => readJson<ExamState>(key) !== null);
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true); setError(null);
    try {
      const exam = await oralApi.exam(prefix);
      const old = readJson<ExamState>(key);
      for (const q of old?.exam.questions ?? []) removeKey(subjectKey(subject, examDraftKey(old!.run, q.id)));
      removeKey(key);
      initial.current = { run: newOralDraft().run, exam, at: 0, exerciseMs: 0, finished: false };
      setRound(round + 1);
      setStarted(true);
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  };
  const initial = useRef<ExamState | null>(null);
  const failure = error && <p class="error" role="alert">Prova non preparata: {error}</p>;
  if (started) return <article class="oral"><Running key={round} started={round > 0} storageKey={key} initial={() => initial.current!} onNew={() => void start()} busy={busy} />{failure}</article>;
  return (
    <article class="oral">
      <p class="progress"><a href={oralIndexPath(prefix)}>Orale</a></p>
      <h1>Prova d’orale</h1>
      <p>Un esercizio di calcolo, poi tre domande di capitoli diversi. Tieni carta e penna: all’orale si scrive mentre si spiega.</p>
      <p>{NOT_LISTENING} Il cronometro informa e non interrompe. Se chiudi la pagina, la prova resta dov’è.</p>
      {failure}
      <p><button type="button" class="primary" disabled={busy} onClick={() => void start()}>{busy ? 'Preparo…' : 'Comincia la prova'}</button></p>
    </article>
  );
}

function Running({ started, storageKey, initial, onNew, busy }: { started: boolean; storageKey: string; initial(): ExamState; onNew(): void; busy: boolean }) {
  const { value: state, update, replace } = useStored<ExamState>(storageKey, initial);
  // Si salva subito: una ricarica non deve cambiare esercizio e domande.
  useEffect(() => { replace(state); }, []);
  // Un'altra scheda può averne cominciata un'altra: esercizio, domande e ciò che è fatto ripartono con quella.
  const { run } = state;
  return <Steps key={run} fresh={started && initial().run === run} state={state} update={(change) => update((now) => (now.run === run ? change : {}))} onNew={onNew} busy={busy} />;
}

function Steps({ fresh, state, update, onNew, busy }: { fresh: boolean; state: ExamState; update(change: Partial<ExamState>): void; onNew(): void; busy: boolean }) {
  const { id: subject, prefix } = useSubject();
  const { exam, at, run, finished } = state;
  const [asking, setAsking] = useState(false);
  const steps = stepsOf(exam);
  const step = steps[Math.min(at, steps.length - 1)];
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const markDone = (i: number, yes = true) => setDone((d) => new Set(yes ? [...d, i] : [...d].filter((x) => x !== i)));
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(fresh); // cominciata adesso: il pulsante premuto non c'è più
  useEffect(() => {
    if (!moved.current) return;
    document.documentElement.scrollIntoView?.();
    root.current?.querySelector<HTMLElement>('[data-inizio], .oral-question')?.focus({ preventScroll: true });
  }, [at, finished]);

  const go = (change: Partial<ExamState>) => { moved.current = true; update(change); };
  const draftOf = (q: OralView) => readJson<OralDraft>(subjectKey(subject, examDraftKey(run, q.id)));
  if (finished || !step) return <div ref={root}><Report state={state} draftOf={draftOf} onResume={(i) => go({ at: i, finished: false })} onNew={onNew} busy={busy} /></div>;

  const next = steps[at + 1];
  return (
    <div ref={root}>
      <p class="progress"><a href={oralIndexPath(prefix)}>Orale</a></p>
      <h1>Prova d’orale</h1>
      <ol class="phases">
        {steps.map((s, i) => <li key={i} aria-current={i === at ? 'step' : undefined}>{nameOf(s).replace(/^./, (c) => c.toUpperCase())}</li>)}
      </ol>
      {step.kind === 'esercizio'
        ? <Exercise key="esercizio" exercise={exam.exercise!} elapsedMs={state.exerciseMs} save={(exerciseMs) => update({ exerciseMs })} onDone={() => markDone(at)} />
        : <OralWork key={step.view.id} view={step.view} storageKey={examDraftKey(run, step.view.id)} exam={run} level={2} keepOutcome onDone={(yes) => markDone(at, yes)} />}
      <div class="actions oral-next">
        <button type="button" class={done.has(at) ? 'primary' : undefined} onClick={() => go(next ? { at: at + 1 } : { finished: true })}>
          {done.has(at) ? (next ? `Avanti: ${nameOf(next)}` : 'Concludi la prova') : (next ? `Salta: ${nameOf(next)}` : 'Salta e concludi')}
        </button>
        {at > 0 && <button type="button" onClick={() => go({ at: at - 1 })}>Torna indietro</button>}
      </div>
      {!asking && <p><button type="button" onClick={() => setAsking(true)}>Abbandona e comincia una nuova prova</button></p>}
      {asking && <ConfirmRestart busy={busy} onCancel={() => setAsking(false)} onConfirm={onNew} />}
    </div>
  );
}

function ConfirmRestart({ busy, onCancel, onConfirm }: { busy: boolean; onCancel(): void; onConfirm(): void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancel.current?.focus(); }, []);
  return (
    <div class="confirm" role="alertdialog" aria-label="Abbandonare la prova?">
      <p>Le risposte non ancora registrate si perdono; gli esiti già registrati restano.</p>
      <div class="actions">
        <button type="button" ref={cancel} onClick={onCancel}>Continua questa prova</button>
        <button type="button" disabled={busy} onClick={onConfirm}>{busy ? 'Preparo…' : 'Sì, comincia una nuova prova'}</button>
      </div>
    </div>
  );
}

function Exercise({ exercise: { id, seed }, elapsedMs, save, onDone }: { exercise: NonNullable<Exam['exercise']>; elapsedMs: number; save(ms: number): void; onDone(): void }) {
  const { prefix } = useSubject();
  const [view, setView] = useState<CalcView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [corrected, setCorrected] = useState(() => firstResult(prefix, id, seed) !== null);
  const time = useElapsed(elapsedMs, view !== null && !corrected, save);
  useEffect(() => {
    let alive = true;
    setError(null);
    calcApi.view(prefix, id, seed).then((v) => { if (alive) setView(v); }, (e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [retry]);
  useEffect(() => { if (corrected) onDone(); }, [corrected]);
  return (
    <div class="numeric calc">
      <h2 data-inizio tabIndex={-1}>Esercizio{view && `: ${view.title}`}</h2>
      <p class="oral-time"><span class="timer" role="timer" aria-label="Tempo sull’esercizio">{clock(time.ms)}</span></p>
      <p class="hint">Mentre lo svolgi, spiega ad alta voce che cosa fai e perché.</p>
      {error && <p class="error" role="alert">Esercizio non caricato: {error} <button type="button" onClick={() => setRetry(retry + 1)}>Riprova</button></p>}
      {!view && !error && <p>Caricamento…</p>}
      {view && <Work prefix={prefix} view={view} onCorrected={() => setCorrected(true)} />}
    </div>
  );
}

function Report({ state, draftOf, onResume, onNew, busy }: { state: ExamState; draftOf(q: OralView): OralDraft | null; onResume(at: number): void; onNew(): void; busy: boolean }) {
  const { prefix } = useSubject();
  const { exam: { exercise, questions }, exerciseMs } = state;
  const first = exercise ? 1 : 0;
  const result = exercise && firstResult(prefix, exercise.id, exercise.seed);
  const answers = questions.map((view, i) => {
    const draft = draftOf(view);
    const { card, outcome } = draft ?? {};
    return { view, at: first + i, draft, card, outcome, missed: card && outcome ? oralVerdict(card.points, draft!.said).missed : [] };
  });
  // Ogni sezione una volta sola, nell'ordine della prova.
  const review = new Map<string, StudyLink>();
  const add = (l: StudyLink) => { const k = `${l.chapter}/${l.sezione}`; if (!review.has(k)) review.set(k, l); };
  if (exercise && result !== 'superato') exercise.study.flatMap((ref) => parseStudyRef(ref) ?? []).forEach((r) => add({ ...r, title: null }));
  for (const a of answers) if (a.missed.length > 0) a.card!.links.forEach(add);
  const ok = answers.filter((a) => a.outcome?.passed).length;
  const total = exerciseMs + answers.reduce((ms, a) => ms + (a.draft?.elapsedMs ?? 0), 0);
  return (
    <>
      <p class="progress"><a href={oralIndexPath(prefix)}>Orale</a></p>
      <h1 data-inizio tabIndex={-1}>Com’è andata la prova</h1>
      <p>Domande andate bene: {ok} su {questions.length}. Tempo in tutto: {clock(total)}.</p>
      {exercise && (
        <section>
          <h2>Esercizio: {exercise.title}</h2>
          <p>{result === 'superato' ? '✓ Superato.' : result === null ? 'Non lo hai corretto.' : '✗ Conta come non superato.'}{' '}
            {result === null
              ? <button type="button" onClick={() => onResume(0)}>Riprendi l’esercizio</button>
              : <a href={calcPath(prefix, exercise.id, exercise.seed)}>Riguarda l’esercizio e i passaggi</a>}
          </p>
        </section>
      )}
      {answers.map(({ view, at, outcome, missed, draft }) => (
        <section key={view.id}>
          <h2>{view.question}</h2>
          {!outcome && (
            <p>{draft?.card ? 'Non hai registrato l’esito.' : 'Qui non hai risposto.'} <button type="button" aria-label={`Riprendi: ${view.question}`} onClick={() => onResume(at)}>Riprendi</button></p>
          )}
          {outcome && (
            <>
              <p>{outcome.passed ? '✓ Va bene.' : '✗ Da ripetere.'} {outcomeNote(draft!)} {clock(draft!.elapsedMs)} su {view.minutes} min indicativi.</p>
              {missed.length > 0 ? <><p>Che cosa è mancato:</p><Missed points={missed} /></> : <p>Hai detto tutti i punti.</p>}
              <p><a href={oralPath(prefix, view.id)}>Rispondi di nuovo in allenamento</a></p>
            </>
          )}
        </section>
      ))}
      {review.size > 0 && (
        <section aria-label="Da rivedere"><h2>Da rivedere</h2><SectionLinks links={[...review.values()]} /></section>
      )}
      <p><button type="button" class="primary" disabled={busy} onClick={onNew}>Nuova prova</button></p>
    </>
  );
}
