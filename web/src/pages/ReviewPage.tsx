import { useEffect, useRef, useState } from 'preact/hooks';
import {
  examTitle, lessonPath, parseStudyRef, sectionName,
  type SimulationView, type SubmittedSimulation, type TheoryAnswerResult, type TheoryQuestionView,
} from '@so/shared';
import { api } from '../api.ts';
import { QuestionCard, RichText, sectionLabel } from '../components/QuestionCard.tsx';
import { nextPresentation } from '../presentation.ts';
import { KIND_PATH } from './ExerciseList.tsx';
import { allQuestions, codeParts, reason, type CodePart } from './simulation/common.ts';

/** `/ripasso/:id`: solo ciò che in quella prova era sbagliato. */
export function ReviewPage({ id }: { id: string }) {
  const [data, setData] = useState<SubmittedSimulation | SimulationView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    api.getSimulation(id).then(
      (d) => { if (!cancelled) setData(d); },
      (e) => { if (!cancelled) setError(reason(e)); },
    );
    return () => { cancelled = true; };
  }, [attempt]);

  if (error) {
    return (
      <div>
        <p class="error" role="alert">Ripasso non disponibile: {error}</p>
        <div class="actions"><button type="button" onClick={() => setAttempt(attempt + 1)}>Riprova</button> <a href="/simulazione">Torna alle simulazioni</a></div>
      </div>
    );
  }
  if (!data) return <p>Caricamento…</p>;
  if (!('report' in data)) {
    return (
      <div>
        <p>La prova non è ancora consegnata: il ripasso si fa dopo.</p>
        <p><a href={`/simulazione/${encodeURIComponent(id)}`}>Vai alla prova</a></p>
      </div>
    );
  }
  return <Review id={id} data={data} />;
}

interface Progress {
  /** Ordine delle opzioni di questo giro. */
  seed: number;
  index: number;
  answers: Record<string, { selected: number[]; result: TheoryAnswerResult }>;
}

const fresh = (): Progress => ({ seed: nextPresentation(), index: 0, answers: {} });
const storageKey = (id: string): string => `ripasso:${id}`;

function savedProgress(id: string): Progress | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(storageKey(id)) ?? 'null') as Progress | null;
    return p?.answers ? p : null;
  } catch {
    return null;
  }
}

function Review({ id, data: { report, view, redone = [] } }: { id: string; data: SubmittedSimulation }) {
  const results = new Map(report.theory.map((t) => [t.questionId, t]));
  const wrong = allQuestions(view).filter((q) => results.get(q.id)?.correct === false);
  const [progress, setProgress] = useState(() => savedProgress(id) ?? fresh());
  const top = useRef<HTMLDivElement>(null);
  const { index, answers, seed } = progress;
  const save = (p: Progress) => {
    try { sessionStorage.setItem(storageKey(id), JSON.stringify(p)); } catch { /* si riparte da capo se si ricarica */ }
    setProgress(p);
  };

  const question = wrong[index];
  const given = question && answers[question.id];
  useEffect(() => {
    top.current?.scrollIntoView?.({ block: 'start' });
    top.current?.querySelector<HTMLElement>(given ? '[data-avanti]' : 'input')?.focus({ preventScroll: true });
  }, [index, given === undefined]);

  const grade = async (selected: number[]): Promise<TheoryAnswerResult> => {
    // La stessa route del quiz: è qui che la risposta aggiorna Leitner.
    const result = await api.answerTheory(question!.id, selected);
    save({ ...progress, answers: { ...answers, [question!.id]: { selected, result } } });
    return result;
  };

  return (
    <article class="review">
      <p><a href={`/simulazione/${encodeURIComponent(id)}`}>Torna al report</a></p>
      <h1>Ripasso degli errori: {examTitle(view.spec)}</h1>
      {question ? (
        <div ref={top}>
          <p class="progress">Domanda {index + 1} di {wrong.length}</p>
          <QuestionCard
            key={`${seed}-${question.id}`} question={question} mode="practice" presentation={seed}
            answered={given} grade={grade} onAnswered={() => {}}
          />
          {given && (
            <button type="button" class="primary" data-avanti onClick={() => save({ ...progress, index: index + 1 })}>
              {index === wrong.length - 1 ? 'Concludi' : 'Avanti'}
            </button>
          )}
        </div>
      ) : (
        <Left view={view} report={report} redone={redone} wrong={wrong} answers={answers} onRestart={() => save(fresh())} />
      )}
    </article>
  );
}

