import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, nextStep, promemoriaFor, sectionName, type CodeExerciseView, type CodeKind, type GradeReport, type PathPosition, type SolutionView, type StudyLink } from '@so/shared';
import { CheatSheet } from '../components/CheatSheet.tsx';
import { CodeEditor, type CodeRun, type CodeSelection } from '../components/CodeEditor.tsx';
import { GradeReportView, score } from '../components/GradeReportView.tsx';
import { HintPanel } from '../components/HintPanel.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { NoteText } from '../components/NoteText.tsx';
import { FollowUp } from '../components/FollowUp.tsx';
import { MissingPackages } from '../components/MissingPackages.tsx';
import { RComment } from '../components/RComment.tsx';
import { RRunOutput } from '../components/RRunOutput.tsx';
import { RUN_KEY_HINT, runAnnouncement, runCode, type RunOutput } from '../rRun.ts';
import { canStore, isUnsaved, readSaved, readText, removeKey, writeText } from '../storedDraft.ts';
import { subjectKey, useApi, useSubject } from '../subject.ts';
import { BackToStep } from './calc/CalcPage.tsx';
import { slotOf } from './ExerciseList.tsx';

/** I testi messi da parte da «Ricomincia da capo», il primo è quello che torna con «Annulla». */
function readBackup(key: string): string[] {
  const { text } = readText(key);
  if (text === null) return [];
  try {
    const list = JSON.parse(text) as unknown;
    if (Array.isArray(list) && list.every((t) => typeof t === 'string')) return list as string[];
  } catch {
    // non è un elenco: è comunque testo dello studente
  }
  return [text];
}

/** `false` se il browser non può salvarlo: allora resta la copia di prima. */
function saveBackup(key: string, list: string[]): boolean {
  if (list.length === 0) { removeKey(key); return true; }
  return canStore(key, JSON.stringify(list));
}

/** Sezioni che servono per l'esercizio, come link alle lezioni nell'app. */
function StudyLinks({ intro, links, read = false }: { intro: string; links: StudyLink[]; read?: boolean }) {
  const { prefix } = useSubject();
  if (links.length === 0) return null;
  return (
    <p class="study-links">
      {intro}{' '}
      {links.map(({ chapter, sezione, title }, i) => (
        <span key={`${chapter}/${sezione}`}>
          {i > 0 && ', '}
          <a href={lessonPath(chapter, sezione, read, prefix)}>
            {sectionName({ chapter, sezione })}{title !== null && sezione !== 'approfondimenti' && ` ${title}`}
          </a>
        </span>
      ))}
    </p>
  );
}

/** `formulas`: solo in R. Nelle tracce di Sistemi Operativi `$1` è shell, non l'inizio di una formula. */
const Trace = ({ text, formulas }: { text: string; formulas: boolean }) => (formulas ? <NoteText text={text} cover={false} /> : <Markdown text={text} />);

/** Chi arriva da una lezione ritrova qui la strada: la prossima tappa dopo quella (`step`: "12/12.5"). */
function ContinuePath({ step, primary }: { step: string; primary: boolean }) {
  const api = useApi();
  const { prefix } = useSubject();
  const [next, setNext] = useState<PathPosition | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const [chapter = '', sezione = ''] = step.split('/');
    api.studyPaths().then((paths) => nextStep(paths, Number(chapter), sezione)).catch(() => null)
      .then((n) => { if (!cancelled) { setNext(n); setLoaded(true); } });
    return () => { cancelled = true; };
  }, [step]);
  if (!loaded) return null;
  const cls = primary ? 'primary' : undefined;
  if (!next) return <p><a class={cls} href={`${prefix}/studia`}>Torna al percorso</a></p>;
  const { chapter, step: { sezione, title } } = next;
  return (
    <p>
      <a class={cls} href={lessonPath(chapter, sezione, false, prefix)}>
        Continua il percorso: {sectionName({ chapter, sezione })}{sezione !== 'approfondimenti' && sezione !== 'intro' && ` ${title}`}
      </a>
    </p>
  );
}

/** Le correzioni in corso, per `draftKey`: durano anche se si lascia la pagina. */
const grading = new Map<string, Promise<GradeReport>>();

