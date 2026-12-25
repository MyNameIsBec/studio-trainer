/** `<materia>/orale/:id`: allenamento su una domanda. */
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import type { OralView } from '@so/shared';
import { subjectKey, useSubject } from '../../subject.ts';
import { removeKey } from '../../storedDraft.ts';
import { BackToStep } from '../calc/CalcPage.tsx';
import { draftKey, oralApi, oralIndexPath, oralPath, readJson, today, type OralDraft } from './client.ts';
import { OralWork } from './OralWork.tsx';

export interface OralQuestionPageProps {
  id: string;
  /** `?capitolo=`: la domanda dopo è dello stesso capitolo. */
  chapter?: string;
  /** `?tappa=`: la tappa da cui si arriva. */
  step?: string;
}

/** Un esito di ieri non serve più: chi riapre la domanda vuole rispondere di nuovo. */
const isOld = (d: OralDraft): boolean => d.outcome !== undefined && d.day !== today();

export function OralQuestionPage(props: OralQuestionPageProps) {
  return <Question key={props.id} {...props} />;
}

function Question({ id, chapter, step }: OralQuestionPageProps) {
  const { id: subject, prefix } = useSubject();
  const { route } = useLocation();
  const [view, setView] = useState<OralView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    let alive = true;
    oralApi.view(prefix, id).then((v) => { if (alive) setView(v); }, (e: Error) => { if (alive) setError(`Domanda non caricata: ${e.message}`); });
    return () => { alive = false; };
  }, []);

  const only = /^\d+$/.test(chapter ?? '') ? Number(chapter) : undefined;
  const again = () => { removeKey(subjectKey(subject, draftKey(id))); setDone(false); setRound(round + 1); document.documentElement.scrollIntoView?.(); };
  const next = () => {
    setError(null);
    oralApi.next(prefix, only, id).then((q) => {
      // Unica domanda del capitolo: torna la stessa.
      if (q.id === id) again();
      else {
        removeFinished(subjectKey(subject, draftKey(q.id)));
        route(oralPath(prefix, q.id, { chapter: only, step }));
      }
    }, (e: Error) => setError(`Domanda non trovata: ${e.message}`));
  };
  return (
    <article class="oral">
      <p class="progress"><a href={oralIndexPath(prefix)}>Orale</a>{view && ` · capitolo ${view.chapter}`}</p>
      {!view && !error && <p>Caricamento…</p>}
      {view && <OralWork key={round} view={view} storageKey={draftKey(id)} level={1} stale={isOld} onDone={() => setDone(true)} />}
      {error && <p class="error" role="alert">{error}</p>}
      {done && (
        <div class="actions">
          <button type="button" class="primary" onClick={next}>Un’altra domanda</button>
          <button type="button" onClick={again}>Rispondi di nuovo</button>
        </div>
      )}
      {step && <BackToStep prefix={prefix} step={step} />}
    </article>
  );
}

/** Chi chiede un'altra domanda vuole rispondere: un esito già registrato oggi non va mostrato al suo posto. */
function removeFinished(key: string): void {
  if (readJson<OralDraft>(key)?.outcome) removeKey(key);
}
