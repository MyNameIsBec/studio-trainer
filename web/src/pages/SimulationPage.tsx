import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import {
  EXAM_MODES, MAX_DURATION_MIN, MIN_DURATION_MIN, THEORY_BLOCK_SIZE,
  type CodeExerciseView, type ExamMode, type ExamModeSpec, type ExerciseKind, type GradeReport, type ProgramSlot, type SimulationOverview,
  type SimulationSubmission, type SimulationView, type SubmittedSimulation, type TheoryQuestionView,
} from '@so/shared';
import { ApiError, api } from '../api.ts';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { GradeReportView } from '../components/GradeReportView.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { QuestionCard } from '../components/QuestionCard.tsx';
import { KIND_PATH } from './ExerciseList.tsx';

const FOLLOW_UP_TITLE = 'Deadlock e posticipazione indefinita';
const EMPTY: SimulationSubmission = { code: { programs: {} }, theory: {} };

/** `/simulazione` (avvio) e `/simulazione/:id` (prova in corso o report). */
export function SimulationPage({ id }: { id?: string }) {
  return id === undefined ? <StartPage /> : <Simulation key={id} id={id} />;
}

/** Messaggio per lo studente: quello del server, o che il server non risponde. */
const reason = (e: unknown): string => (e instanceof ApiError ? e.detail ?? e.message : 'il server non risponde');

const dateTime = (iso: string): string => new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });

// --- Lavoro salvato nel browser -------------------------------------------------------------------
// localStorage e non sessionStorage: deve sopravvivere anche alla chiusura della scheda.

const draftKey = (id: string): string => `sim:${id}`;

function parseDraft(json: string | null): SimulationSubmission | null {
  try {
    const d = JSON.parse(json ?? 'null') as SimulationSubmission | null;
    return d?.code?.programs && d.theory ? d : null;
  } catch {
    return null;
  }
}
const readDraft = (id: string): SimulationSubmission | null => parseDraft(localStorage.getItem(draftKey(id)));

