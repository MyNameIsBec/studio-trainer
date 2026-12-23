import { useEffect, useRef, useState } from 'preact/hooks';
import type { TheoryChaptersView, TheoryQuestionView } from '@so/shared';
import { api } from '../api.ts';
import { QuestionCard } from '../components/QuestionCard.tsx';

const QUIZ_SIZE = 10;

/** `/teoria` (elenco), `/teoria/capitolo/:chapter`, `/teoria/extra/:set`. */
export function TheoryPage({ chapter, set }: { chapter?: string; set?: string }) {
  if (chapter === undefined && set === undefined) return <ChapterList />;
  return <Quiz key={`${chapter}|${set}`} chapter={chapter} set={set} />;
}

const stats = (count: number, pct: number | null): string =>
  `${count} ${count === 1 ? 'domanda' : 'domande'} · ${pct === null ? 'mai provate' : `${pct}% corrette`}`;

function ChapterList() {
  const [data, setData] = useState<TheoryChaptersView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    api.theoryChapters().then(
      (d) => { if (!cancelled) setData(d); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, []);

  if (error) return <p class="error">Impossibile caricare i capitoli: {error}</p>;
  if (!data) return <p>Caricamento…</p>;
  return (
    <div class="exercise-list">
      <h1>Teoria</h1>
      <ul>
        {data.chapters.map((c) => (
          <li key={c.chapter}>
            <a href={`/teoria/capitolo/${c.chapter}`}>{c.chapter}. {c.title}</a>
            <small class="stats">{stats(c.count, c.correctPct)}</small>
          </li>
        ))}
      </ul>
      {data.extraSets.length > 0 && (
        <>
          <h2>Oltre le note</h2>
          <ul>
            {data.extraSets.map((s) => (
              <li key={s.key}>
                <a href={`/teoria/extra/${encodeURIComponent(s.key)}`}>{s.title}</a>
                <span class="badge">Extra (non nel PDF)</span>
                <small class="stats">{stats(s.count, s.correctPct)}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Quiz({ chapter, set }: { chapter?: string; set?: string }) {
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<TheoryQuestionView[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLElement>(null);
  const again = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    setQuestions(null); setIndex(0); setAnswered(false); setScore(0); setError(null);
    api.theoryQuiz(set === undefined ? { chapter: chapter!, size: QUIZ_SIZE } : { set, size: QUIZ_SIZE }).then(
      (q) => { if (!cancelled) setQuestions(q); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, [round]);

  // Tutto da tastiera: a ogni domanda il focus va sulla prima opzione, dopo la risposta su "Avanti".
  // Senza scorrere fino all'elemento: la pagina mostra la domanda dall'inizio, anche se è lunga.
  useEffect(() => {
    card.current?.scrollIntoView?.({ block: 'start' });
    card.current?.querySelector('input')?.focus({ preventScroll: true });
  }, [questions, index]);
  useEffect(() => { if (answered) next.current?.focus({ preventScroll: true }); }, [answered]);
  const finished = questions !== null && questions.length > 0 && index >= questions.length;
  useEffect(() => { if (finished) again.current?.focus(); }, [finished]);

  const back = <p><a href="/teoria">Torna ai capitoli</a></p>;
  if (error) return <div><p class="error">Impossibile caricare il quiz: {error}</p>{back}</div>;
  if (!questions) return <p>Caricamento…</p>;
  if (questions.length === 0) return <div><p>Nessuna domanda disponibile.</p>{back}</div>;

  const question = questions[index];
  if (!question) {
    return (
      <section class="quiz-summary">
        <h1>Quiz completato</h1>
        <p>{score} {score === 1 ? 'risposta corretta' : 'risposte corrette'} su {questions.length}</p>
        <button type="button" ref={again} onClick={() => { setQuestions(null); setRound(round + 1); }}>Altro giro</button>
        {back}
      </section>
    );
  }
  return (
    <article class="quiz" ref={card}>
      {back}
      <p class="progress">Domanda {index + 1} di {questions.length}</p>
      <QuestionCard
        key={`${round}-${index}`} question={question} mode="practice"
        onAnswered={(r) => { setAnswered(true); if (r.correct) setScore((s) => s + 1); }}
      />
      {answered && <button type="button" ref={next} onClick={() => { setAnswered(false); setIndex(index + 1); }}>Avanti</button>}
    </article>
  );
}
