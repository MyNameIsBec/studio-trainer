import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import {
  EXAM_MODES, MAX_DURATION_MIN, MIN_DURATION_MIN, PAST_EXAMS, THEORY_BLOCK_SIZE, examTitle,
  type ExamMode, type ExamModeSpec, type PastExam, type ProgramSlot, type SimulationOverview,
} from '@so/shared';
import { api } from '../../api.ts';
import { dateTime, reason } from './common.ts';
import { EMPTY, removeDraft, writeDraft } from './draft.ts';

const PROGRAM_TEXT: Record<ProgramSlot, string> = {
  'fork-pipe': '1 esercizio C con processi (fork e pipe)',
  'pthread-tf': '1 thread function in C (pthread)',
  'c-any': '1 esercizio C (fork/pipe o pthread)',
};

const MONITOR_WITH_QUESTIONS = '1 monitor Java, con domande su deadlock e posticipazione indefinita';

const composition = (m: ExamModeSpec): string[] => [
  ...(m.script ? ['1 script bash'] : []),
  ...m.programs.map((p) => PROGRAM_TEXT[p]),
  ...(m.monitor ? [MONITOR_WITH_QUESTIONS] : []),
  `${m.theoryBlocks} ${m.theoryBlocks === 1 ? 'domanda' : 'domande'} di teoria, ${m.theoryBlocks === 1 ? 'da' : 'ognuna da'} ${THEORY_BLOCK_SIZE} quesiti a scelta multipla`
    + (m.maxTopicChapter < 13 ? ` (capitoli 1–${m.maxTopicChapter})` : ''),
];

/** Le parti che quella prova ha davvero; ciò che la modalità prevede e la fonte non ha è detto, non inventato. */
function pastParts(e: PastExam, followUp: boolean): string[] {
  const m = EXAM_MODES[e.mode];
  const programs = e.programs.length;
  const blocks = e.topics.length;
  return [
    ...(e.script ? ['1 script bash'] : m.script ? ['Script bash: manca nella fonte'] : []),
    ...(programs > 0 ? [`${programs} ${programs === 1 ? 'esercizio' : 'esercizi'} C`] : []),
    ...(programs < m.programs.length ? ['Esercizio C: manca nella fonte'] : []),
    ...(e.monitor ? [followUp ? MONITOR_WITH_QUESTIONS : '1 monitor Java'] : m.monitor ? ['Monitor Java: manca nella fonte'] : []),
    `${blocks} ${blocks === 1 ? 'domanda' : 'domande'} di teoria, ${blocks === 1 ? 'da' : 'ognuna da'} ${THEORY_BLOCK_SIZE} quesiti a scelta multipla`,
  ];
}

type StartBody = Parameters<typeof api.startSimulation>[0];