/** `step`: la tappa ("12/12.5") da cui si è aperto l'esercizio; manca se si arriva dall'elenco. */
export function CodeExercisePage({ kind, id, step }: { kind: CodeKind; id: string; step?: string }) {
  const api = useApi();
  const { id: subject, prefix } = useSubject();
  const r = kind === 'r';
  const draftKey = subjectKey(subject, `draft:${kind}:${id}`);
  const [view, setView] = useState<CodeExerciseView | null>(null);
  const [code, setCode] = useState('');
  const [report, setReport] = useState<GradeReport | null>(null);
  const [busy, setBusy] = useState<'run' | 'grade' | null>(null);
  /** Solo R: l'ultimo «Esegui» e la parte di codice selezionata. */
  const [output, setOutput] = useState<RunOutput | null>(null);
  const [selected, setSelected] = useState<CodeSelection | null>(null);
  /** Solo R: dopo un «Esegui» la correzione in vista è di prima; e ciò che sentono i lettori di schermo. */
  const [stale, setStale] = useState(false);
  const [announce, setAnnounce] = useState('');
  /** Solo R: superato in questa visita. Una correzione successiva andata male non lo toglie. */
  const [passedNow, setPassedNow] = useState(false);
  /** Numero dell'ultima richiesta di esecuzione o correzione: cambiando esercizio quelle in volo non valgono più. */
  const request = useRef(0);
  /** R sta lavorando: a differenza di `busy` vale subito, anche per due tasti premuti prima che la pagina si ridisegni. */
  const working = useRef(false);
  const [solution, setSolution] = useState<SolutionView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  /** I testi sostituiti da «Ricomincia da capo», copia di quello che c'è in `backupKey`. */
  const [backup, setBackup] = useState<string[]>([]);
  const [saved, setSaved] = useState(true);
  const [refused, setRefused] = useState<string | null>(null);
  const backupKey = `${draftKey}:prima`;
  const current = useRef(draftKey);
  current.current = draftKey;
  /** Il testo che questa scheda ha mostrato o scritto per ultimo: l'editor che lo ripete non è lo studente che scrive. */
  const shown = useRef(code);
  shown.current = code;

  useEffect(() => {
    let cancelled = false;
    request.current++;
    working.current = false;
    setStale(false); setAnnounce(''); setPassedNow(false);
    setView(null); setReport(null); setSolution(null); setLoadError(null); setActionError(null); setBusy(null);
    setOutput(null); setSelected(null);
    setSheet(false); setConfirmReset(false); setRefused(null);
    const loading = api.getExercise(kind, id).then(
      (v) => {
        if (cancelled) return;
        const { text, ok } = readText(draftKey);
        setView(v); setCode(text ?? v.starter); setSaved(ok); setBackup(readBackup(backupKey));
      },
      (e: Error) => { if (!cancelled) setLoadError(e.message); },
    );
    // Chi torna durante una correzione ha una scheda di prima dell'esito: arrivato quello, si rilegge. Il codice non si tocca.
    const pending = r ? grading.get(draftKey) : undefined;
    if (pending) {
      Promise.allSettled([loading, pending]).then(() => (cancelled ? null : api.getExercise(kind, id)))
        .then((v) => { if (v && !cancelled) setView(v); }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [draftKey]);

  // Un'altra scheda ha scritto: si segue, a meno che qui ci sia testo non salvato.
  // useLayoutEffect: in ascolto subito, senza finestra dopo la prima lettura.
  useLayoutEffect(() => {
    if (!view || view.id !== id || view.kind !== kind) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === backupKey) setBackup(readBackup(backupKey));
      if (e.key === draftKey && !isUnsaved(draftKey)) setCode(readSaved(draftKey) ?? view.starter);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [view, draftKey]);

  if (loadError) return <p class="error">Errore: {loadError}</p>;
  if (!view) return <p>Caricamento…</p>;

  const edit = (v: string) => { shown.current = v; setCode(v); setRefused(null); setSaved(writeText(draftKey, v)); };
  /**
   * I testi da non perdere, riletti ora perché un'altra scheda può averli cambiati: quello salvato e quello sullo
   * schermo (lo scheletro non conta). Se il salvato è rimasto indietro, viene dopo.
   */
  const texts = (): string[] => {
    const stored = readSaved(draftKey);
    const both = isUnsaved(draftKey) ? [code, stored] : [stored, code];
    return both.filter((t): t is string => t !== null && t !== view.starter);
  };
  const reset = () => {
    setConfirmReset(false);
    const list = [...new Set([...texts(), ...readBackup(backupKey)])];
    if (!saveBackup(backupKey, list)) {
      setRefused('Non riesco a mettere da parte il tuo codice (memoria del browser piena o negata): non ricomincio da capo.');
      return;
    }
    setBackup(list);
    edit(view.starter);
  };
  // Riprende il primo testo messo da parte; quelli che ci sono ora vanno in coda, così si ritrovano tutti a turno.
  const undo = () => {
    const list = readBackup(backupKey);
    const next = list.find((t) => t !== code);
    if (next === undefined) return;
    const keep = [...new Set([...list, ...texts()])].filter((t) => t !== next);
    const isNew = keep.some((t) => !list.includes(t));
    // prima si scrive l'elenco con tutti, poi la bozza, e solo dopo si toglie dall'elenco quello ripreso
    if (isNew && !saveBackup(backupKey, [next, ...keep])) {
      setRefused('Non riesco a mettere da parte il codice di adesso (memoria del browser piena o negata): non lo sostituisco.');
      return;
    }
    edit(next);
    if (!isUnsaved(draftKey)) saveBackup(backupKey, keep);
    setBackup(readBackup(backupKey));
  };
  const run = async () => {
    const n = ++request.current;
    working.current = true;
    setBusy('grade'); setActionError(null); setOutput(null); setAnnounce('');
    try {
      const pending = api.grade(kind, id, code);
      grading.set(draftKey, pending);
      const result = await pending.finally(() => { if (grading.get(draftKey) === pending) grading.delete(draftKey); });
      if (request.current !== n) return;
      setReport(result); setStale(false);
      if (result.outcome === 'pass') setPassedNow(true);
      setAnnounce(result.infrastructure ? 'Correzione non riuscita' : `Correzione finita. ${result.outcome === 'pass' ? 'Superato' : 'Non superato'}: ${score(result)}`);
    } catch (e) {
      if (request.current === n) setActionError(`Correzione non riuscita: ${(e as Error).message}`);
    } finally { if (request.current === n) { setBusy(null); working.current = false; } }
  };
  const execute = async (part: CodeRun | null): Promise<number | undefined> => {
    const n = ++request.current;
    working.current = true;
    setBusy('run'); setActionError(null); setOutput(null); setAnnounce('');
    try {
      const result = await runCode(api, id, code, part);
      if (request.current !== n) return;
      setOutput(result); setStale(true); setAnnounce(runAnnouncement(result));
      return result.view.next;
    } catch (e) {
      if (request.current === n) setActionError(`Esecuzione non riuscita: ${(e as Error).message}`);
    } finally { if (request.current === n) { setBusy(null); working.current = false; } }
  };
  const graded = report && !report.infrastructure;
  const passed = view.passed === true || passedNow;
  const solutionNote = r && (!passed || view.inOpenExam) && report !== null && !solution;
  const showSolution = async () => {
    const key = draftKey;
    try {
      const sol = await api.solution(kind, id);
      if (current.current === key) setSolution(sol);
    } catch (e) {
      if (current.current === key) setActionError(`Soluzione non disponibile: ${(e as Error).message}`);
    }
  };

  return (
    <article class={r ? 'code-exercise r-page' : 'code-exercise'}>
      {/* Di solito la traccia si apre con il suo titolo, a volte più preciso. */}
      {!/^\s*# /.test(view.trace) && <h1>{view.title}</h1>}
      {r && view.exam && <p class="hint">{view.exam}{slotOf(view.id) && `, esercizio ${slotOf(view.id)}`}</p>}
      {view.inOpenExam && <p class="warnings" role="note">Questo esercizio è nella prova in corso. Se leggi un suggerimento, la soluzione o il commento modello, il resoconto lo dirà. Anche «Correggi» è un aiuto: mostra i valori attesi.</p>}
      <MissingPackages names={view.missingPackages} />
      <Trace text={view.trace} formulas={r} />
      <details>
        <summary>Traccia originale</summary>
        <Trace text={view.originalTrace} formulas={r} />
      </details>
      {/* In R la nota di origine è l'esame svolto: la si propone solo a correzione fatta. */}
      {r
        ? graded && <p><a href={view.source.link}>Leggi la soluzione svolta in Obsidian: {view.source.section}</a></p>
        : <p><a href={view.source.link}>Ripassa la nota: {view.source.note} §{view.source.section}</a></p>}
      <StudyLinks intro="Ti serve:" links={view.studyLinks ?? []} />
      <div class="editor-tools">
        {/* Le schede sono solo di Sistemi Operativi. */}
        {subject === 'so' && <button type="button" aria-expanded={sheet} aria-controls="promemoria" onClick={() => setSheet(!sheet)}>Promemoria</button>}
        <button type="button" disabled={code === view.starter} onClick={() => setConfirmReset(true)}>Ricomincia da capo</button>
        {backup.some((t) => t !== code) && (
          <button type="button" onClick={undo}>{code === view.starter ? 'Annulla il ripristino' : 'Scambia con il testo di prima'}</button>
        )}
      </div>
      {confirmReset && (
        <div class="confirm" role="alert">
          <p>Sostituire il tuo codice con lo scheletro iniziale?</p>
          <div class="actions">
            <button type="button" onClick={reset}>Sì, ricomincia</button>
            <button type="button" onClick={() => setConfirmReset(false)}>No, tienilo</button>
          </div>
        </div>
      )}
      {!saved && (
        <p class="error" role="alert">Il browser non sta salvando quello che scrivi (memoria piena o negata): non chiudere la pagina e copia altrove il tuo codice.</p>
      )}
      {refused && <p class="error" role="alert">{refused}</p>}
      <div class={sheet ? 'editor-row with-sheet' : 'editor-row'}>
        <div>
          <CodeEditor
            value={code} language={view.language} onChange={(v) => { if (v !== shown.current) edit(v); }}
            {...(r && { label: 'Codice R', onSelection: setSelected, onRun: (part: CodeRun) => (working.current ? undefined : execute(part)) })}
          />
        </div>
        {sheet && <CheatSheet key={draftKey} keys={promemoriaFor(view.kind, view.family)} />}
      </div>
      <div class="actions">
        {r && (
          <>
            <button type="button" disabled={busy !== null} onClick={() => execute(null)}>{busy === 'run' ? 'Esecuzione in corso…' : 'Esegui'}</button>
            <button type="button" disabled={busy !== null || !selected} aria-describedby="r-selezione" onClick={() => execute(selected)}>Esegui la selezione</button>
          </>
        )}
        <button type="button" class={r ? 'primary' : undefined} disabled={busy !== null} onClick={run}>
          {busy === 'grade' ? 'Correzione in corso…' : r ? 'Correggi' : 'Esegui e correggi'}
        </button>
        {report && !solution && <button type="button" aria-describedby={solutionNote ? 'r-soluzione-nota' : undefined} onClick={showSolution}>Mostra soluzione modello</button>}
      </div>
      {solutionNote && <p class="hint" id="r-soluzione-nota">{view.inOpenExam
        ? 'La soluzione modello contiene i risultati. È nella prova in corso: leggerla lo segna nel resoconto.'
        : 'La soluzione modello contiene i risultati: leggerla registra «soluzione vista».'}</p>}
      {r && (
        <p class="hint" id="r-selezione">
          «Esegui» prova il codice senza correggerlo. {RUN_KEY_HINT}
        </p>
      )}
      {r && <p class="sr-only" role="status">{busy ? 'R sta lavorando…' : announce}</p>}
      <HintPanel key={draftKey} kind={kind} id={id} count={view.hintCount} />
      {actionError && <p class="error" role="alert">{actionError}</p>}
      {output && <RRunOutput output={output.view} selectionLine={output.selectionLine} cursor={output.cursor} />}
      {r && report?.infrastructure && (
        <p class="warnings" role="alert">La correzione non si è potuta fare per un problema del computer: non dipende dal tuo codice e il tentativo non è stato registrato.</p>
      )}
      {r && report && stale && <p class="hint">Correzione di prima dell’ultimo «Esegui»: se hai cambiato il codice, premi di nuovo «Correggi».</p>}
      {report && <GradeReportView report={report} />}
      {r && <RComment key={draftKey} id={id} passed={passed} inOpenExam={view.inOpenExam === true} />}
      {report && report.outcome !== 'pass' && !(r && report.infrastructure) && <StudyLinks read intro="Prima di riprovare, ripassa:" links={view.studyLinks ?? []} />}
      {r && step && <BackToStep prefix={prefix} step={step} />}
      {step && <ContinuePath step={step} primary={report?.outcome === 'pass'} />}
      {/* Il confronto con `view.id` evita di usare, cambiando esercizio, l'esito di quello precedente. */}
      {kind === 'monitor' && view.id === id && report?.exerciseId === id && (
        <FollowUp key={id} query={{ monitor: id }} title="Deadlock e posticipazione indefinita" />
      )}
      {r && view.id === id && graded && report.exerciseId === id && (
        <FollowUp
          key={id} query={{ exercise: id }} title="Domande di interpretazione"
          {...(!passed && { warning: { text: 'Queste domande svelano alcuni risultati dell’esercizio.', button: 'Mostra le domande di interpretazione' } })}
        />
      )}
      {solution && (
        <section class="solution">
          <h2>Soluzione modello</h2>
          <CodeEditor value={solution.code} language={view.language} onChange={() => {}} readOnly />
          {solution.notes.length > 0 && <ul>{solution.notes.map((n) => <li key={n}><Markdown text={n} /></li>)}</ul>}
          {solution.errata.length > 0 && (
            <div class="errata"><h3>Errata</h3><ul>{solution.errata.map((n) => <li key={n}><Markdown text={n} /></li>)}</ul></div>
          )}
        </section>
      )}
    </article>
  );
}
