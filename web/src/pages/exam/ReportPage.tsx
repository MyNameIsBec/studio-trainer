/** Il resoconto di una prova: esiti, che cosa manca, commenti a confronto, che cosa ripassare. Nessun voto. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, minutesUsed, sectionName, type GradeReport, type RExamReport, type RExamView, type RGradedExercise, type RSlot, type SolutionView } from '@so/shared';
import { FollowUp } from '../../components/FollowUp.tsx';
import { GradeReportView } from '../../components/GradeReportView.tsx';
import { Markdown } from '../../components/Markdown.tsx';
import { NoteText } from '../../components/NoteText.tsx';
import { useApi, useSubject } from '../../subject.ts';
import { KIND_PATH } from '../ExerciseList.tsx';
import { duration, examApi, examIndexPath, reason } from './client.ts';
import { RedoList } from './RedoList.tsx';

const dateTime = (iso: string): string => new Date(iso).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short' });

const outcomeText = ({ report, blank }: RGradedExercise): string =>
  (report.infrastructure ? 'Non corretto' : blank ? 'Non svolto' : report.outcome === 'pass' ? 'Superato' : 'Non superato');

/** Di un esercizio non svolto lo scheletro «arriva in fondo»: non è un controllo giusto. */
const right = ({ report, blank }: RGradedExercise): number => (blank ? 0 : report.checks.filter((c) => c.passed).length);

const missingObjects = ({ checks }: GradeReport): string[] => [...new Set(checks.flatMap((c) => c.missing ?? []))];

