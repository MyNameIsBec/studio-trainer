import { useEffect, useRef, useState } from 'preact/hooks';
import {
  examTitle, lessonPath, parseStudyRef, sectionName,
  type SimulationReview, type TheoryAnswerResult, type TheoryQuestionView,
} from '@so/shared';
import { ApiError, api } from '../api.ts';
import { QuestionCard, RichText, sectionLabel } from '../components/QuestionCard.tsx';
import { nextPresentation } from '../presentation.ts';
import { KIND_PATH } from './ExerciseList.tsx';
import { partLabel, reason } from './simulation/common.ts';

/** `/ripasso/:id`: solo ciò che in quella prova non è andato. Le risposte arrivano solo rispondendo. */
export function ReviewPage({ id }: { id: string }) {
  const [data, setData] = useState<SimulationReview | 'aperta' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    api.review(id).then(
      (d) => { if (!cancelled) setData(d); },
      (e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 409) setData('aperta');
        else setError(reason(e));
      },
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
  if (data === 'aperta') {
    return (
      <div>
        <p>La prova non è ancora consegnata: il ripasso si fa dopo.</p>
        <p><a href={`/simulazione/${encodeURIComponent(id)}`}>Vai alla prova</a></p>
      </div>
    );
  }
  return <Review data={data} />;
}

interface Progress {
  /** Ordine delle opzioni di questo giro. */
  seed: number;
  index: number;
  /** Domande di questo giro, fissate quando comincia. */
  ids: string[];
  answers: Record<string, { selected: number[]; result: TheoryAnswerResult }>;
}

const fresh = (ids: string[]): Progress => ({ seed: nextPresentation(), index: 0, ids, answers: {} });
const storageKey = (id: string): string => `ripasso:${id}`;

function savedProgress(id: string): Progress | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(storageKey(id)) ?? 'null') as Progress | null;
    return p?.answers && p.ids ? p : null;
  } catch {
    return null;
  }
}

/** Esercizi (`kind/id`) e domande (`theory/id`) rifatti dopo la prova, e quello che ne resta. */
function split({ exercises, redone }: SimulationReview) {
  const done = (e: SimulationReview['exercises'][number]) => redone.includes(`${e.view.kind}/${e.view.id}`);
  return {
    toRedo: exercises.filter((e) => !e.ungraded && !done(e)),
    ungraded: exercises.filter((e) => e.ungraded && !done(e)),
    since: exercises.filter(done),
  };
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Quanto c'è ancora da fare, detto prima di cominciare. */
function headline(data: SimulationReview): string {
  const { toRedo, ungraded } = split(data);
  const questions = data.questions.filter((q) => !data.redone.includes(`theory/${q.id}`)).length;
  const exercises = toRedo.length + (data.scheduling && !data.redone.includes(`numeric/scheduling:${data.scheduling.algo}`) ? 1 : 0);
  const main = [
    ...(questions > 0 ? [count(questions, 'domanda sbagliata', 'domande sbagliate')] : []),
    ...(exercises > 0 ? [`${count(exercises, 'esercizio', 'esercizi')} da rifare`] : []),
  ].join(' e ');
  const other = ungraded.length > 0 ? `${count(ungraded.length, 'non corretto', 'non corretti')} per un problema del computer` : '';
  const text = [main, other].filter(Boolean).join('; ');
  return text ? `${text}.` : '';
}

function Review({ data }: { data: SimulationReview }) {
  const { id, questions, redone } = data;
  const byId = new Map(questions.map((q) => [q.id, q]));
  // Un giro nuovo chiede solo ciò che non è già stato rifatto giusto; a giro iniziato la lista non cambia più.
  const [progress, setProgress] = useState(() => savedProgress(id) ?? fresh(questions.filter((q) => !redone.includes(`theory/${q.id}`)).map((q) => q.id)));
  const round = progress.ids.flatMap((qid) => byId.get(qid) ?? []);
  const top = useRef<HTMLDivElement>(null);
  const { index, answers, seed } = progress;
  const save = (p: Progress) => {
    try { sessionStorage.setItem(storageKey(id), JSON.stringify(p)); } catch { /* si riparte da capo se si ricarica */ }
    setProgress(p);
  };

  const question = round[index];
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
      <h1>Ripasso degli errori: {examTitle(data)}</h1>
      {question ? (
        <div ref={top}>
          <p>{headline(data)}</p>
          <p class="progress">Domanda {index + 1} di {round.length}</p>
          <QuestionCard
            key={`${seed}-${question.id}`} question={question} mode="practice" presentation={seed}
            answered={given} grade={grade} onAnswered={() => {}}
          />
          {given && (
            <button type="button" class="primary" data-avanti onClick={() => save({ ...progress, index: index + 1 })}>
              {index === round.length - 1 ? 'Concludi' : 'Avanti'}
            </button>
          )}
        </div>
      ) : (
        <Left data={data} round={round} answers={answers} onRestart={() => save(fresh(questions.map((q) => q.id)))} />
      )}
    </article>
  );
}

