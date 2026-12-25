/** `/`: le materie. `/statistica` e `/fisica`: la pagina iniziale di una materia. */
import { useCallback, useEffect, useState } from 'preact/hooks';
import { lessonPath, SUBJECTS, type SubjectOverview, type SubjectProfile } from '@so/shared';
import { listSubjects } from '../api.ts';
import { Today } from '../components/Today.tsx';
import { useSubject } from '../subject.ts';
import { calcIndexPath } from './calc/client.ts';
import { examIndexPath } from './exam/client.ts';
import { KIND_PATH } from './ExerciseList.tsx';
import { oralIndexPath } from './oral/client.ts';

function useOverviews() {
  const [overviews, setOverviews] = useState<SubjectOverview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let cancelled = false;
    listSubjects().then(
      (o) => { if (!cancelled) setOverviews(o); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, [version]);
  return { overviews, error, reload };
}

const DATE = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** I progressi della materia non si aprono: il server dice quale file e che cosa farne. */
export const Unavailable = ({ reason }: { reason: string }) => <p class="error unavailable" role="alert"><strong>Non disponibile.</strong> {reason}</p>;

function Progress({ subject, overview }: { subject: SubjectProfile; overview: SubjectOverview }) {
  const { steps, resume, started, examDate, missing, unavailable } = overview;
  if (unavailable !== undefined) return <Unavailable reason={unavailable} />;
  return (
    <>
      {examDate && <p>Esame: {DATE.format(new Date(examDate))}</p>}
      {steps.total > 0 && (
        <p>
          <progress max={steps.total} value={steps.done} aria-label={`Avanzamento di ${subject.label}`} />{' '}
          {steps.done} {steps.done === 1 ? 'tappa fatta' : 'tappe fatte'} su {steps.total}
        </p>
      )}
      {resume && (
        <p>
          <a class="primary" href={lessonPath(resume.chapter, resume.sezione, false, subject.prefix)}>{started ? 'Continua' : 'Comincia'}: {resume.title}</a>
        </p>
      )}
      {!resume && steps.total > 0 && <p>Percorso completato: le tappe si possono rifare.</p>}
      {missing.length > 0 && <ul class="hint">{missing.map((m) => <li key={m}>{m}</li>)}</ul>}
    </>
  );
}

export function SubjectsHome() {
  const { overviews, error, reload } = useOverviews();
  return (
    <>
      <h1>Che cosa studi oggi?</h1>
      <Today onSaved={reload} />
      {error && <p class="error" role="alert">Avanzamento non disponibile: {error}</p>}
      {Object.values(SUBJECTS).map((subject) => {
        const overview = overviews?.find((o) => o.id === subject.id);
        return (
          <section key={subject.id} aria-labelledby={`materia-${subject.id}`}>
            <h2 id={`materia-${subject.id}`}><a href={subject.home}>{subject.label}</a></h2>
            {subject.id === 'so' && <p class="hint">I progressi dell'app Sistemi Operativi non sono qui.</p>}
            {overview && <Progress subject={subject} overview={overview} />}
          </section>
        );
      })}
    </>
  );
}

/** La pagina iniziale di una materia nuova: ciò che c'è già, e che cosa manca. */
export function SubjectHome() {
  const subject = useSubject();
  const { overviews, error, reload } = useOverviews();
  const overview = overviews?.find((o) => o.id === subject.id);
  // Solo ciò che c'è già.
  const parts = [...(overview?.questions ? ['domanda', 'testo', 'verifica'] : ['testo']), ...(overview?.exercises ? ['esercizio'] : [])];
  return (
    <>
      <h1>{subject.label}</h1>
      {subject.id !== 'so' && <Today only={subject.id} onSaved={reload} />}
      {error && <p class="error" role="alert">{error}</p>}
      {overview && <Progress subject={subject} overview={overview} />}
      <h2>Studia</h2>
      <p>Studia le note una tappa alla volta{parts.length > 1 && `: ${parts.join(', ')}`}.</p>
      <ul>
        <li><a href={`${subject.prefix}/studia`}>Vai al percorso</a></li>
        {overview?.questions && <li><a href={`${subject.prefix}/teoria`}>Quiz di teoria per capitolo</a></li>}
        {overview?.r && <li><a href={`${subject.prefix}${KIND_PATH.r}`}>Esercizi in R</a></li>}
        {overview?.r && <li><a href={examIndexPath(subject.prefix)}>Prove d’esame</a></li>}
        {overview?.calc && <li><a href={calcIndexPath(subject.prefix)}>Esercizi di calcolo</a></li>}
        {overview?.oral && <li><a href={oralIndexPath(subject.prefix)}>Allenati all’orale</a></li>}
        <li><a href={`${subject.prefix}/dashboard`}>I tuoi progressi</a></li>
      </ul>
    </>
  );
}