/** `false` se il browser non può salvare (spazio esaurito). */
function writeDraft(id: string, d: SimulationSubmission): boolean {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

/** La consegna è fallita e non si sa se il server l'abbia ricevuta. */
class UnknownOutcome extends Error {}

/**
 * Consegna e restituisce il report salvato. Se la risposta si perde chiede al server com'è andata: riaprire una prova
 * già consegnata farebbe lavorare lo studente su qualcosa che non verrebbe mai corretto.
 */
async function handIn(id: string, work: SimulationSubmission, retry = true): Promise<SubmittedSimulation> {
  let failure: unknown = new Error('report assente');
  try {
    await api.submitSimulation(id, work);
  } catch (e) {
    failure = e; // anche 409: già consegnata, il report è sul server
  }
  const now = await api.getSimulation(id).catch(() => { throw new UnknownOutcome(); });
  if ('report' in now) return now;
  if (now.grading && retry) return handIn(id, work, false); // il server attende la correzione in corso, senza rifarla
  throw failure;
}

// --- Avvio ------------------------------------------------------------------------------------------

const PROGRAM_TEXT: Record<ProgramSlot, string> = {
  'fork-pipe': '1 esercizio C con processi (fork e pipe)',
  'pthread-tf': '1 thread function in C (pthread)',
  'c-any': '1 esercizio C (fork/pipe o pthread)',
};

const composition = (m: ExamModeSpec): string[] => [
  ...(m.script ? ['1 script bash'] : []),
  ...m.programs.map((p) => PROGRAM_TEXT[p]),
  ...(m.monitor ? ['1 monitor Java, con domande su deadlock e posticipazione indefinita'] : []),
  `${m.theoryBlocks} ${m.theoryBlocks === 1 ? 'domanda' : 'domande'} di teoria, ${m.theoryBlocks === 1 ? 'da' : 'ognuna da'} ${THEORY_BLOCK_SIZE} quesiti a scelta multipla`
    + (m.maxTopicChapter < 13 ? ` (capitoli 1–${m.maxTopicChapter})` : ''),
];

function StartPage() {
  const { route } = useLocation();
  const [data, setData] = useState<SimulationOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const starting = useRef(false);

  const load = () => {
    setError(null);
    api.simulations().then(setData, (e) => setError(`Simulazioni non disponibili: ${reason(e)}`));
  };
  useEffect(load, []);

  const start = async (body: { mode: ExamMode; durationMin: number; withC?: boolean }) => {
    if (starting.current) return;
    starting.current = true;
    setBusy(true); setError(null);
    try {
      const { spec } = await api.startSimulation(body);
      writeDraft(spec.id, EMPTY); // segna che la prova si svolge in questo browser
      route(`/simulazione/${spec.id}`);
    } catch (e) {
      setError(`Prova non avviata: ${reason(e)}`);
      starting.current = false;
      setBusy(false);
    }
  };

  return (
    <div class="simulation-start">
      <h1>Simulazione d’esame</h1>
      <p>Come all’esame: tempo limitato e nessun esito fino alla consegna. Allo scadere la prova si consegna da sola.</p>
      {error && <p class="error" role="alert">{error} {!data && <button type="button" onClick={load}>Riprova</button>}</p>}
      {!data && !error && <p>Caricamento…</p>}
      {data?.open.map((s) => <OpenSimulation key={s.id} sim={s} onGone={load} />)}
      {data?.last && (
        <p><a href={`/simulazione/${data.last.id}`}>Report dell’ultima prova: {EXAM_MODES[data.last.mode].label}, {dateTime(data.last.submittedAt)}</a></p>
      )}
      {data && (data.open.length > 0
        ? <p class="hint">Per iniziare un’altra prova, consegna o abbandona quella in corso.</p>
        : (
          <div class="mode-cards">
            {Object.values(EXAM_MODES).map((m) => (
              <ModeCard key={m.mode} spec={m} missing={data.modes.find((x) => x.mode === m.mode)?.missing ?? []} busy={busy} onStart={start} />
            ))}
          </div>
        ))}
    </div>
  );
}

function ModeCard({ spec, missing, busy, onStart }: {
  spec: ExamModeSpec; missing: string[]; busy: boolean; onStart(b: { mode: ExamMode; durationMin: number; withC?: boolean }): void;
}) {
  const [duration, setDuration] = useState(String(spec.durationMin));
  const [withC, setWithC] = useState(false);
  const minutes = Number(duration);
  const valid = Number.isInteger(minutes) && minutes >= MIN_DURATION_MIN && minutes <= MAX_DURATION_MIN;
  return (
    <section class="mode-card">
      <h2>{spec.label}</h2>
      <p class="hint">{spec.durationMin} minuti</p>
      <ul>{composition(spec).map((c) => <li key={c}>{c}</li>)}</ul>
      {spec.mode === 'finale' && (
        <label class="check-line">
          <input type="checkbox" checked={withC} onChange={(e) => setWithC((e.target as HTMLInputElement).checked)} />
          <span>Includi un esercizio C fork/pipe (come al terzo appello 2026)</span>
        </label>
      )}
      <label>Durata (minuti) <input
        type="number" min={MIN_DURATION_MIN} max={MAX_DURATION_MIN} value={duration} onInput={(e) => setDuration((e.target as HTMLInputElement).value)}
      /></label>
      {!valid && <p class="error">La durata va da {MIN_DURATION_MIN} a {MAX_DURATION_MIN} minuti.</p>}
      {missing.length > 0 && <p class="error">Non ancora disponibile, mancano dei contenuti: {missing.join('; ')}.</p>}
      <button
        type="button" class="primary" aria-label={`Inizia: ${spec.label}`} disabled={busy || !valid || missing.length > 0}
        onClick={() => onStart({ mode: spec.mode, durationMin: minutes, ...(withC && { withC }) })}
      >{busy ? 'Avvio…' : 'Inizia'}</button>
    </section>
  );
}

function OpenSimulation({ sim, onGone }: { sim: SimulationOverview['open'][number]; onGone(): void }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = Date.parse(sim.deadline) <= Date.now();
  const abandon = async () => {
    try {
      await api.abandonSimulation(sim.id);
      localStorage.removeItem(draftKey(sim.id));
      onGone();
    } catch (e) {
      setError(`Prova non abbandonata: ${reason(e)}`);
    }
  };
  return (
    <section class="open-simulation">
      <h2>{EXAM_MODES[sim.mode].label} in corso</h2>
      <p>Iniziata il {dateTime(sim.startedAt)}. {expired ? 'Il tempo è scaduto: riaprendola viene consegnata con il lavoro salvato.' : `Scade il ${dateTime(sim.deadline)}: il tempo continua a scorrere.`}</p>
      <div class="actions">
        <a class="button primary" href={`/simulazione/${sim.id}`}>Riprendi la prova in corso</a>
        {!asking && <button type="button" onClick={() => setAsking(true)}>Abbandona</button>}
      </div>
      {asking && (
        <div class="confirm" role="alertdialog" aria-label="Abbandonare la prova?">
          <p>La prova e il lavoro svolto vengono cancellati, senza correzione.</p>
          <div class="actions">
            <button type="button" onClick={() => setAsking(false)}>Annulla</button>
            <button type="button" onClick={abandon}>Sì, abbandona</button>
          </div>
        </div>
      )}
      {error && <p class="error" role="alert">{error}</p>}
    </section>
  );
}

// --- Prova ------------------------------------------------------------------------------------------

function Simulation({ id }: { id: string }) {
  const [view, setView] = useState<SimulationView | null>(null);
  const [done, setDone] = useState<SubmittedSimulation | null>(null);
  const [draft, setDraft] = useState<SimulationSubmission>(EMPTY);
  const [hasWork, setHasWork] = useState(true);
  const [saved, setSaved] = useState(true);
  const [expired, setExpired] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Letti da timer ed eventi, che non aspettano il render.
  const current = useRef(draft);
  const savedNow = useRef(true);
  const sendingNow = useRef(false);
  const alive = useRef(true);

  const apply = (d: SimulationSubmission) => { current.current = d; setDraft(d); };
  const edit = (d: SimulationSubmission) => {
    apply(d);
    setHasWork(true);
    savedNow.current = writeDraft(id, d);
    setSaved(savedNow.current);
  };

  const showReport = (r: SubmittedSimulation) => {
    localStorage.removeItem(draftKey(id)); // ora il lavoro consegnato è sul server
    setDone(r);
  };

  const submit = async (v: SimulationView) => {
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true); setSubmitError(null); setConfirming(false);
    try {
      // La copia salvata comprende le modifiche di un'altra scheda; se il salvataggio non va, vale quella a schermo.
      const work = (savedNow.current && readDraft(id)) || current.current;
      const r = await handIn(id, withStarters(v, work));
      if (alive.current) showReport(r);
    } catch (e) {
      if (alive.current) setSubmitError(e instanceof UnknownOutcome
        ? 'Il server non risponde: la consegna potrebbe essere già arrivata. Il tuo lavoro è conservato: riprova la consegna prima di continuare.'
        : `Consegna non riuscita: ${reason(e)}. Il tuo lavoro è conservato.`);
    } finally {
      sendingNow.current = false;
      if (alive.current) setSending(false);
    }
  };

  const load = async () => {
    setLoadError(null);
    try {
      const r = await api.getSimulation(id);
      if (!alive.current) return;
      if ('report' in r) return showReport(r);
      const work = readDraft(id);
      if (work) apply(work);
      setHasWork(work !== null);
      const over = Date.parse(r.spec.deadline) <= Date.now();
      setExpired(over);
      if (r.grading && !work) return setLoadError('La prova è in correzione da un’altra finestra: riprova tra un minuto.');
      setView(r);
      if (work && (over || r.grading)) void submit(r);
    } catch (e) {
      if (alive.current) setLoadError(`Prova non caricata: ${reason(e)}.`);
    }
  };

  useEffect(() => {
    alive.current = true;
    void load();
    const onStorage = (e: StorageEvent) => {
      if (e.key !== draftKey(id)) return;
      const other = parseDraft(e.newValue);
      if (other) { apply(other); setHasWork(true); }
      else if (!sendingNow.current) void load(); // consegnata o abbandonata dall'altra scheda
    };
    window.addEventListener('storage', onStorage);
    return () => { alive.current = false; window.removeEventListener('storage', onStorage); };
  }, []);

  if (done) return <ReportPage data={done} />;
  if (loadError) {
    return (
      <div>
        <p class="error" role="alert">{loadError}</p>
        <div class="actions"><button type="button" onClick={load}>Riprova</button> <a href="/simulazione">Torna alle simulazioni</a></div>
      </div>
    );
  }
  if (!view) return <p>Caricamento…</p>;

  return (
    <article class="simulation">
      {sending && (
        <div class="panel" role="status">
          <h1>{EXAM_MODES[view.spec.mode].label} consegnata</h1>
          <p>Correzione in corso (fino a ~1 minuto)…</p>
          <p class="hint">Se chiudi la pagina il report si ritrova comunque in «Simulazione».</p>
        </div>
      )}
      {!sending && expired && (
        <div class="panel">
          <h1>Tempo scaduto</h1>
          {submitError && <p class="error" role="alert">{submitError}</p>}
          {!hasWork && !submitError && (
            <p>In questo browser non c’è lavoro salvato per la prova: se l’hai svolta in un altro browser, aprila da lì per consegnarla.</p>
          )}
          <button type="button" class="primary" onClick={() => submit(view)}>{hasWork ? 'Riprova la consegna' : 'Consegna comunque'}</button>
        </div>
      )}
      {/* Nascosta, non smontata: se la consegna fallisce si riprende con cursore e annulla/ripeti intatti. */}
      <div hidden={sending || expired}>
        {/* La conferma sta nella barra fissa: si vede anche se la pagina è scorsa. */}
        <div class="exam-top">
          <div class="exam-bar">
            <strong>{EXAM_MODES[view.spec.mode].label}</strong>
            {!expired && <Timer deadline={view.spec.deadline} onExpire={() => { setExpired(true); if (hasWork) void submit(view); }} />}
            <button type="button" class="primary" onClick={() => setConfirming(true)}>Consegna</button>
          </div>
          {confirming && <ConfirmSubmit pending={pendingParts(view, draft)} onCancel={() => setConfirming(false)} onConfirm={() => submit(view)} />}
        </div>
        {submitError && !expired && <p class="error" role="alert">{submitError}</p>}
        {!saved && <p class="error" role="alert">Il browser non riesce a salvare il lavoro: non chiudere né ricaricare questa pagina prima della consegna.</p>}
        {!hasWork && !expired && <p class="hint">In questo browser non c’è lavoro salvato per questa prova: si riparte dagli scheletri.</p>}
        <Exam view={view} draft={draft} current={() => current.current} onEdit={edit} />
      </div>
    </article>
  );
}

