import { useEffect, useState } from 'preact/hooks';
import type { ProgressSummary } from '@so/shared';
import { api } from '../api.ts';
import { KIND_PATH } from './ExerciseList.tsx';
import { attemptTitle } from './numeric/instance.ts';

/** Sotto questi tentativi una percentuale dice poco. */
const FEW_ATTEMPTS = 5;

function useSummary() {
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
  return (
    <ol class="dash-today">
      {today.map((t) => (
        <li key={t.chapter}>
          <a href={t.link}>{t.chapter}. {t.title}</a>
          <span class="why">{t.reason}</span>
          {t.recentAttempts > 0 && (
            <small class="counts">{t.recentPassed} su {t.recentAttempts} superati{t.recentAttempts < FEW_ATTEMPTS && ', pochi tentativi'}</small>
          )}
          {t.due > 0 && <small><a href={`/teoria/capitolo/${t.chapter}`}>Quiz</a></small>}
          <small><a href={t.noteLink} aria-label={`Nota in Obsidian del capitolo ${t.chapter}`}>nota in Obsidian</a></small>
        </li>
      ))}
    </ol>
  );
}

/** Sulla home: solo «cosa faccio adesso». Se il riepilogo non arriva, la home resta com'è. */
export function TodayBrief() {
  const { summary } = useSummary();
  if (!summary || summary.today.length === 0) return null;
  return (
    <section>
      <h2>Cosa ripassare oggi</h2>
      <TodayList today={summary.today.slice(0, 3)} />
      <p><a href="/dashboard">Tutti i tuoi progressi</a></p>
    </section>
  );
}

/** `/dashboard`: dove sono debole e cosa faccio adesso. */
export function DashboardPage() {
  const { summary, error } = useSummary();
  if (error) return <p class="error" role="alert">{error}</p>;
  if (!summary) return <p>Caricamento…</p>;
  const started = summary.byChapter.some((c) => c.attempts > 0);
  return (
    <>
      <h1>Come stai andando</h1>
      {!started && <p>Non hai ancora fatto tentativi. Comincia da qui sotto: bastano i primi per vedere dove vai bene e dove no.</p>}
      <h2>Cosa ripassare oggi</h2>
      {summary.today.length > 0
        ? <TodayList today={summary.today} />
        : <p>Niente in sospeso: gli ultimi tentativi sono tutti superati e non hai domande da ripassare. Prova una simulazione o un esercizio nuovo.</p>}
      {started
        ? <><Chapters rows={summary.byChapter} /><MostFailed rows={summary.mostFailed} /></>
        : <p>Oppure: <a href="/studia">segui il percorso di studio</a>, <a href="/teoria">fai un quiz di teoria</a> o <a href="/script">prova uno script</a>.</p>}
    </>
  );
}

function Chapters({ rows }: { rows: ProgressSummary['byChapter'] }) {
  return (
    <section>
      <h2>Per capitolo</h2>
      <p class="hint">Quota di tentativi superati dall'inizio. «Cosa ripassare oggi» guarda invece gli ultimi 20 di ogni capitolo.</p>
      <ul class="dash-chapters">
        {rows.map((c) => {
          const few = c.attempts < FEW_ATTEMPTS;
          const pct = Math.round((c.passRate ?? 0) * 100);
          return (
            <li key={c.chapter}>
              <a class="dash-name" href={`/studia/${c.chapter}`}>{c.chapter}. {c.title}</a>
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
                    {r.kind === 'numeric'
                      ? <a href={`/numerici/${encodeURIComponent(r.exerciseId.split(':')[0]!)}`}>{attemptTitle(r.exerciseId)}</a>
                      : <a href={`${KIND_PATH[r.kind]}/${encodeURIComponent(r.exerciseId)}`}>{r.title}</a>}
                  </td>
                  <td>{r.fails} su {r.attempts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </section>
  );
}
