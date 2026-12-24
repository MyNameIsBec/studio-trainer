import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, nextStep, promemoriaFor, sectionName, type CodeExerciseView, type CodeKind, type GradeReport, type PathPosition, type SolutionView, type StudyLink } from '@so/shared';
import { CheatSheet } from '../components/CheatSheet.tsx';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { GradeReportView } from '../components/GradeReportView.tsx';
import { HintPanel } from '../components/HintPanel.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { MonitorFollowUp } from '../components/MonitorFollowUp.tsx';
import { canStore, isUnsaved, readSaved, readText, removeKey, writeText } from '../storedDraft.ts';
import { subjectKey, useApi, useSubject } from '../subject.ts';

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

/** `step`: la tappa ("12/12.5") da cui si è aperto l'esercizio; manca se si arriva dall'elenco. */
export function CodeExercisePage({ kind, id, step }: { kind: CodeKind; id: string; step?: string }) {
  const api = useApi();
  const { id: subject } = useSubject();
  const draftKey = subjectKey(subject, `draft:${kind}:${id}`);
  const [view, setView] = useState<CodeExerciseView | null>(null);
  const [code, setCode] = useState('');
  const [report, setReport] = useState<GradeReport | null>(null);
  const [busy, setBusy] = useState(false);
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
    setView(null); setReport(null); setSolution(null); setLoadError(null); setActionError(null); setBusy(false);
    setSheet(false); setConfirmReset(false); setRefused(null);
    api.getExercise(kind, id).then(
      (v) => {
        if (cancelled) return;
        const { text, ok } = readText(draftKey);
        setView(v); setCode(text ?? v.starter); setSaved(ok); setBackup(readBackup(backupKey));
      },
      (e: Error) => { if (!cancelled) setLoadError(e.message); },
    );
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
    const key = draftKey;
    setBusy(true); setActionError(null);
    try {
      const r = await api.grade(kind, id, code);
      if (current.current === key) setReport(r);
    } catch (e) {
      if (current.current === key) setActionError(`Correzione non riuscita: ${(e as Error).message}`);
    } finally { if (current.current === key) setBusy(false); }
  };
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
    <article class="code-exercise">
      {/* Di solito la traccia si apre con il suo titolo, a volte più preciso. */}
      {!/^\s*# /.test(view.trace) && <h1>{view.title}</h1>}
      <Markdown text={view.trace} />
      <details>
        <summary>Traccia originale</summary>
        <Markdown text={view.originalTrace} />
      </details>
      <p><a href={view.source.link}>Ripassa la nota: {view.source.note} §{view.source.section}</a></p>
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
        <div><CodeEditor value={code} language={view.language} onChange={(v) => { if (v !== shown.current) edit(v); }} /></div>
        {sheet && <CheatSheet key={draftKey} keys={promemoriaFor(view.kind, view.family)} />}
      </div>
      <div class="actions">
        <button type="button" disabled={busy} onClick={run}>{busy ? 'Correzione in corso…' : 'Esegui e correggi'}</button>
        {report && !solution && <button type="button" onClick={showSolution}>Mostra soluzione modello</button>}
      </div>
      <HintPanel key={draftKey} kind={kind} id={id} count={view.hintCount} />
      {actionError && <p class="error" role="alert">{actionError}</p>}
      {report && <GradeReportView report={report} />}
      {report && report.outcome !== 'pass' && <StudyLinks read intro="Prima di riprovare, ripassa:" links={view.studyLinks ?? []} />}
      {step && <ContinuePath step={step} primary={report?.outcome === 'pass'} />}
      {/* Il confronto con `view.id` evita di usare, cambiando esercizio, l'esito di quello precedente. */}
      {kind === 'monitor' && view.id === id && report?.exerciseId === id && <MonitorFollowUp key={id} monitorId={id} />}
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
