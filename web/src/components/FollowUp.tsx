import { useEffect, useState } from 'preact/hooks';
import type { TheoryQuestionView } from '@so/shared';
import { useApi } from '../subject.ts';
import { QuestionCard } from './QuestionCard.tsx';

/** Domande che seguono un esercizio (la coda di un monitor, l'interpretazione dei risultati in R); senza, non mostra nulla. */
export function FollowUp({ query, title, warning }: {
  query: { monitor: string } | { exercise: string };
  title: string;
  /** Se c'è, le domande si vedono solo su richiesta, dopo questo avviso. */
  warning?: { text: string; button: string };
}) {
  const [open, setOpen] = useState(false);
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
      {warning && !open && questions.length > 0
        ? <><p class="hint">{warning.text}</p><p><button type="button" onClick={() => setOpen(true)}>{warning.button}</button></p></>
        : questions.map((q) => <QuestionCard key={q.id} question={q} mode="practice" />)}
    </section>
  );
}
