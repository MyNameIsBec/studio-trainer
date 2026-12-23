import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { examScheduling, examTitle, scheduling, type SchedAlgo, type SimulationSubmission, type SimulationView, type SubmittedSimulation, type TheoryQuestionView } from '@so/shared';
import { api } from '../../api.ts';
import { CodeEditor } from '../../components/CodeEditor.tsx';
import { Markdown } from '../../components/Markdown.tsx';
import { QuestionCard } from '../../components/QuestionCard.tsx';
import { ExerciseContext, toFill, type Values } from '../numeric/fields.tsx';
import { SchedulingForm, schedulingAnswer, schedulingBlanks, schedulingTask } from '../numeric/SchedulingForm.tsx';
import { FOLLOW_UP_TITLE, allQuestions, codeParts, presentationOf, reason } from './common.ts';
import { EMPTY, canStore, draftKey, hasUnsaved, parseDraft, readDraft, removeDraft, writeDraft, type Draft } from './draft.ts';
import { ReportPage } from './ReportPage.tsx';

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

/** Prova in corso; dopo la consegna, il suo report. */
export function ExamPage({ id }: { id: string }) {
  const [view, setView] = useState<SimulationView | null>(null);
  const [done, setDone] = useState<SubmittedSimulation | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [hasWork, setHasWork] = useState(true);
  const [saved, setSaved] = useState(true);
  const [expired, setExpired] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Letti da timer ed eventi, che non aspettano il render.
  const current = useRef(draft);
  const sendingNow = useRef(false);
  const alive = useRef(true);

  const apply = (d: Draft) => { current.current = d; setDraft(d); };
  const edit = (d: Draft) => {
    apply(d);
    setHasWork(true);
    setSaved(writeDraft(id, d));
  };

  const showReport = (r: SubmittedSimulation) => {
    removeDraft(id); // ora il lavoro consegnato è sul server
    setDone(r);
  };

  const submit = async (v: SimulationView) => {
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true); setSubmitError(null); setConfirming(false);
    try {
      // La copia salvata comprende le modifiche di un'altra scheda.
      const work = readDraft(id) ?? current.current;
      const r = await handIn(id, toSubmission(v, work));
      removeDraft(id); // anche se nel frattempo la pagina è cambiata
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
      setSaved(work ? writeDraft(id, work) : canStore('sim:prova-di-salvataggio', 'x'));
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
      if (hasUnsaved(id)) return; // qui c'è lavoro non salvato: non va sostituito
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
          <h1>{examTitle(view.spec)}: prova consegnata</h1>
          <p>Correzione in corso. Può durare un paio di minuti…</p>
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
        <Exam
          view={view} draft={draft} current={() => current.current} onEdit={edit}
          bar={(
            <div class="exam-bar">
              <strong>{examTitle(view.spec)}</strong>
              {!expired && <Timer deadline={view.spec.deadline} onExpire={() => { setExpired(true); if (hasWork) void submit(view); }} />}
              <button type="button" class="primary" onClick={() => setConfirming(true)}>Consegna</button>
            </div>
          )}
          notices={(
            <>
              {confirming && <ConfirmSubmit pending={pendingParts(view, draft)} onCancel={() => setConfirming(false)} onConfirm={() => submit(view)} />}
              {submitError && !expired && <p class="error" role="alert">{submitError}</p>}
              {!saved && <p class="error" role="alert">Il browser non riesce a salvare il lavoro: non chiudere né ricaricare la pagina prima della consegna.</p>}
            </>
          )}
        >
          {!hasWork && !expired && <p class="hint">In questo browser non c’è lavoro salvato per questa prova: si riparte dagli scheletri.</p>}
        </Exam>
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

/** Si consegna ciò che si vede: negli editor dove non si è scritto nulla, lo scheletro. */
function toSubmission(v: SimulationView, d: Draft): SimulationSubmission {
  const { schedulingFields, ...work } = codeParts(v).reduce((acc, p) => (p.code(acc) === undefined ? p.withCode(acc, p.exercise.starter) : acc), d);
  const exam = v.spec.scheduling;
  return exam ? { ...work, scheduling: schedulingAnswer(examScheduling(exam), schedulingFields ?? {}) } : work;
}

function pendingParts(v: SimulationView, d: Draft): string[] {
  const blank = allQuestions(v).filter((q) => !d.theory[q.id]?.length).length;
  const fields = v.spec.scheduling ? schedulingBlanks(examScheduling(v.spec.scheduling), d.schedulingFields ?? {}) : 0;
  return [
    ...codeParts(v).filter((p) => (p.code(d) ?? p.exercise.starter) === p.exercise.starter).map((p) => `${p.label}: codice non modificato`),
    ...(blank > 0 ? [`${blank} ${blank === 1 ? 'domanda' : 'domande'} senza risposta`] : []),
    ...(fields > 0 ? [`Scheduling: ${toFill(fields)}`] : []),
  ];
}

/** `bar` e `notices` stanno con le schede nella barra fissa: tempo e avvisi si vedono anche a pagina scorsa. */
function Exam({ view, draft, current, onEdit, bar, notices, children }: {
  view: SimulationView; draft: Draft; current(): Draft; onEdit(d: Draft): void;
  bar: ComponentChildren; notices: ComponentChildren; children: ComponentChildren;
}) {
  const [active, setActive] = useState(0);
  // Le schede si cambiano da qualunque punto della pagina: ognuna si riapre dove la si era lasciata.
  const scrolls = useRef<number[]>([]);
  const open = (i: number) => { scrolls.current[active] = window.scrollY; setActive(i); };
  useLayoutEffect(() => { window.scrollTo(0, scrolls.current[active] ?? 0); }, [active]);
  const card = (q: TheoryQuestionView) => (
    <QuestionCard
      key={q.id} question={q} mode="exam" selected={draft.theory[q.id] ?? []} presentation={presentationOf(view.spec)}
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
  if (view.spec.scheduling) {
    parts.push({
      label: 'Scheduling',
      body: (
        <SchedulingPart
          exam={view.spec.scheduling} values={draft.schedulingFields ?? {}}
          // Da current() e non dal disegno: due tasti ravvicinati non si cancellano a vicenda.
          set={(field, value) => onEdit({ ...current(), schedulingFields: { ...current().schedulingFields, [field]: value } })}
        />
      ),
    });
  }
  return (
    <>
      <div class="exam-top">
        {bar}
        <div class="tabs" role="tablist" aria-label="Parti della prova">
          {parts.map((p, i) => (
            <button
              key={p.label} type="button" role="tab" id={`tab-${i}`} aria-selected={i === active} aria-controls={`panel-${i}`}
              onClick={() => open(i)}
            >{p.label}</button>
          ))}
        </div>
        {notices}
      </div>
      {children}
      {/* Tutte montate: cambiando scheda ogni editor tiene il proprio cursore e il proprio annulla. */}
      {parts.map((p, i) => (
        <div key={p.label} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={i !== active}>{p.body}</div>
      ))}
    </>
  );
}

/** Lo stesso form degli esercizi numerici, ma i campi stanno nel lavoro della prova e non si corregge. */
function SchedulingPart({ exam, values, set }: {
  exam: { seed: number; algo: SchedAlgo }; values: Values; set(field: string, value: string): void;
}) {
  const instance = useMemo(() => examScheduling(exam), [exam.seed, exam.algo]);
  return (
    <div class="numeric">
      <p class="task">{schedulingTask(instance)}</p>
      <ExerciseContext.Provider value={{ rules: scheduling.convention(instance), id: null, onEdit: () => {}, own: { values, set } }}>
        <SchedulingForm instance={instance} results={null} />
      </ExerciseContext.Provider>
    </div>
  );
}
