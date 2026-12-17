import { useEffect, useState } from 'preact/hooks';
import type { CodeKind, ExerciseSummary } from '@so/shared';
import { api } from '../api.ts';

export const KIND_PATH: Record<CodeKind, string> = { script: '/script', program: '/c', monitor: '/monitor' };

export function ExerciseList({ kind }: { kind: CodeKind }) {
  const [items, setItems] = useState<ExerciseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setItems(null);
    api.listExercises(kind).then(setItems, (e: Error) => setError(e.message));
  }, [kind]);

  if (error) return <p class="error">Impossibile caricare gli esercizi: {error}</p>;
  if (!items) return <p>Caricamento…</p>;
  const families = new Map<string, ExerciseSummary[]>();
  for (const it of items) families.set(it.family, [...(families.get(it.family) ?? []), it]);
  return (
    <div class="exercise-list">
      {[...families].map(([family, group]) => (
        <section key={family}>
          <h2>{family}</h2>
          <ul>
            {group.map((it) => (
              <li key={it.id}>
                <a href={`${KIND_PATH[kind]}/${it.id}`}>{it.title}</a>
                {it.exam && <span class="badge exam">{it.exam}</span>}
                {it.variant === 'thread-function' && <span class="badge variant">solo thread function</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
