import { useEffect, useState } from 'preact/hooks';
import type { CodeExerciseView, CodeKind, GradeReport, SolutionView } from '@so/shared';
import { api } from '../api.ts';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { GradeReportView } from '../components/GradeReportView.tsx';
import { Markdown } from '../components/Markdown.tsx';

export function CodeExercisePage({ kind, id }: { kind: CodeKind; id: string }) {
  const draftKey = `draft:${kind}:${id}`;
  const [view, setView] = useState<CodeExerciseView | null>(null);
  const [code, setCode] = useState('');
  const [report, setReport] = useState<GradeReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [solution, setSolution] = useState<SolutionView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setView(null); setReport(null); setSolution(null); setError(null);
    api.getExercise(kind, id).then(
      (v) => { setView(v); setCode(localStorage.getItem(draftKey) ?? v.starter); },
      (e: Error) => setError(e.message),
    );
  }, [kind, id]);

  if (error) return <p class="error">Errore: {error}</p>;
  if (!view) return <p>Caricamento…</p>;

  const edit = (v: string) => { setCode(v); localStorage.setItem(draftKey, v); };
  const run = async () => {
    setBusy(true); setError(null);
    try { setReport(await api.grade(kind, id, code)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const showSolution = async () => {
    try { setSolution(await api.solution(kind, id)); } catch (e) { setError((e as Error).message); }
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
      <CodeEditor value={code} language={view.language} onChange={edit} />
      <div class="actions">
        <button type="button" disabled={busy} onClick={run}>{busy ? 'Correzione in corso…' : 'Esegui e correggi'}</button>
        {report && !solution && <button type="button" onClick={showSolution}>Mostra soluzione modello</button>}
      </div>
      {report && <GradeReportView report={report} />}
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