/** Il tempo residuo si ricalcola sempre dalla scadenza: ricaricamenti, sospensioni e schede in secondo piano non lo spostano. */
function Timer({ deadline, onExpire }: { deadline: string; onExpire(): void }) {
  const remaining = () => Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / 1000));
  const [left, setLeft] = useState(remaining);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    let fired = false;
    const tick = () => {
      const s = remaining();
      setLeft(s);
      if (s === 0 && !fired) { fired = true; expire.current(); }
    };
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); };
  }, [deadline]);
  const two = (n: number) => String(n).padStart(2, '0');
  return <span class={`timer ${left <= 300 ? 'urgent' : ''}`} role="timer" aria-label="Tempo rimanente">{two(Math.floor(left / 60))}:{two(left % 60)}</span>;
}

/** Nella pagina e non con `confirm()`, che fermerebbe il timer. */
function ConfirmSubmit({ pending, onCancel, onConfirm }: { pending: string[]; onCancel(): void; onConfirm(): void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancel.current?.focus(); }, []);
  return (
    <div class="confirm" role="alertdialog" aria-label="Consegnare la prova?">
      <p><strong>Consegnare la prova?</strong> Dopo la consegna non si può più modificare.</p>
      {pending.length > 0 && <ul>{pending.map((p) => <li key={p}>{p}</li>)}</ul>}
      <div class="actions">
        <button type="button" ref={cancel} onClick={onCancel}>Continua la prova</button>
        <button type="button" class="primary" onClick={onConfirm}>Consegna definitivamente</button>
      </div>
    </div>
  );
}