export function StartPage() {
  const { route } = useLocation();
  const [data, setData] = useState<SimulationOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const starting = useRef(false);

  const load = () => {
    api.simulations().then((d) => { setData(d); setError(null); }, (e) => setError(`Simulazioni non disponibili: ${reason(e)}`));
  };
  useEffect(load, []);
  const grading = data?.open.some((s) => s.grading) ?? false;
  useEffect(() => {
    if (!grading) return;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [grading]);

  const start = async (body: StartBody) => {
    if (starting.current) return;
    starting.current = true;
    setBusy(true); setError(null);
    try {
      const { spec } = await api.startSimulation(body);
      writeDraft(spec.id, EMPTY); // segna che la prova si svolge in questo browser
      route(`/simulazione/${spec.id}`);
    } catch (e) {
      setError(`Prova non avviata: ${reason(e)}`);
      starting.current = false;
      setBusy(false);
    }
  };

  return (
    <div class="simulation-start">
      <h1>Simulazione d’esame</h1>
      <p>Come all’esame: tempo limitato e nessun esito fino alla consegna. Allo scadere la prova si consegna da sola.</p>
      {error && <p class="error" role="alert">{error} {!data && <button type="button" onClick={load}>Riprova</button>}</p>}
      {!data && !error && <p>Caricamento…</p>}
      {data?.open.map((s) => <OpenSimulation key={s.id} sim={s} onGone={load} />)}
      {data?.last && (
        <p><a href={`/simulazione/${data.last.id}`}>Report dell’ultima prova: {examTitle(data.last)}, {dateTime(data.last.submittedAt)}</a></p>
      )}
      {data && (data.open.length > 0
        ? !grading && <p class="hint">Per iniziare un’altra prova, consegna o abbandona quella in corso.</p>
        : (
          <div class="mode-cards">
            {Object.values(EXAM_MODES).map((m) => (
              <ModeCard key={m.mode} spec={m} missing={data.modes.find((x) => x.mode === m.mode)?.missing ?? []} busy={busy} onStart={start} />
            ))}
          </div>
        ))}
      {data && data.open.length === 0 && <PastExams exams={data.pastExams ?? []} busy={busy} onStart={start} />}
      {data && (data.history ?? []).length > 0 && <History entries={data.history} />}
    </div>
  );
}

function PastExams({ exams, busy, onStart }: { exams: SimulationOverview['pastExams']; busy: boolean; onStart(b: StartBody): void }) {
  if (exams.length === 0) return null;
  return (
    <section class="past-exams">
      <h2>Esami veri</h2>
      <p class="hint">Gli esercizi di quella prova, con la durata ufficiale. La teoria, che all’esame è a risposta aperta, qui è a scelta multipla sugli argomenti usciti. L’ordine delle parti è quello dell’app, non quello del foglio d’esame.</p>
      <div class="mode-cards">
        {PAST_EXAMS.flatMap((e) => {
          const state = exams.find((x) => x.key === e.key);
          if (!state) return [];
          return [(
            <section key={e.key} class="mode-card">
              <h3>{e.label}</h3>
              <p class="hint">{EXAM_MODES[e.mode].durationMin} minuti</p>
              {e.note && <p class="hint">{e.note}</p>}
              <ul>{pastParts(e, state.followUp).map((c) => <li key={c}>{c}</li>)}</ul>
              {state.missing.length > 0 && <p class="error">Non ancora disponibile: {state.missing.join('; ')}.</p>}
              <button
                type="button" class="primary" aria-label={`Inizia: ${e.label}`} disabled={busy || state.missing.length > 0}
                onClick={() => onStart({ pastExam: e.key })}
              >Inizia</button>
            </section>
          )];
        })}
      </div>
    </section>
  );
}

function History({ entries }: { entries: SimulationOverview['history'] }) {
  return (
    <section class="history">
      <h2>Prove consegnate</h2>
      <ul>
        {entries.map((h) => (
          <li key={h.id}>
            <a href={`/simulazione/${encodeURIComponent(h.id)}`}>{h.label}, {dateTime(h.submittedAt)}</a>
            <span class="stats">{h.passed} su {h.total}{h.ungraded > 0 && `, ${h.ungraded} ${h.ungraded === 1 ? 'non corretto' : 'non corretti'}`}</span>
            {(h.passed < h.total || h.ungraded > 0) && <a href={`/ripasso/${encodeURIComponent(h.id)}`}>Ripassa gli errori</a>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ModeCard({ spec, missing, busy, onStart }: {
  spec: ExamModeSpec; missing: string[]; busy: boolean; onStart(b: StartBody): void;
}) {
  const [duration, setDuration] = useState(String(spec.durationMin));
  const [withC, setWithC] = useState(false);
  const [withScheduling, setWithScheduling] = useState(false);
  const minutes = Number(duration);
  const valid = Number.isInteger(minutes) && minutes >= MIN_DURATION_MIN && minutes <= MAX_DURATION_MIN;
  return (
    <section class="mode-card">
      <h2>{spec.label}</h2>
      <p class="hint">{spec.durationMin} minuti</p>
      <ul>{composition(spec).map((c) => <li key={c}>{c}</li>)}</ul>
      {spec.mode === 'finale' && (
        <label class="check-line">
          <input type="checkbox" checked={withC} onChange={(e) => setWithC((e.target as HTMLInputElement).checked)} />
          <span>Includi un esercizio C fork/pipe (come al terzo appello 2026)</span>
        </label>
      )}
      {spec.mode !== 'itinere' && (
        <label class="check-line">
          <input type="checkbox" checked={withScheduling} onChange={(e) => setWithScheduling((e.target as HTMLInputElement).checked)} />
          <span>Aggiungi un esercizio di scheduling (non presente negli esami reali)</span>
        </label>
      )}
      {withScheduling && <p>La durata non cambia da sola: se vuoi più tempo, aumentala qui sotto.</p>}
      <label>Durata (minuti) <input
        type="number" min={MIN_DURATION_MIN} max={MAX_DURATION_MIN} value={duration} onInput={(e) => setDuration((e.target as HTMLInputElement).value)}
      /></label>
      {!valid && <p class="error">La durata va da {MIN_DURATION_MIN} a {MAX_DURATION_MIN} minuti.</p>}
      {missing.length > 0 && <p class="error">Non ancora disponibile, mancano dei contenuti: {missing.join('; ')}.</p>}
      <button
        type="button" class="primary" aria-label={`Inizia: ${spec.label}`} disabled={busy || !valid || missing.length > 0}
        onClick={() => onStart({ mode: spec.mode, durationMin: minutes, ...(withC && { withC }), ...(withScheduling && { withScheduling }) })}
      >{busy ? 'Avvio…' : 'Inizia'}</button>
    </section>
  );
}

function OpenSimulation({ sim, onGone }: { sim: SimulationOverview['open'][number]; onGone(): void }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = Date.parse(sim.deadline) <= Date.now();
  const abandon = async () => {
    try {
      await api.abandonSimulation(sim.id);
      removeDraft(sim.id);
      onGone();
    } catch (e) {
      setError(`Prova non abbandonata: ${reason(e)}`);
    }
  };
  if (sim.grading) {
    return (
      <section class="open-simulation" role="status">
        <h2>{examTitle(sim)}: in correzione</h2>
        <p>La prova è stata consegnata. La correzione può durare un paio di minuti: il report comparirà qui.</p>
      </section>
    );
  }
  return (
    <section class="open-simulation">
      <h2>{examTitle(sim)} in corso</h2>
      <p>Iniziata il {dateTime(sim.startedAt)}. {expired ? 'Il tempo è scaduto: riaprendola viene consegnata con il lavoro salvato.' : `Scade il ${dateTime(sim.deadline)}: il tempo continua a scorrere.`}</p>
      <div class="actions">
        <a class="button primary" href={`/simulazione/${sim.id}`}>Riprendi la prova in corso</a>
        {!asking && <button type="button" onClick={() => setAsking(true)}>Abbandona</button>}
      </div>
      {asking && (
        <div class="confirm" role="alertdialog" aria-label="Abbandonare la prova?">
          <p>La prova e il lavoro svolto vengono cancellati, senza correzione.</p>
          <div class="actions">
            <button type="button" onClick={() => setAsking(false)}>Annulla</button>
            <button type="button" onClick={abandon}>Sì, abbandona</button>
          </div>
        </div>
      )}
      {error && <p class="error" role="alert">{error}</p>}
    </section>
  );
}