export function ReportPage({ report, onChange }: { report: RExamReport; onChange(v: RExamView): void }) {
  const { prefix } = useSubject();
  const { spec, submittedAt, exercises, review, redo } = report;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const ungraded = exercises.filter((e) => e.report.infrastructure);
  const graded = exercises.filter((e) => !e.report.infrastructure);
  const used = minutesUsed(spec.startedAt, submittedAt);
  const over = used - spec.durationMin;
  return (
    <article class="simulation-report r-page r-exam">
      <h1 ref={title} tabIndex={-1}>{spec.label}: resoconto</h1>
      <p>
        Consegnata il {dateTime(submittedAt)}. Tempo usato: {duration(used)} su {duration(spec.durationMin)}
        {over > 0 && `, ${duration(over)} oltre la durata scelta`}.
      </p>
      <p class="total">Esercizi superati: {graded.filter((e) => e.report.outcome === 'pass').length} su {graded.length}</p>
      <p class="hint">
        Non è un voto in trentesimi: l’app non sa quanti punti dà il docente a ogni esercizio e non giudica i commenti, che all’esame contano.
      </p>
      <div class="table-scroll">
        <table class="scores">
          <thead><tr><th scope="col">Esercizio</th><th scope="col">Esito</th><th scope="col">Controlli giusti</th></tr></thead>
          <tbody>
            {exercises.map((e) => (
              <tr key={e.slot}>
                <th scope="row"><a href={`#${e.slot}`}>{e.slot}</a></th>
                <td>{outcomeText(e)}</td>
                <td>{e.report.infrastructure ? '–' : `${right(e)} su ${e.report.checks.length}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ungraded.length > 0 && <Retry examId={spec.id} slots={ungraded.map((e) => e.slot)} onChange={onChange} />}
      {redo.length > 0 && <RedoList redo={redo} />}
      {review.length > 0 && (
        <section>
          <h2>Capitoli da ripassare</h2>
          <ul>
            {review.map(({ chapter, title: name, sections }) => (
              <li key={chapter}>
                <a href={`${prefix}/studia/${chapter}`}>{chapter}. {name}</a>
                {sections.length > 0 && ': '}
                {sections.map((s, i) => (
                  <span key={s.sezione}>
                    {i > 0 && ', '}
                    <a href={lessonPath(s.chapter, s.sezione, true, prefix)}>{sectionName(s)}{s.title !== null && ` ${s.title}`}</a>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      {exercises.map((e) => <GradedExercise key={e.slot} exercise={e} mixed={spec.kind === 'mista'} />)}
      <p><a href={examIndexPath(prefix)}>Torna alle prove</a></p>
    </article>
  );
}

function Retry({ examId, slots, onChange }: { examId: string; slots: RSlot[]; onChange(v: RExamView): void }) {
  const { prefix } = useSubject();
  const [busy, setBusy] = useState<RSlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const retry = async (slot: RSlot) => {
    setBusy(slot); setError(null);
    try {
      const view = await examApi.grade(prefix, examId, slot);
      onChange(view);
      if (view.state === 'consegnata' && view.exercises.find((e) => e.slot === slot)?.report.infrastructure) setError(`${slot}: il problema c’è ancora.`);
    } catch (e) {
      setError(`Correzione non riuscita: ${reason(e)}.`);
    } finally { setBusy(null); }
  };
  return (
    <div class="warnings">
      <strong>Non corretto: {slots.join(', ')}</strong>
      <p>Un problema del computer ha impedito la correzione. Non dipende dal tuo codice, che è salvo, e non conta come tentativo.</p>
      <div class="actions">
        {slots.map((slot) => (
          <button key={slot} type="button" disabled={busy !== null} onClick={() => retry(slot)}>{busy === slot ? 'Correzione in corso…' : `Riprova la correzione di ${slot}`}</button>
        ))}
      </div>
      {error && <p class="error" role="alert">{error}</p>}
    </div>
  );
}

function GradedExercise({ exercise, mixed }: { exercise: RGradedExercise; mixed: boolean }) {
  const { slot, id, title, exam, trace, code, blank, report, source } = exercise;
  const { prefix } = useSubject();
  const passed = report.outcome === 'pass';
  const todo = missingObjects(report);
  return (
    <section class="graded-code" id={slot}>
      <h2>{slot}: {title}</h2>
      {mixed && <p class="hint">{exam}</p>}
      {report.infrastructure
        ? <p class="warnings">Non corretto per un problema del computer. {report.checks.map((c) => c.message).concat(report.notices).filter(Boolean).join(' ')}</p>
        : blank
          ? (
            <>
              <p><span class="badge fail">Non svolto</span></p>
              {todo.length > 0 && <p class="todo"><strong>Da creare:</strong> {todo.map((name, i) => <span key={name}>{i > 0 && ', '}<code>{name}</code></span>)}</p>}
            </>
          )
          : <GradeReportView report={report} collapsePassed />}
      <details><summary>Traccia</summary><NoteText text={trace} cover={false} /></details>
      <details><summary>Codice consegnato</summary><pre tabIndex={0}>{code || '(vuoto)'}</pre></details>
      {/* Prima le domande: il commento modello ne contiene le risposte. */}
      <FollowUp
        query={{ exercise: id }} title="Domande di interpretazione"
        {...(!passed && { warning: { text: 'Queste domande svelano alcuni risultati dell’esercizio.', button: `Mostra le domande di ${slot}` } })}
      />
      <Compare exercise={exercise} />
      <p class="actions">
        <a href={`${prefix}${KIND_PATH.r}/${encodeURIComponent(id)}`}>Rifai l’esercizio {slot}</a>
        <a href={source.link}>Soluzione svolta in Obsidian: {source.section}</a>
      </p>
    </section>
  );
}

/** Il commento dello studente accanto a quello modello, e la soluzione. Arrivano su richiesta: contengono i risultati. */
function Compare({ exercise: { id, comment, report } }: { exercise: RGradedExercise }) {
  const api = useApi();
  const [solution, setSolution] = useState<SolutionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const show = async () => {
    setBusy(true); setError(null);
    try { setSolution(await api.solution('r', id)); } catch (e) { setError(`Commento modello non disponibile: ${reason(e)}`); } finally { setBusy(false); }
  };
  return (
    <div class="exam-comments">
      <div class="exam-compare">
        <div>
          <h3>Il tuo commento</h3>
          {comment.trim() ? <p class="exam-comment">{comment}</p> : <p class="hint">Nessun commento qui. Se li hai scritti nel codice con #, sono in «Codice consegnato».</p>}
        </div>
        {solution && (
          <div class="r-model">
            <h3>Commento modello</h3>
            <Markdown text={solution.commento ?? 'Questo esercizio non ha un commento modello.'} />
          </div>
        )}
      </div>
      {!solution && (
        <>
          <p class="hint">Il commento modello contiene i risultati{report.outcome === 'pass' ? '.' : ': leggerlo registra «soluzione vista». Se vuoi, prima rifai l’esercizio.'}</p>
          <p><button type="button" disabled={busy} onClick={show}>Confronta con il commento modello</button></p>
        </>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      {solution && (
        <details>
          <summary>Soluzione modello</summary>
          <pre tabIndex={0}>{solution.code}</pre>
          {solution.notes.length > 0 && <ul>{solution.notes.map((n) => <li key={n}><Markdown text={n} /></li>)}</ul>}
          {solution.errata.length > 0 && <div class="errata"><h3>Errata</h3><ul>{solution.errata.map((n) => <li key={n}><Markdown text={n} /></li>)}</ul></div>}
        </details>
      )}
    </div>
  );
}
