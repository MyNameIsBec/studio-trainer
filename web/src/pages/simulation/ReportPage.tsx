import { useState } from 'preact/hooks';
import {
  examScheduling, examTitle, scheduling,
  type ExerciseKind, type FieldResult, type GradeReport, type SchedAlgo, type SchedAnswer, type SimulationReport, type SolutionView, type SubmittedSimulation, type TheoryQuestionView,
} from '@so/shared';
import { api } from '../../api.ts';
import { GradeReportView } from '../../components/GradeReportView.tsx';
import { Markdown } from '../../components/Markdown.tsx';
import { QuestionCard } from '../../components/QuestionCard.tsx';
import { KIND_PATH } from '../ExerciseList.tsx';
import { ExerciseContext } from '../numeric/fields.tsx';
import { SchedulingForm, schedulingSteps, schedulingTask, schedulingValues } from '../numeric/SchedulingForm.tsx';
import { StepsView } from '../numeric/StepsView.tsx';
import { FOLLOW_UP_TITLE, codeParts, dateTime, presentationOf, reason, type CodePart } from './common.ts';
import { EMPTY } from './draft.ts';

const KIND_LABEL: Record<ExerciseKind, string> = { script: 'Script', program: 'C', monitor: 'Monitor', r: 'R', theory: 'Teoria', numeric: 'Numerici' };

function ScoreTable({ caption, rows }: { caption: string; rows: { label: string; passed: number; total: number }[] }) {
  return (
    <table class="scores">
      <caption>{caption}</caption>
      <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.passed} / {r.total}</td></tr>)}</tbody>
    </table>
  );
}

export function ReportPage({ data: { report, view, submission } }: { data: SubmittedSimulation }) {
  const work = submission ?? EMPTY;
  const sum = (of: (k: SimulationReport['byKind'][number]) => number) => report.byKind.reduce((n, k) => n + of(k), 0);
  const results = new Map(report.theory.map((t) => [t.questionId, t]));
  const graded = [report.code.script, ...report.code.programs, report.code.monitor].filter((r) => r !== null);
  const reportOf = (p: CodePart) => graded.find((g) => g.kind === p.exercise.kind && g.exerciseId === p.exercise.id);
  const ungraded = codeParts(view).filter((p) => reportOf(p)?.infrastructure);
  const card = (q: TheoryQuestionView) => {
    const result = results.get(q.id);
    return result && (
      <QuestionCard
        key={q.id} question={q} mode="practice" presentation={presentationOf(view.spec)} selected={work.theory[q.id] ?? []} result={result}
      />
    );
  };
  return (
    <article class="simulation-report">
      <h1>{examTitle(view.spec)}: report</h1>
      <p class="hint">Iniziata il {dateTime(view.spec.startedAt)}, durata {view.spec.durationMin} minuti.</p>
      {report.late && <p>La consegna è arrivata dopo la scadenza: la pagina era chiusa, il computer era sospeso o la consegna è stata ripetuta. La correzione è comunque completa.</p>}
      <p class="total">Totale: {sum((k) => k.passed)} su {sum((k) => k.total)}</p>
      {ungraded.length > 0 && (
        <p class="error">Non contato: {ungraded.map((p) => p.label).join(', ')}. Un problema del computer ha impedito la correzione.</p>
      )}
      {(sum((k) => k.passed) < sum((k) => k.total) || ungraded.length > 0) && <p><a class="button primary" href={`/ripasso/${encodeURIComponent(report.id)}`}>Ripassa gli errori</a></p>}
      <div class="score-tables">
        <ScoreTable caption="Per tipo" rows={report.byKind.map((k) => ({ ...k, label: KIND_LABEL[k.kind] }))} />
        <ScoreTable caption="Per capitolo" rows={report.byChapter.map((c) => ({ ...c, label: `${c.chapter}. ${c.title}` }))} />
      </div>
      <section>
        <h2>Da ripassare</h2>
        {report.weak.length === 0
          ? <p>Nessun capitolo sotto il 60%.</p>
          : <ul>{report.weak.map((w) => <li key={w.chapter}><a href={`/studia/${w.chapter}`}>{w.chapter}. {w.title}</a> · <a href={w.link}>in Obsidian</a> <span class="stats">{Math.round(w.ratio * 100)}% corretto</span></li>)}</ul>}
      </section>
      {codeParts(view).map((p) => {
        const r = reportOf(p);
        return r && <GradedCode key={p.exercise.id} part={p} report={r} code={p.code(work) ?? ''} />;
      })}
      {view.monitorFollowUp.length > 0 && <section><h2>{FOLLOW_UP_TITLE}</h2>{view.monitorFollowUp.map(card)}</section>}
      {view.theory.map((b, i) => <section key={b.topic}><h2>Domanda {i + 1} — {b.label}</h2>{b.questions.map(card)}</section>)}
      {report.scheduling && view.spec.scheduling && (
        <GradedScheduling exam={view.spec.scheduling} results={report.scheduling} answer={submission?.scheduling} />
      )}
      <p><a href="/simulazione">Torna alle simulazioni</a></p>
    </article>
  );
}

function GradedCode({ part, report, code }: { part: CodePart; report: GradeReport; code: string }) {
  const { exercise } = part;
  const [solution, setSolution] = useState<SolutionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const show = () => {
    setError(null);
    api.solution(exercise.kind, exercise.id).then(setSolution, (e) => setError(`Soluzione non disponibile: ${reason(e)}`));
  };
  return (
    <section class="graded-code">
      <h2>{part.label}: {exercise.title}</h2>
      {report.infrastructure && <p class="error">Questa parte non è stata corretta per un problema del computer, non per il tuo codice: non conta nel totale.</p>}
      <GradeReportView report={report} collapsePassed />
      <details><summary>Traccia</summary><Markdown text={exercise.trace} /></details>
      <details><summary>Codice consegnato</summary><pre>{code || '(vuoto)'}</pre></details>
      {solution && (
        <div class="solution">
          <h3>Soluzione modello</h3>
          <pre>{solution.code}</pre>
          {solution.notes.length > 0 && <ul>{solution.notes.map((n) => <li key={n}><Markdown text={n} /></li>)}</ul>}
          {solution.errata.length > 0 && (
            <div class="errata"><h3>Errata</h3><ul>{solution.errata.map((n) => <li key={n}><Markdown text={n} /></li>)}</ul></div>
          )}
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

function GradedScheduling({ exam, results, answer }: {
  exam: { seed: number; algo: SchedAlgo }; results: FieldResult[]; answer: SchedAnswer | undefined;
}) {
  const instance = examScheduling(exam);
  const right = results.filter((r) => r.ok).length;
  const all = right === results.length;
  return (
    <section class="numeric">
      <h2>Scheduling</h2>
      <p class={`summary ${all ? 'ok' : 'ko'}`}>
        {all ? '✓ Superato: tutti i campi sono corretti.' : `✗ Non superato: campi corretti ${right} su ${results.length} (il valore atteso è scritto sotto ogni campo errato).`}
      </p>
      <p class="task">{schedulingTask(instance)}</p>
      <ExerciseContext.Provider value={{
        rules: scheduling.convention(instance), id: null, onEdit: () => {}, own: { values: schedulingValues(instance, answer), set: () => {} },
      }}>
        <SchedulingForm instance={instance} results={results} readOnly />
      </ExerciseContext.Provider>
      <StepsView steps={schedulingSteps(instance)} />
    </section>
  );
}
