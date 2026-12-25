/** `/prove/:id`: la prova in corso, la sua correzione, il suo resoconto. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { RExamView, RExamWork, RGradingExam } from '@so/shared';
import { ApiError } from '../../api.ts';
import { useSubject } from '../../subject.ts';
import { examApi, examIndexPath, reason } from './client.ts';
import { discardLeftover, examKey, settleDrafts, type Leftover } from './draft.ts';
import { Leftovers } from './Leftovers.tsx';
import { OpenExam } from './OpenExam.tsx';
import { ReportPage } from './ReportPage.tsx';

/** Ciò che il server ha ricevuto. */
const receivedOf = (v: Exclude<RExamView, { state: 'aperta' }>): RExamWork =>
  (v.state === 'in-correzione' ? v.work : Object.fromEntries(v.exercises.map(({ slot, code, comment }) => [slot, { code, comment }])));

export function ExamPage({ id }: { id: string }) {
  const { id: subject, prefix } = useSubject();
  const [view, setView] = useState<RExamView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** Scritto qui e mai arrivato al server. */
  const [leftovers, setLeftovers] = useState<Leftover[]>([]);
  const [sending, setSending] = useState(false);
  /** Aumenta quando le bozze vanno rilette da capo. */
  const [epoch, setEpoch] = useState(0);
  const alive = useRef(true);
  const sendingNow = useRef(false);

  const show = (v: RExamView) => {
    const left = v.state === 'aperta' ? [] : settleDrafts(subject, id, receivedOf(v));
    if (alive.current) { setLeftovers(left); setView(v); }
  };
  const load = async () => {
    setLoadError(null);
    try {
      show(await examApi.view(prefix, id));
    } catch (e) {
      if (!alive.current) return;
      setView(null);
      const gone = e instanceof ApiError && e.status === 404;
      setLeftovers(gone ? settleDrafts(subject, id, null) : []);
      setLoadError(gone ? 'Questa prova non c’è: forse è stata abbandonata.' : `Prova non caricata: ${reason(e)}.`);
    }
  };

  useEffect(() => {
    alive.current = true;
    void load();
    // Consegnata o abbandonata da un'altra scheda.
    const onStorage = (e: StorageEvent) => { if (e.key === examKey(subject, id) && e.newValue === null && !sendingNow.current) void load(); };
    // Pagina ripresa dalla memoria del browser con «indietro»: nel frattempo non ha ricevuto nulla.
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) { setEpoch((n) => n + 1); void load(); } };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onShow);
    return () => { alive.current = false; window.removeEventListener('storage', onStorage); window.removeEventListener('pageshow', onShow); };
  }, []);

  const submit = async (work: RExamWork) => {
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true); setSubmitError(null);
    try {
      show(await examApi.submit(prefix, id, work));
    } catch (e) {
      // La consegna può essere arrivata anche se la risposta si è persa, o essere già stata fatta altrove: lo sa il server.
      const now = await examApi.view(prefix, id).catch(() => null);
      if (now && now.state !== 'aperta') show(now);
      else if (alive.current) setSubmitError(`Consegna non riuscita: ${reason(e)}. Il tuo lavoro è conservato: riprova.`);
    } finally {
      sendingNow.current = false;
      if (alive.current) setSending(false);
    }
  };

  const discard = (l: Leftover) => { discardLeftover(l); setLeftovers((all) => all.filter((x) => x.key !== l.key)); };
  if (loadError) {
    return (
      <div>
        <p class="error" role="alert">{loadError}</p>
        <div class="actions"><button type="button" onClick={load}>Riprova</button> <a href={examIndexPath(prefix)}>Torna alle prove</a></div>
        <Leftovers items={leftovers} onDiscard={discard} />
      </div>
    );
  }
  if (!view) return <p>Caricamento…</p>;
  if (view.state === 'consegnata') return <ReportPage report={view} onChange={show} leftovers={leftovers} onDiscard={discard} />;
  return (
    <article class="simulation r-exam">
      <div key={epoch}>
        {view.state === 'aperta'
          ? <OpenExam exam={view} sending={sending} error={submitError} onSubmit={(w) => void submit(w)} />
          : <Grading exam={view} onChange={show} differs={leftovers.length > 0} />}
      </div>
    </article>
  );
}

/** Corregge ciò che manca, un esercizio alla volta. Se la pagina si chiude, riaprendola riprende da qui. */
function Grading({ exam, onChange, differs }: { exam: RGradingExam; onChange(v: RExamView): void; differs: boolean }) {
  const { prefix } = useSubject();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  const { spec, total, left } = exam;
  const slot = left[0]!;
  // Il pulsante «Consegna» non c'è più: il focus passa qui.
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    examApi.grade(prefix, spec.id, slot).then(
      (v) => { if (!cancelled) onChange(v); },
      (e) => { if (!cancelled) setError(reason(e)); },
    );
    return () => { cancelled = true; };
  }, [slot, attempt]);
  const done = total - left.length;
  return (
    <div class="panel">
      <h1 ref={title} tabIndex={-1}>{spec.label}: prova consegnata</h1>
      <p role="status">{error ? '' : `Correzione dell’esercizio ${done + 1} di ${total} (${slot})…`}</p>
      {differs && (
        <p class="warnings" role="alert">Questa prova è stata consegnata altrove, o mentre scrivevi, con un testo diverso dal tuo. Quello scritto qui è conservato: lo trovi nel resoconto.</p>
      )}
      <progress max={total} value={done} aria-label="Esercizi corretti" />
      {error
        ? (
          <>
            <p class="error" role="alert">Correzione interrotta: {error}. Il lavoro consegnato è salvo.</p>
            <button type="button" class="primary" onClick={() => setAttempt(attempt + 1)}>Riprendi la correzione</button>
          </>
        )
        : <p class="hint">Il lavoro consegnato è salvo. Se chiudi la pagina, la correzione riprende quando la riapri da «Prove».</p>}
    </div>
  );
}