interface CodePart {
  label: string;
  exercise: CodeExerciseView;
  code(d: SimulationSubmission): string | undefined;
  withCode(d: SimulationSubmission, code: string): SimulationSubmission;
}

function programLabel(mode: ExamMode, p: CodeExerciseView): string {
  if (EXAM_MODES[mode].programs.includes('c-any')) return 'C';
  return p.variant === 'thread-function' ? 'C — thread function' : 'C — processi';
}

/** Parti di codice presenti nella prova, nell'ordine delle schede. */
function codeParts(v: SimulationView): CodePart[] {
  const single = (key: 'script' | 'monitor', label: string): CodePart[] => {
    const exercise = v[key];
    return exercise ? [{ label, exercise, code: (d) => d.code[key], withCode: (d, code) => ({ ...d, code: { ...d.code, [key]: code } }) }] : [];
  };
  return [
    ...single('script', 'Script'),
    ...v.programs.map((exercise): CodePart => ({
      label: programLabel(v.spec.mode, exercise), exercise,
      code: (d) => d.code.programs[exercise.id],
      withCode: (d, code) => ({ ...d, code: { ...d.code, programs: { ...d.code.programs, [exercise.id]: code } } }),
    })),
    ...single('monitor', 'Monitor'),
  ];
}

const allQuestions = (v: SimulationView): TheoryQuestionView[] => [...v.theory.flatMap((b) => b.questions), ...v.monitorFollowUp];

