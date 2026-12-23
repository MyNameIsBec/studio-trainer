import { useEffect, useState } from 'preact/hooks';
import type { TheoryQuestionView } from '@so/shared';
import { api } from '../api.ts';
import { QuestionCard } from './QuestionCard.tsx';

/** Domande di coda di un monitor; non mostra nulla se non ce ne sono. */
export function MonitorFollowUp({ monitorId }: { monitorId: string }) {
  const [questions, setQuestions] = useState<TheoryQuestionView[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setQuestions([]); setError(null);
    api.theoryQuiz({ monitor: monitorId }).then(
      (q) => { if (!cancelled) setQuestions(q); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, [monitorId]);

  if (!error && questions.length === 0) return null;
  return (
    <section class="follow-up">
      <h2>Deadlock e posticipazione indefinita</h2>
      {error && <p class="error" role="alert">Domande non disponibili: {error}</p>}
      {questions.map((q) => <QuestionCard key={q.id} question={q} mode="practice" />)}
    </section>
  );
}
