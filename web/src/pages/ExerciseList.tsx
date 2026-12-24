import { useEffect, useState } from 'preact/hooks';
import type { CodeKind, ExerciseSummary } from '@so/shared';
import { useApi, useSubject } from '../subject.ts';

export const KIND_PATH: Record<CodeKind, string> = { script: '/script', program: '/c', monitor: '/monitor', r: '/r' };

const FAMILY: Record<string, string> = {
  bash: 'Script bash', grep: 'Filtri con grep', awk: 'Filtri con awk',
  'fork-pipe': 'Processi: fork e pipe', pthread: 'Thread in C (pthread)', 'java-thread': 'Thread in Java',
  monitor: 'Monitor in Java',
};
export const familyName = (family: string): string => FAMILY[family] ?? family;

export function ExerciseList({ kind }: { kind: CodeKind }) {
  const api = useApi();
  const { prefix } = useSubject();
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
          <h2>{familyName(family)}</h2>
          <ul>
            {group.map((it) => (
              <li key={it.id}>
                <a href={`${prefix}${KIND_PATH[kind]}/${it.id}`}>{it.title}</a>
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
