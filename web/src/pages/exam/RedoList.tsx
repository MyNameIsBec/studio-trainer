import type { RExamRedo } from '@so/shared';
import { useSubject } from '../../subject.ts';
import { KIND_PATH } from '../ExerciseList.tsx';

/** Gli esercizi andati male in prova e non ancora superati: si rifanno uno alla volta, con suggerimenti e correzione. */
export function RedoList({ redo }: { redo: RExamRedo[] }) {
  const { prefix } = useSubject();
  return (
    <section class="exam-redo">
      <h2>Da rifare</h2>
      <p class="hint">Un esercizio esce dall’elenco quando lo superi.</p>
      <ul>
        {redo.map(({ id, slot, title, exam }) => (
          <li key={id}><strong>{slot} · </strong><a href={`${prefix}${KIND_PATH.r}/${encodeURIComponent(id)}`}>{title}</a> <span class="stats">{exam}</span></li>
        ))}
      </ul>
    </section>
  );
}
