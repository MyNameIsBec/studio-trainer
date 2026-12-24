import { useEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, resumeStep, type ChapterPath, type LessonStatus, type PathStep } from '@so/shared';
import { useApi, useSubject } from '../subject.ts';

const STATUS: Record<LessonStatus, { icon: string; label: string }> = {
  'da-fare': { icon: '○', label: 'da fare' }, iniziata: { icon: '◐', label: 'iniziata' }, fatta: { icon: '✓', label: 'fatta' },
};

/** Che cosa c'è in una tappa: domande ed esercizi solo se la materia ne ha già. */
function stepParts(paths: ChapterPath[]): string {
  const steps = paths.flatMap((p) => p.steps);
  const text = 'il testo con i termini coperti';
  const practice = steps.some((s) => s.practice > 0) ? 'quando hai letto tutto quello che serve, un esercizio' : null;
  if (!steps.some((s) => s.questions > 0)) return `Ogni tappa: ${text}${practice ? ` e, ${practice}` : ''}.`;
  return `Ogni tappa: una domanda prima di leggere, ${text}${practice ? `, la verifica e, ${practice}` : ' e la verifica'}.`;
}

/** `/studia`: tutti i capitoli della materia; `/studia/:chapter`: uno solo. */
export function StudyIndexPage({ chapter }: { chapter?: string }) {
  const api = useApi();
  const { prefix } = useSubject();
  const [paths, setPaths] = useState<ChapterPath[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resumeLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    let cancelled = false;
    api.studyPaths().then(
      (p) => { if (!cancelled) setPaths(p); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, []);
  // Invio basta per continuare.
  useEffect(() => { resumeLink.current?.focus({ preventScroll: true }); }, [paths]);

  if (error) return <p class="error" role="alert">{error}</p>;
  if (!paths) return <p>Caricamento…</p>;
  const shown = chapter === undefined ? paths : paths.filter((p) => String(p.chapter) === chapter);
  if (shown.length === 0) return <p>Questo capitolo non esiste. <a href={`${prefix}/studia`}>Tutti i capitoli</a></p>;
  const resume = resumeStep(shown);
  const begun = shown.some((p) => p.steps.some((s) => s.status === 'fatta')) || resume?.step.status === 'iniziata';

  return (
    <div class="study-index">
      <h1>Studia</h1>
      <p class="hint">{stepParts(paths)}</p>
      {resume
        ? (
          <p>
            <a class="primary" ref={resumeLink} href={lessonPath(resume.chapter, resume.step.sezione, false, prefix)}>
              {begun ? 'Riprendi da dove eri' : 'Comincia'}: {stepName(resume.step)}
            </a>
          </p>
        )
        : begun && <p>{chapter === undefined ? 'Percorso completato' : 'Capitolo completato'}: le tappe si possono rifare.</p>}
      {shown.map((p) => <Chapter key={p.chapter} path={p} open={chapter !== undefined || p.chapter === resume?.chapter} />)}
      {chapter !== undefined && <p><a href={`${prefix}/studia`}>Tutti i capitoli</a></p>}
    </div>
  );
}

const stepName = ({ sezione, title }: PathStep): string =>
  (/^\d/.test(sezione) ? `${sezione} ${title}` : sezione.startsWith('lab.') ? `Laboratorio ${sezione.slice(4)}: ${title}` : title);
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

function Chapter({ path, open }: { path: ChapterPath; open: boolean }) {
  const { prefix } = useSubject();
  const name = `${path.chapter}. ${path.title}`;
  if (path.problem !== undefined && path.steps.length === 0) return <div class="chapter"><strong>{name}</strong><p class="error">{path.problem}</p></div>;
  const required = path.steps.filter((s) => !s.optional);
  const done = required.filter((s) => s.status === 'fatta').length;
  const left = required.filter((s) => s.status !== 'fatta').reduce((n, s) => n + s.minutes, 0);
  return (
    <details class="chapter" open={open}>
      <summary>
        <strong>{name}</strong>
        <progress max={required.length} value={done} aria-label={`Avanzamento del capitolo ${path.chapter}`} />
        <small class="stats">{done} di {required.length}{left > 0 && ` · circa ${left} min`}</small>
      </summary>
      {path.problem !== undefined && <p class="error">{path.problem}</p>}
      <ul>
        {path.steps.map((s) => (
          <li key={s.sezione} class={s.status}>
            <span class="status" role="img" aria-label={STATUS[s.status].label}>{STATUS[s.status].icon}</span>
            <a href={lessonPath(path.chapter, s.sezione, false, prefix)}>{stepName(s)}</a>
            <small class="stats">
              {[`${s.minutes} min`, s.questions > 0 && count(s.questions, 'domanda', 'domande'), s.practice > 0 && count(s.practice, 'esercizio', 'esercizi'),
                s.optional && 'facoltativi'].filter(Boolean).join(' · ')}
            </small>
          </li>
        ))}
      </ul>
    </details>
  );
}