/** A giro finito: ciò che resta da rifare, e dove ripassarlo. */
function Left({ data, round, answers, onRestart }: {
  data: SimulationReview; round: TheoryQuestionView[]; answers: Progress['answers']; onRestart(): void;
}) {
  const { mode, questions, redone, scheduling } = data;
  const { toRedo, ungraded, since } = split(data);
  // La risposta di questo giro vale più di ciò che si sapeva al caricamento.
  const stillWrong = questions.filter((q) => (answers[q.id] ? !answers[q.id]!.result.correct : !redone.includes(`theory/${q.id}`)));
  const schedulingLeft = scheduling !== null && !redone.includes(`numeric/scheduling:${scheduling.algo}`);
  const right = round.filter((q) => answers[q.id]?.result.correct).length;
  const nothing = stillWrong.length === 0 && toRedo.length === 0 && ungraded.length === 0 && !schedulingLeft;
  const list = (exercises: SimulationReview['exercises']) => exercises.map((e) => <ExerciseLeft key={e.view.id} mode={mode} view={e.view} />);

  return (
    <section class="left-to-do">
      <h2>Cosa resta da rifare</h2>
      {questions.length === 0
        ? <p>Nessuna domanda di teoria sbagliata.</p>
        : round.length === 0
          ? <p>Hai già rifatto giuste tutte le domande sbagliate.</p>
          : <p>Nel ripasso: {count(right, 'risposta giusta', 'risposte giuste')} su {round.length}.</p>}
      {nothing && <p>Non resta nulla da rifare.</p>}
      {stillWrong.length > 0 && (
        <>
          <h3>Domande ancora da ripassare</h3>
          <ul>
            {stillWrong.map((q) => {
              const r = answers[q.id]?.result;
              const sezione = r?.sezione ?? q.sezione;
              return (
                <li key={q.id}>
                  <RichText text={q.stem} />
                  <p class="actions">
                    {!q.extra && <a href={lessonPath(q.chapter, sezione, true)}>Ripassa: {sectionLabel(sezione)}</a>}
                    {r && <a href={r.link}>{q.extra ? sectionLabel(sezione) : 'in Obsidian'}</a>}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {(toRedo.length > 0 || schedulingLeft) && (
        <>
          <h3>Esercizi non superati</h3>
          <ul>
            {list(toRedo)}
            {schedulingLeft && <li><a href="/numerici/scheduling">Esercizio di scheduling</a></li>}
          </ul>
        </>
      )}
      {ungraded.length > 0 && (
        <>
          <h3>Non corretti per un problema del computer</h3>
          <ul>{list(ungraded)}</ul>
        </>
      )}
      {since.length > 0 && <p>Superati dopo la prova: {since.map((e) => e.view.title).join(', ')}.</p>}
      <div class="actions">
        {questions.length > 0 && <button type="button" onClick={onRestart}>Rifai il ripasso</button>}
        <a href="/simulazione">Torna alle simulazioni</a>
      </div>
    </section>
  );
}

function ExerciseLeft({ mode, view }: { mode: SimulationReview['mode']; view: SimulationReview['exercises'][number]['view'] }) {
  const sections = (view.study ?? []).flatMap((ref) => parseStudyRef(ref) ?? []);
  return (
    <li>
      {partLabel(mode, view)}: <a href={`${KIND_PATH[view.kind]}/${encodeURIComponent(view.id)}`}>{view.title}</a>
      <p class="actions">
        {sections.map((s) => <a key={s.sezione} href={lessonPath(s.chapter, s.sezione, true)}>Ripassa: {sectionName(s)}</a>)}
        {sections.length === 0 && view.source.link && <a href={view.source.link}>Ripassa la nota: {view.source.note} §{view.source.section}</a>}
      </p>
    </li>
  );
}
