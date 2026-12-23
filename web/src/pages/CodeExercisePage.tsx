import { useEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, nextStep, promemoriaFor, sectionName, type CodeExerciseView, type CodeKind, type GradeReport, type PathPosition, type SolutionView, type StudyLink } from '@so/shared';
import { api } from '../api.ts';
import { CheatSheet } from '../components/CheatSheet.tsx';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { GradeReportView } from '../components/GradeReportView.tsx';
import { HintPanel } from '../components/HintPanel.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { MonitorFollowUp } from '../components/MonitorFollowUp.tsx';

/** Sezioni che servono per l'esercizio, come link alle lezioni nell'app. */
function StudyLinks({ intro, links, read = false }: { intro: string; links: StudyLink[]; read?: boolean }) {
  if (links.length === 0) return null;
  return (
    <p class="study-links">
      {intro}{' '}
      {links.map(({ chapter, sezione, title }, i) => (
        <span key={`${chapter}/${sezione}`}>
          {i > 0 && ', '}
          <a href={lessonPath(chapter, sezione, read)}>
            {sectionName({ chapter, sezione })}{title !== null && sezione !== 'approfondimenti' && ` ${title}`}
          </a>
        </span>
      ))}
    </p>
  );
}

/** Chi arriva da una lezione ritrova qui la strada: la prossima tappa dopo quella (`step`: "12/12.5"). */
function ContinuePath({ step, primary }: { step: string; primary: boolean }) {
  const [next, setNext] = useState<PathPosition | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const [chapter = '', sezione = ''] = step.split('/');
    api.studyPaths().then((paths) => nextStep(paths, Number(chapter), sezione)).catch(() => null)
      .then((n) => { if (!cancelled) { setNext(n); setLoaded(true); } });
    return () => { cancelled = true; };
  }, [step]);
  if (!loaded) return null;
  const cls = primary ? 'primary' : undefined;
  if (!next) return <p><a class={cls} href="/studia">Torna al percorso</a></p>;
  const { chapter, step: { sezione, title } } = next;
  return (
    <p>
      <a class={cls} href={lessonPath(chapter, sezione)}>
        Continua il percorso: {sectionName({ chapter, sezione })}{sezione !== 'approfondimenti' && sezione !== 'intro' && ` ${title}`}
      </a>
    </p>
  );
}

/** `step`: la tappa ("12/12.5") da cui si è aperto l'esercizio; manca se si arriva dall'elenco. */
export function CodeExercisePage({ kind, id, step }: { kind: CodeKind; id: string; step?: string }) {
  const draftKey = `draft:${kind}:${id}`;
  const [view, setView] = useState<CodeExerciseView | null>(null);
  const [code, setCode] = useState('');
  const [report, setReport] = useState<GradeReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [solution, setSolution] = useState<SolutionView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  /** Il testo sostituito da «Ricomincia da capo»: si riprende una volta, finché non si scrive altro. */
  const [replaced, setReplaced] = useState<string | null>(null);
  const current = useRef(draftKey);
  current.current = draftKey;

  useEffect(() => {
    let cancelled = false;
    setView(null); setReport(null); setSolution(null); setLoadError(null); setActionError(null); setBusy(false);
    setSheet(false); setConfirmReset(false); setReplaced(null);
    api.getExercise(kind, id).then(
      (v) => { if (!cancelled) { setView(v); setCode(localStorage.getItem(draftKey) ?? v.starter); } },
      (e: Error) => { if (!cancelled) setLoadError(e.message); },
    );
    return () => { cancelled = true; };
  }, [kind, id]);

  if (loadError) return <p class="error">Errore: {loadError}</p>;
  if (!view) return <p>Caricamento…</p>;

  const edit = (v: string) => { setCode(v); localStorage.setItem(draftKey, v); };
  const reset = () => { setReplaced(code); edit(view.starter); setConfirmReset(false); };
  const undo = () => { if (replaced !== null) edit(replaced); setReplaced(null); };
  const run = async () => {
    const key = draftKey;
    setBusy(true); setActionError(null);
    try {
      const r = await api.grade(kind, id, code);
      if (current.current === key) setReport(r);
    } catch (e) {
      if (current.current === key) setActionError(`Correzione non riuscita: ${(e as Error).message}`);
    } finally { if (current.current === key) setBusy(false); }
  };
  const showSolution = async () => {
    const key = draftKey;
    try {
      const sol = await api.solution(kind, id);
      if (current.current === key) setSolution(sol);
    } catch (e) {
      if (current.current === key) setActionError(`Soluzione non disponibile: ${(e as Error).message}`);
    }
  };

  return (
    <article class="code-exercise">
      {/* Di solito la traccia si apre con il suo titolo, a volte più preciso. */}
      {!/^\s*# /.test(view.trace) && <h1>{view.title}</h1>}
      <Markdown text={view.trace} />
      <details>
        <summary>Traccia originale</summary>
        <Markdown text={view.originalTrace} />
      </details>
      <p><a href={view.source.link}>Ripassa la nota: {view.source.note} §{view.source.section}</a></p>
      <StudyLinks intro="Ti serve:" links={view.studyLinks ?? []} />
      <div class="editor-tools">
        <button type="button" aria-expanded={sheet} aria-controls="promemoria" onClick={() => setSheet(!sheet)}>Promemoria</button>
        <button type="button" disabled={code === view.starter} onClick={() => setConfirmReset(true)}>Ricomincia da capo</button>
        {replaced !== null && code === view.starter && <button type="button" onClick={undo}>Annulla il ripristino</button>}
      </div>
      {confirmReset && (
        <div class="confirm" role="alert">
          <p>Sostituire il tuo codice con lo scheletro iniziale?</p>
          <div class="actions">
            <button type="button" onClick={reset}>Sì, ricomincia</button>
            <button type="button" onClick={() => setConfirmReset(false)}>No, tienilo</button>
          </div>
        </div>
      )}
      <div class={sheet ? 'editor-row with-sheet' : 'editor-row'}>
        <div><CodeEditor value={code} language={view.language} onChange={edit} /></div>
        {sheet && <CheatSheet key={draftKey} keys={promemoriaFor(view.kind, view.family)} />}
      </div>
      <div class="actions">
        <button type="button" disabled={busy} onClick={run}>{busy ? 'Correzione in corso…' : 'Esegui e correggi'}</button>
        {report && !solution && <button type="button" onClick={showSolution}>Mostra soluzione modello</button>}
      </div>
      <HintPanel key={draftKey} kind={kind} id={id} count={view.hintCount} />
      {actionError && <p class="error" role="alert">{actionError}</p>}
      {report && <GradeReportView report={report} />}
      {report && report.outcome !== 'pass' && <StudyLinks read intro="Prima di riprovare, ripassa:" links={view.studyLinks ?? []} />}
      {step && <ContinuePath step={step} primary={report?.outcome === 'pass'} />}
      {/* Il confronto con `view.id` evita di usare, cambiando esercizio, l'esito di quello precedente. */}
      {kind === 'monitor' && view.id === id && report?.exerciseId === id && <MonitorFollowUp key={id} monitorId={id} />}
      {solution && (
        <section class="solution">
          <h2>Soluzione modello</h2>
          <CodeEditor value={solution.code} language={view.language} onChange={() => {}} readOnly />
          {solution.notes.length > 0 && <ul>{solution.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          {solution.errata.length > 0 && (
            <div class="errata"><h3>Errata</h3><ul>{solution.errata.map((n) => <li key={n}>{n}</li>)}</ul></div>
          )}
        </section>
      )}
    </article>
  );
}
