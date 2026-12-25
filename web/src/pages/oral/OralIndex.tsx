/** `<materia>/orale`: la prova, l'allenamento e l'elenco delle domande. */
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import type { OralSummary } from '@so/shared';
import { subjectKey, useSubject } from '../../subject.ts';
import { draftKey, dropSeen, EXAM_KEY, isPending, oralApi, oralExamPath, oralPath, readJson } from './client.ts';
import type { ExamState } from './OralExam.tsx';
import { NOT_LISTENING, OUTSIDE, RULE } from './OralWork.tsx';

export function OralIndex() {
  const { id: subject, prefix, chapters } = useSubject();
  const { route } = useLocation();
  const [list, setList] = useState<OralSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    oralApi.list(prefix).then((l) => { if (alive) setList(l); }, (e: Error) => { if (alive) setError(`Domande non caricate: ${e.message}`); });
    return () => { alive = false; };
  }, []);

  const random = (chapter?: number) => {
    setError(null);
    oralApi.next(prefix, chapter).then((q) => {
      dropSeen(subjectKey(subject, draftKey(q.id)));
      route(oralPath(prefix, q.id, { chapter }));
    }, (e: Error) => setError(`Domanda non trovata: ${e.message}`));
  };
  const exam = readJson<ExamState>(subjectKey(subject, EXAM_KEY));
  const due = list?.filter((q) => q.due) ?? [];
  const item = (q: OralSummary) => (
    <li key={q.id}>
      <a href={oralPath(prefix, q.id)}>{q.question}</a>
      {q.status !== 'mai' && <span class="badge">{q.status === 'bene' ? 'andata bene' : 'da ripetere'}</span>}
      {isPending(subjectKey(subject, draftKey(q.id))) && <span class="badge">a metà</span>}
      {q.outside && <span class="badge">{OUTSIDE[q.outside]}</span>}
    </li>
  );
  return (
    <div class="oral exercise-list">
      <h1>Orale</h1>
      <p>Allenati a rispondere a voce, come davanti al docente. {NOT_LISTENING}</p>
      {error && <p class="error" role="alert">{error}</p>}
      <section>
        <h2>Prova</h2>
        <p>Un esercizio di calcolo e tre domande di capitoli diversi. Escono più spesso i capitoli deboli e le domande che non fai da tempo. Il cronometro informa e non interrompe.</p>
        <p><a class="primary" href={oralExamPath(prefix)}>{!exam ? 'Fai una prova' : exam.finished ? 'Rivedi l’ultima prova o fanne un’altra' : 'Riprendi la prova'}</a></p>
      </section>
      <section>
        <h2>Allenamento</h2>
        <p>Una domanda alla volta: rispondi, confronti la tua risposta con i punti chiave e spunti quelli che hai detto. {RULE} Altrimenti torna il giorno dopo.</p>
        <p><button type="button" disabled={!list?.length} onClick={() => random()}>Una domanda a caso</button></p>
      </section>
      {!list && !error && <p>Caricamento…</p>}
      {list?.length === 0 && <p>Non ci sono ancora domande d’orale.</p>}
      {due.length > 0 && <section><h2>Da ripetere oggi</h2><ul>{due.map(item)}</ul></section>}
      {chapters.map(({ n, title }) => {
        const mine = list?.filter((q) => q.chapter === n && !q.due) ?? [];
        const all = list?.filter((q) => q.chapter === n).length ?? 0;
        if (all === 0) return null;
        return (
          <section key={n}>
            <h2>Capitolo {n}. {title}</h2>
            <p><button type="button" aria-label={`Una domanda a caso dal capitolo ${n}`} onClick={() => random(n)}>Una a caso di questo capitolo</button></p>
            {mine.length > 0 && <ul>{mine.map(item)}</ul>}
          </section>
        );
      })}
    </div>
  );
}
