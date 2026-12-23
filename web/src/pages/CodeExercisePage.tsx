import { useEffect, useRef, useState } from 'preact/hooks';
import { isOptionalStep, lessonPath, type CodeExerciseView, type CodeKind, type GradeReport, type SolutionView, type StudyLink } from '@so/shared';
import { api } from '../api.ts';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { GradeReportView } from '../components/GradeReportView.tsx';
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
            {isOptionalStep(sezione) ? `Approfondimenti del capitolo ${chapter}` : `§${sezione}${title === null ? '' : ` ${title}`}`}
          </a>
        </span>
      ))}
    </p>
  );
}

export function CodeExercisePage({ kind, id }: { kind: CodeKind; id: string }) {
  const draftKey = `draft:${kind}:${id}`;
  const [view, setView] = useState<CodeExerciseView | null>(null);
  const [code, setCode] = useState('');
  const [report, setReport] = useState<GradeReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [solution, setSolution] = useState<SolutionView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const current = useRef(draftKey);
  current.current = draftKey;

  useEffect(() => {
    let cancelled = false;
    setView(null); setReport(null); setSolution(null); setLoadError(null); setActionError(null); setBusy(false);
    api.getExercise(kind, id).then(
      (v) => { if (!cancelled) { setView(v); setCode(localStorage.getItem(draftKey) ?? v.starter); } },
      (e: Error) => { if (!cancelled) setLoadError(e.message); },
    );
    return () => { cancelled = true; };
  }, [kind, id]);

  if (loadError) return <p class="error">Errore: {loadError}</p>;
  if (!view) return <p>Caricamento…</p>;

  const edit = (v: string) => { setCode(v); localStorage.setItem(draftKey, v); };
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
      <h1>{view.title}</h1>
      <Markdown text={view.trace} />
      <details>
        <summary>Traccia originale</summary>
        <Markdown text={view.originalTrace} />
      </details>
      <p><a href={view.source.link}>Ripassa la nota: {view.source.note} §{view.source.section}</a></p>
      <StudyLinks intro="Ti serve:" links={view.studyLinks ?? []} />
      <CodeEditor value={code} language={view.language} onChange={edit} />
      <div class="actions">
        <button type="button" disabled={busy} onClick={run}>{busy ? 'Correzione in corso…' : 'Esegui e correggi'}</button>
        {report && !solution && <button type="button" onClick={showSolution}>Mostra soluzione modello</button>}
      </div>
      {actionError && <p class="error" role="alert">{actionError}</p>}
      {report && <GradeReportView report={report} />}
      {report && report.outcome !== 'pass' && <StudyLinks read intro="Prima di riprovare, ripassa:" links={view.studyLinks ?? []} />}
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