/** Si consegna ciò che si vede negli editor: dove non si è scritto nulla, lo scheletro. */
const withStarters = (v: SimulationView, d: SimulationSubmission): SimulationSubmission =>
  codeParts(v).reduce((acc, p) => (p.code(acc) === undefined ? p.withCode(acc, p.exercise.starter) : acc), d);

function pendingParts(v: SimulationView, d: SimulationSubmission): string[] {
  const blank = allQuestions(v).filter((q) => !d.theory[q.id]?.length).length;
  return [
    ...codeParts(v).filter((p) => (p.code(d) ?? p.exercise.starter) === p.exercise.starter).map((p) => `${p.label}: codice non modificato`),
    ...(blank > 0 ? [`${blank} ${blank === 1 ? 'domanda' : 'domande'} senza risposta`] : []),
  ];
}

function Exam({ view, draft, current, onEdit }: {
  view: SimulationView; draft: SimulationSubmission; current(): SimulationSubmission; onEdit(d: SimulationSubmission): void;
}) {
  const [active, setActive] = useState(0);
  const card = (q: TheoryQuestionView) => (
    <QuestionCard
      key={q.id} question={q} mode="exam" selected={draft.theory[q.id] ?? []}
      onChange={(s) => onEdit({ ...current(), theory: { ...current().theory, [q.id]: s } })}
    />
  );
  const parts: { label: string; body: ComponentChildren }[] = codeParts(view).map((p) => ({
    label: p.label,
    body: (
      <>
        <Markdown text={p.exercise.trace} />
        <p class="hint">{p.exercise.fileName}</p>
        <CodeEditor
          value={p.code(draft) ?? p.exercise.starter} language={p.exercise.language}
          // Un testo arrivato da un'altra scheda non va riscritto: sovrascriverebbe quello che lì si sta digitando.
          onChange={(code) => { if (code !== p.code(current())) onEdit(p.withCode(current(), code)); }}
        />
        {p.exercise.kind === 'monitor' && view.monitorFollowUp.length > 0 && (
          <section class="follow-up"><h2>{FOLLOW_UP_TITLE}</h2>{view.monitorFollowUp.map(card)}</section>
        )}
      </>
    ),
  }));
  if (view.theory.length > 0) {
    parts.push({
      label: 'Teoria',
      body: view.theory.map((b, i) => (
        <section key={b.topic} class="theory-block"><h2>Domanda {i + 1} — {b.label}</h2>{b.questions.map(card)}</section>
      )),
    });
  }
  return (
    <>
      <div class="tabs" role="tablist" aria-label="Parti della prova">
        {parts.map((p, i) => (
          <button
            key={p.label} type="button" role="tab" id={`tab-${i}`} aria-selected={i === active} aria-controls={`panel-${i}`}
            onClick={() => setActive(i)}
          >{p.label}</button>
        ))}
      </div>
      {/* Tutte montate: cambiando scheda ogni editor tiene il proprio cursore e il proprio annulla. */}
      {parts.map((p, i) => (
        <div key={p.label} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={i !== active}>{p.body}</div>
      ))}
    </>
  );
}

