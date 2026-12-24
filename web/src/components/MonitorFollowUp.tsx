import { useEffect, useState } from 'preact/hooks';
import type { TheoryQuestionView } from '@so/shared';
import { useApi } from '../subject.ts';
import { QuestionCard } from './QuestionCard.tsx';

/** Domande che seguono un esercizio (la coda di un monitor, l'interpretazione dei risultati in R); senza, non mostra nulla. */
export function FollowUp({ query, title }: { query: { monitor: string } | { exercise: string }; title: string }) {
  const api = useApi();
  const [questions, setQuestions] = useState<TheoryQuestionView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(query);
  useEffect(() => {
    let cancelled = false;
    setQuestions([]); setError(null);
    api.theoryQuiz(query).then(
      (q) => { if (!cancelled) setQuestions(q); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, [key]);

  if (!error && questions.length === 0) return null;
  return (
    <section class="follow-up">
      <h2>{title}</h2>
      {error && <p class="error" role="alert">Domande non disponibili: {error}</p>}
      {questions.map((q) => <QuestionCard key={q.id} question={q} mode="practice" />)}
    </section>
  );
}