/** A giro finito: ciò che resta da rifare, e dove ripassarlo. */
function Left({ view, report, redone, wrong, answers, onRestart }: {
  view: SimulationView; report: SubmittedSimulation['report']; redone: string[]; wrong: TheoryQuestionView[];
  answers: Progress['answers']; onRestart(): void;
}) {
  const graded = [report.code.script, ...report.code.programs, report.code.monitor].filter((r) => r !== null);
  const gradeOf = (p: CodePart) => graded.find((g) => g.kind === p.exercise.kind && g.exerciseId === p.exercise.id);
  const parts = codeParts(view);
  const ungraded = parts.filter((p) => gradeOf(p)?.infrastructure);
  const failed = parts.filter((p) => { const g = gradeOf(p); return g && !g.infrastructure && g.outcome !== 'pass'; });
  const toRedo = failed.filter((p) => !redone.includes(`${p.exercise.kind}/${p.exercise.id}`));
  const since = failed.filter((p) => !toRedo.includes(p));
  const stillWrong = wrong.filter((q) => !answers[q.id]?.result.correct);
  const scheduling = report.scheduling !== undefined && !report.scheduling.every((f) => f.ok)
    && !redone.includes(`numeric/scheduling:${view.spec.scheduling?.algo}`);
  const right = wrong.length - stillWrong.length;

  return (
    <section class="left-to-do">
      <h2>Cosa resta da rifare</h2>
      {wrong.length === 0
        ? <p>Nessuna domanda di teoria sbagliata.</p>
        : <p>Nel ripasso: {right} {right === 1 ? 'risposta giusta' : 'risposte giuste'} su {wrong.length}.</p>}
      {stillWrong.length === 0 && toRedo.length === 0 && !scheduling && <p>Non resta nulla da rifare.</p>}
      {stillWrong.length > 0 && (
        <>
          <h3>Domande sbagliate di nuovo</h3>
          <ul>
            {stillWrong.map((q) => {
              const r = answers[q.id]?.result;
              return (
                <li key={q.id}>
                  <RichText text={q.stem} />
                  {r && (
                    <p class="actions">
                      {!q.extra && <a href={lessonPath(q.chapter, r.sezione, true)}>Ripassa: {sectionLabel(r.sezione)}</a>}
                      <a href={r.link}>{q.extra ? sectionLabel(r.sezione) : 'in Obsidian'}</a>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {(toRedo.length > 0 || scheduling) && (
        <>
          <h3>Esercizi non superati</h3>
          <ul>
            {toRedo.map((p) => <ExerciseLeft key={p.exercise.id} part={p} />)}
            {scheduling && <li><a href="/numerici/scheduling">Esercizio di scheduling</a></li>}
          </ul>
        </>
      )}
      {since.length > 0 && <p>Superati dopo la prova: {since.map((p) => p.exercise.title).join(', ')}.</p>}
      {ungraded.length > 0 && <p class="hint">Non contati tra gli errori, non corretto per un problema del computer: {ungraded.map((p) => p.exercise.title).join(', ')}.</p>}
      <div class="actions">
        {wrong.length > 0 && <button type="button" onClick={onRestart}>Rifai il ripasso</button>}
        <a href="/simulazione">Torna alle simulazioni</a>
      </div>
    </section>
  );
}

function ExerciseLeft({ part: { label, exercise } }: { part: CodePart }) {
  const sections = (exercise.study ?? []).flatMap((ref) => parseStudyRef(ref) ?? []);
  return (
    <li>
      {label}: <a href={`${KIND_PATH[exercise.kind]}/${encodeURIComponent(exercise.id)}`}>{exercise.title}</a>
      <p class="actions">
        {sections.map((s) => <a key={s.sezione} href={lessonPath(s.chapter, s.sezione, true)}>Ripassa: {sectionName(s)}</a>)}
        {sections.length === 0 && exercise.source.link && <a href={exercise.source.link}>Ripassa la nota: {exercise.source.note} §{exercise.source.section}</a>}
      </p>
    </li>
  );
}