// --- Report -----------------------------------------------------------------------------------------

const KIND_LABEL: Record<ExerciseKind, string> = { script: 'Script', program: 'C', monitor: 'Monitor', theory: 'Teoria', numeric: 'Numerici' };

function ScoreTable({ caption, rows }: { caption: string; rows: { label: string; passed: number; total: number }[] }) {
  return (
    <table class="scores">
      <caption>{caption}</caption>
      <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.passed} / {r.total}</td></tr>)}</tbody>
    </table>
  );
}

function ReportPage({ data: { report, view, submission } }: { data: SubmittedSimulation }) {
  const work = submission ?? EMPTY;
  const results = new Map(report.theory.map((t) => [t.questionId, t]));
  const graded = [report.code.script, ...report.code.programs, report.code.monitor].filter((r) => r !== null);
  const card = (q: TheoryQuestionView) => {
    const result = results.get(q.id);
    return result && <QuestionCard key={q.id} question={q} mode="practice" selected={work.theory[q.id] ?? []} result={result} />;
  };
  return (
    <article class="simulation-report">
      <h1>{EXAM_MODES[report.mode].label}: report</h1>
      <p class="hint">Iniziata il {dateTime(view.spec.startedAt)}, durata {view.spec.durationMin} minuti.</p>
      {report.late && <p>La consegna è arrivata al server dopo la scadenza.</p>}
      <div class="score-tables">
        <ScoreTable caption="Per tipo" rows={report.byKind.map((k) => ({ ...k, label: KIND_LABEL[k.kind] }))} />
        <ScoreTable caption="Per capitolo" rows={report.byChapter.map((c) => ({ ...c, label: `${c.chapter}. ${c.title}` }))} />
      </div>
      <section>
        <h2>Da ripassare</h2>
        {report.weak.length === 0
          ? <p>Nessun capitolo sotto il 60%.</p>
          : <ul>{report.weak.map((w) => <li key={w.chapter}><a href={w.link}>{w.chapter}. {w.title}</a> <span class="stats">{Math.round(w.ratio * 100)}% corretto</span></li>)}</ul>}
      </section>
      {codeParts(view).map((p) => {
        const r = graded.find((g) => g.kind === p.exercise.kind && g.exerciseId === p.exercise.id);
        return r && <GradedCode key={p.exercise.id} part={p} report={r} code={p.code(work) ?? ''} />;
      })}
      {view.monitorFollowUp.length > 0 && <section><h2>{FOLLOW_UP_TITLE}</h2>{view.monitorFollowUp.map(card)}</section>}
      {view.theory.map((b, i) => <section key={b.topic}><h2>Domanda {i + 1} — {b.label}</h2>{b.questions.map(card)}</section>)}
      <p><a href="/simulazione">Torna alle simulazioni</a></p>
    </article>
  );
}

function GradedCode({ part, report, code }: { part: CodePart; report: GradeReport; code: string }) {
  const { exercise } = part;
  const [solution, setSolution] = useState<{ code: string; notes: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const show = () => {
    setError(null);
    api.solution(exercise.kind, exercise.id).then(setSolution, (e) => setError(`Soluzione non disponibile: ${reason(e)}`));
  };
  return (
    <section class="graded-code">
      <h2>{part.label}: {exercise.title}</h2>
      <GradeReportView report={report} />
      <details><summary>Traccia</summary><Markdown text={exercise.trace} /></details>
      <details><summary>Codice consegnato</summary><pre>{code || '(vuoto)'}</pre></details>
      {solution && (
        <div class="solution">
          <h3>Soluzione modello</h3>
          <pre>{solution.code}</pre>
          {solution.notes.length > 0 && <ul>{solution.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </div>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      <div class="actions">
        {!solution && <button type="button" onClick={show}>Mostra soluzione modello</button>}
        <a href={`${KIND_PATH[exercise.kind]}/${encodeURIComponent(exercise.id)}`}>Rifai l’esercizio</a>
        {exercise.source.link && <a href={exercise.source.link}>Ripassa la nota: {exercise.source.note} §{exercise.source.section}</a>}
      </div>
    </section>
  );
}
