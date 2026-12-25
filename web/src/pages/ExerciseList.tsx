import { useEffect, useState } from 'preact/hooks';
import type { CodeKind, ExerciseSummary } from '@so/shared';
import { useApi, useSubject } from '../subject.ts';
import { examPath } from './exam/client.ts';

export const KIND_PATH: Record<CodeKind, string> = { script: '/script', program: '/c', monitor: '/monitor', r: '/r' };

const FAMILY: Record<string, string> = {
  bash: 'Script bash', grep: 'Filtri con grep', awk: 'Filtri con awk',
  'fork-pipe': 'Processi: fork e pipe', pthread: 'Thread in C (pthread)', 'java-thread': 'Thread in Java',
  monitor: 'Monitor in Java',
};
/** Degli esercizi di un appello che conviene fare intero: si possono aprire lo stesso. */
export const HELD = 'tenuto da parte per la prova finale';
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

  // Per R il server dice già tutto («Esercizi in R non caricati: …»).
  if (error) return <p class="error">{kind !== 'r' && 'Impossibile caricare gli esercizi: '}{error}</p>;
  if (!items) return <p>Caricamento…</p>;
  if (kind === 'r') return <ExamList items={items} href={(id) => `${prefix}${KIND_PATH.r}/${id}`} examHref={(id) => examPath(prefix, id)} />;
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

/** Gli esercizi in R raccolti per appello, dal più vecchio: l'id comincia con la data ("2026-07-06-e1"). */
function ExamList({ items, href, examHref }: { items: ExerciseSummary[]; href(id: string): string; examHref(id: string): string }) {
  if (items.length === 0) return <p>Non ci sono ancora esercizi in R.</p>;
  const exams = new Map<string, ExerciseSummary[]>();
  for (const it of [...items].sort((a, b) => a.id.localeCompare(b.id))) exams.set(it.exam ?? '', [...(exams.get(it.exam ?? '') ?? []), it]);
  return (
    <div class="exercise-list">
      <h1>Esercizi in R</h1>
      {[...exams].map(([exam, group]) => (
        <section key={exam}>
          <h2>{exam}</h2>
          <ul>
            {group.map((it) => (
              <li key={it.id}>
                {slotOf(it.id) && <strong>{slotOf(it.id)} · </strong>}
                <a href={href(it.id)}>{it.title}</a>
                {it.passed && <span class="badge">✓ superato</span>}
                {it.held && <span class="badge">{HELD}</span>}
                {it.inExam && <a class="badge" href={examHref(it.inExam.id)}>in prova: {it.inExam.passed ? 'superato' : 'non superato'}</a>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** "E1" … "E4": il posto dell'esercizio nell'appello. */
export const slotOf = (id: string): string | null => /-(e\d)$/.exec(id)?.[1]!.toUpperCase() ?? null;
