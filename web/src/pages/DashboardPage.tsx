import { useEffect, useState } from 'preact/hooks';
import { MIN_EVIDENCE, passPercent, type ProgressSummary } from '@so/shared';
import { useApi, useSubject } from '../subject.ts';
import { calcPath } from './calc/client.ts';
import { KIND_PATH } from './ExerciseList.tsx';
import { oralIndexPath, oralPath } from './oral/client.ts';
import { attemptTitle } from './numeric/instance.ts';

function useSummary() {
  const api = useApi();
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    api.progressSummary().then(
      (s) => { if (!cancelled) setSummary(s); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, []);
  return { summary, error };
}

function TodayList({ today }: { today: ProgressSummary['today'] }) {
  const { prefix } = useSubject();
  return (
    <ol class="dash-today">
      {today.map((t) => (
        <li key={t.chapter}>
          <a href={t.link}>{t.chapter}. {t.title}</a>
          <span class="why">{t.reason}</span>
          {t.recentAttempts > 0 && (
            <small class="counts">{t.recentPassed} su {t.recentAttempts} superati{t.recentAttempts < MIN_EVIDENCE && ', pochi tentativi'}</small>
          )}
          {t.due > 0 && <small><a href={`${prefix}/teoria/capitolo/${t.chapter}?ripasso=1`} aria-label={`Ripassa le domande del capitolo ${t.chapter}`}>Ripassa</a></small>}
          <small><a href={t.noteLink} aria-label={`Nota in Obsidian del capitolo ${t.chapter}`}>nota in Obsidian</a></small>
        </li>
      ))}
    </ol>
  );
}

function ExtraDue({ sets }: { sets: ProgressSummary['extraDue'] }) {
  const { prefix } = useSubject();
  return (
    <>
      {sets.map((s) => (
        <p key={s.key}>
          {s.title}: {s.due} {s.due === 1 ? 'domanda' : 'domande'} da ripassare.{' '}
          <a href={`${prefix}/teoria/extra/${encodeURIComponent(s.key)}?ripasso=1`}>Ripassa</a>
        </p>
      ))}
    </>
  );
}

const ORAL_ROWS = 5;

/** Le domande d'orale da ripetere oggi: poche, le altre stanno nella pagina Orale. */
function OralDue({ due }: { due: NonNullable<ProgressSummary['oral']> }) {
  const { prefix } = useSubject();
  if (due.length === 0) return null;
  return (
    <section>
      <h3>Orale: {due.length === 1 ? 'una domanda' : `${due.length} domande`} da ripetere</h3>
      <ul>{due.slice(0, ORAL_ROWS).map((q) => <li key={q.id}><a href={oralPath(prefix, q.id)}>{q.question}</a> <small>capitolo {q.chapter}</small></li>)}</ul>
      {due.length > ORAL_ROWS && <p><a href={oralIndexPath(prefix)}>Vedi tutte</a></p>}
    </section>
  );
}

/** Sulla home: solo «cosa faccio adesso». Se il riepilogo non arriva, la home resta com'è. */
export function TodayBrief() {
  const { summary } = useSummary();
  const { prefix } = useSubject();
  if (!summary) return null;
  const today = summary.today.slice(0, 3);
  // In tutto al massimo 3 righe.
  const extra = summary.extraDue.slice(0, 3 - today.length);
  if (today.length + extra.length === 0) return null;
  return (
    <section>
      <h2>Cosa ripassare oggi</h2>
      {today.length > 0 && <TodayList today={today} />}
      <ExtraDue sets={extra} />
      <p><a href={`${prefix}/dashboard`}>Tutti i tuoi progressi</a></p>
    </section>
  );
}

/** `/dashboard`: dove sono debole e cosa faccio adesso. */
export function DashboardPage() {
  const { summary, error } = useSummary();
  const { id, prefix } = useSubject();
  if (error) return <p class="error" role="alert">{error}</p>;
  if (!summary) return <p>Caricamento…</p>;
  // Anche le risposte extra, che nei capitoli non contano.
  const started = summary.byKind.some((k) => k.attempts > 0);
  const unproven = summary.byChapter.filter((c) => c.attempts < MIN_EVIDENCE).length;
  return (
    <>
      <h1>Come stai andando</h1>
      {!started && <p>Non hai ancora fatto tentativi. Comincia da qui sotto: bastano i primi per vedere dove vai bene e dove no.</p>}
      <h2>Cosa ripassare oggi</h2>
      {summary.today.length > 0 && <TodayList today={summary.today} />}
      {summary.today.length === 0 && summary.extraDue.length === 0 && !summary.oral?.length && (
        <p>Niente in sospeso: in ogni capitolo hai almeno {MIN_EVIDENCE} tentativi, gli ultimi tutti superati, e nessuna domanda da ripassare. {id === 'so' ? 'Prova una simulazione o un esercizio nuovo.' : summary.noQuiz ? 'Prova una tappa nuova.' : 'Prova un quiz o una tappa nuova.'}</p>
      )}
      <ExtraDue sets={summary.extraDue} />
      <OralDue due={summary.oral ?? []} />
      {started && unproven > 0 && (
        <p class="hint">
          Per essere a posto servono almeno {MIN_EVIDENCE} tentativi per capitolo, superati: ne mancano in {unproven} {unproven === 1 ? 'capitolo' : 'capitoli'}.
        </p>
      )}
      {started
        ? <><Chapters rows={summary.byChapter} /><MostFailed rows={summary.mostFailed} /></>
        : <p>Oppure: <a href={`${prefix}/studia`}>segui il percorso di studio</a>{!summary.noQuiz && <>{id === 'so' ? ', ' : ' o '}<a href={`${prefix}/teoria`}>fai un quiz di teoria</a></>}{id === 'so' && <> o <a href="/script">prova uno script</a></>}.</p>}
    </>
  );
}

function Chapters({ rows }: { rows: ProgressSummary['byChapter'] }) {
  const { prefix } = useSubject();
  return (
    <section>
      <h2>Per capitolo</h2>
      <p class="hint">Quota di tentativi superati dall'inizio. «Cosa ripassare oggi» guarda invece gli ultimi 20 di ogni capitolo.</p>
      <ul class="dash-chapters">
        {rows.map((c) => {
          const few = c.attempts < MIN_EVIDENCE;
          const pct = c.attempts === 0 ? 0 : passPercent(c.passed, c.attempts);
          return (
            <li key={c.chapter}>
              <span class="dash-name">
                <a href={`${prefix}/studia/${c.chapter}`}>{c.chapter}. {c.title}</a>
                {c.due > 0 && <small> <a href={`${prefix}/teoria/capitolo/${c.chapter}?ripasso=1`} aria-label={`Ripassa le domande del capitolo ${c.chapter}`}>Ripassa</a></small>}
              </span>
              {c.passRate === null
                ? <><span /><span class="hint">non ancora provato</span></>
                : (
                  <>
                    <div class={few ? 'dash-bar few' : 'dash-bar'} aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                    <span class="dash-value">{pct}% · {c.passed} su {c.attempts}{few && <small>pochi tentativi</small>}</span>
                  </>
                )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** La pagina dell'esercizio: di calcolo, numerico di Sistemi Operativi o di codice. */
function FailedLink({ row: { kind, exerciseId, title } }: { row: ProgressSummary['mostFailed'][number] }) {
  const { prefix } = useSubject();
  if (exerciseId.startsWith('calc:')) return <a href={calcPath(prefix, exerciseId.slice('calc:'.length))}>{title}</a>;
  if (kind === 'numeric') return <a href={`/numerici/${encodeURIComponent(exerciseId.split(':')[0]!)}`}>{attemptTitle(exerciseId)}</a>;
  return <a href={`${prefix}${KIND_PATH[kind]}/${encodeURIComponent(exerciseId)}`}>{title}</a>;
}

function MostFailed({ rows }: { rows: ProgressSummary['mostFailed'] }) {
  return (
    <section>
      <h2>Più sbagliati</h2>
      {rows.length === 0
        ? <p>Nessun esercizio fallito finora (le domande di teoria stanno nel ripasso).</p>
        : (
          <table class="dash-failed">
            <thead><tr><th scope="col">Esercizio</th><th scope="col">Non superati</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.kind}/${r.exerciseId}`}>
                  <td>
                    <FailedLink row={r} />
                    {r.recovered && <small class="recovered">poi superato</small>}
                  </td>
                  <td>{r.fails} su {r.attempts}{r.inExam !== undefined && ` (${r.inExam} in prova)`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </section>
  );
}
