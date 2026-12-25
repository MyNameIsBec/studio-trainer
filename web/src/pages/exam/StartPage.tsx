/** `/prove`: gli appelli veri, la prova mista, quella in corso, quelle consegnate e ciò che resta da rifare. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { MAX_DURATION_MIN, MIN_DURATION_MIN, R_EXAM_MIN, R_SLOTS, type RExamOverview } from '@so/shared';
import { MissingPackages } from '../../components/MissingPackages.tsx';
import { useSubject } from '../../subject.ts';
import { duration, examApi, examPath, knownText, reason, type StartExam } from './client.ts';
import { markStarted, removeDrafts } from './draft.ts';
import { RedoList } from './RedoList.tsx';

const dateTime = (iso: string): string => new Date(iso).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short' });

const dayMonth = (key: string): string => new Date(key).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function StartPage() {
  const { id: subject, prefix } = useSubject();
  const { route } = useLocation();
  const [data, setData] = useState<RExamOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(String(R_EXAM_MIN));
  const [busy, setBusy] = useState(false);
  const starting = useRef(false);

  const load = () => examApi.overview(prefix).then(setData, (e) => setError(`Prove non disponibili: ${reason(e)}.`));
  useEffect(() => { void load(); }, []);

  const durationMin = Number(minutes);
  const valid = Number.isInteger(durationMin) && durationMin >= MIN_DURATION_MIN && durationMin <= MAX_DURATION_MIN;
  const start = async (body: StartExam) => {
    if (starting.current) return;
    starting.current = true;
    setBusy(true); setError(null);
    try {
      const { spec } = await examApi.start(prefix, body);
      markStarted(subject, spec.id);
      route(examPath(prefix, spec.id));
    } catch (e) {
      setError(`Prova non avviata: ${reason(e)}.`);
      starting.current = false;
      setBusy(false);
      void load(); // forse ne è partita una da un'altra scheda
    }
  };

  return (
    <div class="simulation-start">
      <h1>Prove</h1>
      <p>Quattro esercizi con R, come all’esame: descrittiva e regressione, probabilità, ANOVA, intervalli e test. Fino alla consegna nessuna correzione e nessun aiuto.</p>
      {error && <p class="error" role="alert">{error} {!data && <button type="button" onClick={() => { setError(null); void load(); }}>Riprova</button>}</p>}
      {!data && !error && <p>Caricamento…</p>}
      {data?.noR && <p class="warnings">R non risponde su questo computer: puoi scrivere e consegnare, ma il codice si potrà eseguire e correggere solo quando R funziona.</p>}
      <MissingPackages names={data?.missingPackages} />
      {data?.open && <OpenCard exam={data.open} onGone={() => void load()} />}
      {data && !data.open && (
        <>
          <div class="exam-duration">
            <label>Durata (minuti) <input
              type="number" min={MIN_DURATION_MIN} max={MAX_DURATION_MIN} value={minutes} aria-describedby="prova-durata" onInput={(e) => setMinutes((e.target as HTMLInputElement).value)}
            /></label>
            <p class="hint" id="prova-durata">
              I testi dei 7 appelli nelle note non indicano la durata. I {R_EXAM_MIN} minuti vengono dal piano di allenamento («Simulazione piena: 3 ore»); la nota «Simulazione d’Esame 2026» indica invece 90 minuti. Il tempo informa e basta: quando finisce puoi continuare.
            </p>
            {!valid && <p class="error">La durata va da {MIN_DURATION_MIN} a {MAX_DURATION_MIN} minuti.</p>}
          </div>
          <div class="mode-cards">
            <section class="mode-card">
              <h2>Prova mista</h2>
              <p>Un E1, un E2, un E3 e un E4 da quattro appelli diversi: prima quelli mai visti, poi gli sbagliati e i visti da più tempo.</p>
              <p class="hint">{data.mixed ? knownText(data.mixed.history.map((history, i) => ({ slot: R_SLOTS[i]!, history }))) : 'Non disponibile: servono almeno quattro appelli completi.'}</p>
              {data.held.length > 0 && <p class="hint">{data.held.map(dayMonth).join(' e ')} {data.held.length === 1 ? 'resta da parte: usalo come prova finale.' : 'restano da parte: usali come prove finali.'}</p>}
              <button type="button" class="primary" aria-label="Inizia: Prova mista" disabled={busy || !valid || !data.mixed} onClick={() => start({ kind: 'mista', durationMin })}>Inizia</button>
            </section>
          </div>
          <section class="past-exams">
            <h2>Appelli del 2026</h2>
            {data.appelli.length === 0 && <p>Non ci sono ancora appelli completi.</p>}
            <div class="mode-cards">
              {data.appelli.map(({ key, label, exercises }) => (
                <section key={key} class="mode-card">
                  <h3>{label}</h3>
                  <p class="hint">{knownText(exercises)}</p>
                  <button type="button" class="primary" aria-label={`Inizia: ${label}`} disabled={busy || !valid} onClick={() => start({ kind: 'appello', key, durationMin })}>Inizia</button>
                </section>
              ))}
            </div>
          </section>
        </>
      )}
      {/* A prova aperta no: porterebbe a suggerimenti e soluzioni. */}
      {data && !data.open && data.redo.length > 0 && <RedoList redo={data.redo} />}
      {data && data.history.length > 0 && (
        <section class="history">
          <h2>Prove consegnate</h2>
          <ul>
            {data.history.map((h) => (
              <li key={h.id}>
                <a href={examPath(prefix, h.id)}>{h.label}, {dateTime(h.submittedAt)}</a>
                <span class="stats">{h.passed} su {h.total} superati{h.pending > 0 && `, ${h.pending} da correggere`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function OpenCard({ exam, onGone }: { exam: NonNullable<RExamOverview['open']>; onGone(): void }) {
  const { id: subject, prefix } = useSubject();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) cancel.current?.focus(); }, [asking]);
  const abandon = async () => {
    try {
      await examApi.abandon(prefix, exam.id);
      removeDrafts(subject, exam.id);
      onGone();
    } catch (e) {
      setError(`Prova non abbandonata: ${reason(e)}.`);
    }
  };
  const left = Math.ceil((Date.parse(exam.startedAt) - Date.now()) / 60_000) + exam.durationMin;
  return (
    <section class="open-simulation">
      <h2>{exam.label} in corso</h2>
      <p>
        Iniziata il {dateTime(exam.startedAt)}. {left > 0 ? `Mancano ${duration(left)}: il tempo scorre anche a pagina chiusa.` : 'Il tempo è finito, ma puoi continuare e consegnare.'}
      </p>
      <div class="actions">
        <a class="button primary" href={examPath(prefix, exam.id)}>Riprendi la prova</a>
        {!asking && <button type="button" onClick={() => setAsking(true)}>Abbandona</button>}
      </div>
      {asking && (
        <div class="confirm" role="alertdialog" aria-label="Abbandonare la prova?">
          <p>La prova e il lavoro svolto vengono cancellati, senza correzione.</p>
          <div class="actions">
            <button type="button" ref={cancel} onClick={() => setAsking(false)}>Annulla</button>
            <button type="button" onClick={abandon}>Sì, abbandona</button>
          </div>
        </div>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      <p class="hint">Per cominciare un’altra prova, consegna o abbandona questa.</p>
    </section>
  );
}
