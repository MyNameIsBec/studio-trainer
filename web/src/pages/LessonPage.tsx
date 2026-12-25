import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, sectionName, type LessonView, type NoteErratum, type OralPractice, type PracticeItem, type SubjectId, type TheoryAnswerResult, type TheoryQuestionView } from '@so/shared';
import { NoteText } from '../components/NoteText.tsx';
import { QuestionCard, RichText } from '../components/QuestionCard.tsx';
import { nextPresentation } from '../presentation.ts';
import { subjectKey, useApi, useSubject } from '../subject.ts';
import { calcPath } from './calc/client.ts';
import { HELD, KIND_PATH } from './ExerciseList.tsx';
import { oralPath } from './oral/client.ts';

export interface LessonPageProps {
  chapter: string;
  sezione: string;
  /** `?passo=`: la fase da cui partire. "leggi" è anche il link per rileggere un passaggio, senza la domanda iniziale. */
  passo?: string;
}

/** `/studia/:chapter/:sezione`: prova prima → leggi → verifica → metti in pratica. */
export function LessonPage(props: LessonPageProps) {
  const [round, setRound] = useState(0);
  // "Rifai la tappa" riparte sempre dalla domanda iniziale.
  const passo = round === 0 ? props.passo : undefined;
  const restart = () => {
    history.replaceState(history.state, '', location.pathname); // senza ?passo: ricaricando si resta all'inizio
    setRound(round + 1);
  };
  return <Loader key={`${props.chapter}|${props.sezione}|${passo}|${round}`} {...props} passo={passo} onRestart={restart} />;
}

function Loader({ chapter, sezione, passo, onRestart }: LessonPageProps & { onRestart(): void }) {
  const api = useApi();
  const { prefix } = useSubject();
  // Si carica una volta sola: a metà verifica le domande non devono cambiare.
  const [view, setView] = useState<LessonView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    api.lesson(chapter, sezione).then(
      (v) => { if (!cancelled) setView(v); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, []);
  if (error) return <div><p class="error" role="alert">{error}</p><p><a href={`${prefix}/studia`}>Torna al percorso</a></p></div>;
  if (!view) return <p>Caricamento…</p>;
  return <Lesson view={view} requested={sezione} passo={passo} onRestart={onRestart} />;
}

/** La verifica in corso: sta anche in sessionStorage, per ricaricare la pagina senza perdere nulla. */
interface CheckState {
  questions: TheoryQuestionView[];
  /** Domande nell'ordine in cui si fanno; quelle sbagliate tornano una volta in fondo. */
  queue: { id: string; again: boolean }[];
  /** Risposte date, nell'ordine di `queue`. */
  answers: { selected: number[]; result: TheoryAnswerResult }[];
  index: number;
  /** Ordine delle opzioni; manca nelle verifiche salvate prima del mescolamento. */
  seed?: number;
}

const newCheck = (questions: TheoryQuestionView[], subject: SubjectId): CheckState =>
  ({ questions, queue: questions.map(({ id }) => ({ id, again: false })), answers: [], index: 0, seed: nextPresentation(subject) });
const isComplete = (c: CheckState): boolean => c.answers.length === c.queue.length;
const firstTryScore = (c: CheckState): number => c.answers.filter((a, i) => a.result.correct && !c.queue[i]!.again).length;

function savedCheck(key: string): CheckState | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as CheckState | null;
  } catch {
    return null;
  }
}

type Phase = 'prova' | 'leggi' | 'verifica' | 'pratica';
const PHASES: { id: Phase; label: string }[] = [
  { id: 'prova', label: 'Prova prima' }, { id: 'leggi', label: 'Leggi' }, { id: 'verifica', label: 'Verifica' }, { id: 'pratica', label: 'Metti in pratica' },
];

/** Dove i tasti hanno già un loro significato. */
const TYPING = 'input, textarea, select, [contenteditable], pre, .table-scroll';

/** Da dove partire: la fase dell'indirizzo, se quello che le serve c'è ancora. */
function startPhase(view: LessonView, passo: string | undefined, saved: CheckState | null): Phase {
  if (passo === 'pratica' && (view.status === 'fatta' || (saved && isComplete(saved)))) return 'pratica';
  if (passo === 'verifica' && saved) return 'verifica';
  return view.pretest && passo === undefined ? 'prova' : 'leggi';
}

function Lesson({ view, requested, passo, onRestart }: { view: LessonView; requested: string; passo: string | undefined; onRestart(): void }) {
  const api = useApi();
  const { id: subject, prefix } = useSubject();
  const { chapter, sezione } = view;
  const root = useRef<HTMLElement>(null);
  const read = passo === 'leggi';
  const storageKey = subjectKey(subject, `studia:verifica:${chapter}/${sezione}`);
  const [check, setCheck] = useState(() => {
    if (passo === 'verifica' || passo === 'pratica') return savedCheck(storageKey);
    sessionStorage.removeItem(storageKey); // si riparte da capo
    return null;
  });
  const [phase, setPhase] = useState<Phase>(() => startPhase(view, passo, check));
  const [tried, setTried] = useState<'giusta' | 'sbagliata' | null>(null);
  /** Sezione da rileggere dopo un errore; null alla prima lettura. */
  const [reread, setReread] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const opened = useRef(false);

  const markOpened = () => {
    if (opened.current) return;
    opened.current = true;
    // Serve solo a "Riprendi": se non si salva, la lezione va avanti lo stesso.
    api.lessonStatus(chapter, sezione, 'iniziata').catch(() => {});
  };
  const saveCheck = (c: CheckState) => {
    sessionStorage.setItem(storageKey, JSON.stringify(c));
    setCheck(c);
  };
  // La fase va nell'indirizzo senza una voce in più nella cronologia: "Indietro" da un esercizio riporta qui.
  const goTo = (next: Phase) => {
    history.replaceState(history.state, '', `${location.pathname}?passo=${next}`);
    setPhase(next);
  };
  const markDone = () => {
    opened.current = true;
    api.lessonStatus(chapter, sezione, 'fatta').then(() => setUnsaved(false), () => setUnsaved(true));
  };

  useEffect(() => {
    // Se il salvataggio era fallito, ricaricando si riprova.
    if (check && isComplete(check) && view.status !== 'fatta') markDone();
    // Chi apre solo per rileggere un passaggio non sta iniziando la tappa.
    else if (passo === undefined) markOpened();
  }, []);

  // A ogni passo la pagina riparte dall'alto; "Rileggi" va dritto alla sezione della domanda.
  useEffect(() => {
    const panel = root.current?.querySelector<HTMLElement>(`[data-passo="${phase}"]`);
    if (phase === 'verifica' || !panel) return; // ci pensa la verifica
    const wanted = phase === 'leggi' ? reread ?? (read ? requested : null) : null;
    const target = wanted === null ? null : [...panel.querySelectorAll<HTMLElement>('[data-sezione]')].find((h) => h.dataset.sezione === wanted);
    (target ?? root.current)?.scrollIntoView({ block: 'start' });
    if (phase === 'prova') panel.querySelector('input')?.focus({ preventScroll: true });
    else {
      const exercise = phase === 'pratica' ? panel.querySelector<HTMLElement>('[data-esercizio="da-fare"]') : null;
      const heading = target ?? panel.querySelector<HTMLElement>('h2');
      heading?.setAttribute('tabindex', '-1');
      // Invio apre l'esercizio, → passa alla tappa dopo.
      (exercise ?? heading)?.focus({ preventScroll: true });
    }
  }, [phase, reread]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const at = e.target instanceof Element ? e.target : null;
      // Sul termine appena scoperto un secondo Invio non deve portare via dal testo.
      if (at?.closest(`${TYPING}, [data-scoperto]`)) return;
      if (e.key === 'Enter' && at?.closest('button, a, summary, label')) return;
      const action = e.key === 'ArrowRight' || e.key === 'Enter' ? 'avanti' : e.key === 'ArrowLeft' ? 'indietro' : null;
      const control = action && root.current?.querySelector<HTMLElement>(`section:not([hidden]) [data-tasto="${action}"]`);
      if (!control) return;
      e.preventDefault();
      control.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toCheck = () => { markOpened(); if (!check) saveCheck(newCheck(view.check, subject)); goTo('verifica'); };
  const finishReading = () => { markDone(); goTo('pratica'); };
  const ready = [...view.practice.filter((p) => !p.held), ...(view.oral ?? [])].filter((p) => !p.after);
  const phases = PHASES.filter(({ id }) => (id === 'prova' ? view.pretest && !read : id === 'verifica' ? view.check.length > 0 : true));

  return (
    <article class="lesson" ref={root}>
      <p class="progress">
        <a href={`${prefix}/studia/${chapter}`}>Capitolo {chapter}</a> · {sezioniLabel(view.sezioni)} · {view.minutes} min
        {view.optional && ' · facoltativa'}{view.status === 'fatta' && ' · già fatta'}
      </p>
      <h1>{view.title}</h1>
      <ol class="phases">
        {phases.map((p) => <li key={p.id} aria-current={p.id === phase ? 'step' : undefined}>{p.id === 'pratica' && ready.length === 0 ? 'Completata' : p.label}</li>)}
      </ol>
      {unsaved && <p class="error" role="alert">Tappa non salvata come fatta. <button type="button" onClick={markDone}>Riprova a salvare</button></p>}

      {phase === 'prova' && view.pretest && (
        <section data-passo="prova">
          <h2>Prova prima di leggere</h2>
          {!tried && <p class="hint">Rispondi con quello che sai o intuisci. Sbagliare è normale e non conta: serve a sapere cosa cercare nel testo.</p>}
          <QuestionCard question={view.pretest} mode="practice" grade={(s) => api.pretest(chapter, sezione, view.pretest!.id, s)} onAnswered={(r) => setTried(r.correct ? 'giusta' : 'sbagliata')} />
          {tried
            ? <Forward focus onClick={() => goTo('leggi')}>Leggi il testo</Forward>
            : <button type="button" onClick={() => goTo('leggi')}>Salta e leggi</button>}
        </section>
      )}

      {phase !== 'prova' && (
        // Resta montato: tornando al testo i termini già scoperti rimangono scoperti.
        <section data-passo="leggi" hidden={phase !== 'leggi'}>
          <h2>{reread === null ? 'Leggi' : 'Rileggi il passaggio'}</h2>
          {reread === null && tried && view.pretest && (
            <aside class="look-for"><strong>Mentre leggi, cerca {tried === 'giusta' ? 'il perché della tua risposta a' : 'la risposta a'}:</strong> <RichText text={view.pretest.stem} /></aside>
          )}
          <Errata items={view.errata ?? []} several={view.sezioni.length > 1} />
          <NoteText text={view.markdown} cover={reread === null} />
          <div class="actions">
            {view.check.length === 0
              ? <Forward onClick={finishReading}>Letto, continua</Forward>
              : <Forward onClick={toCheck}>{reread === null ? 'Passa alla verifica' : 'Torna alla verifica'}</Forward>}
            <a href={view.link}>Apri la nota in Obsidian</a>
          </div>
        </section>
      )}

      {check && (
        <section data-passo="verifica" hidden={phase !== 'verifica'}>
          <Check
            state={check} onChange={saveCheck} active={phase === 'verifica'}
            onBack={() => { setReread(null); goTo('leggi'); }}
            onReread={(s) => { setReread(s); setPhase('leggi'); }}
            onComplete={markDone}
            onEnd={() => goTo('pratica')}
          />
        </section>
      )}

      {phase === 'pratica' && (
        <section data-passo="pratica">
          <h2>Tappa completata</h2>
          {check && isComplete(check) && (
            <p>
              {firstTryScore(check)} su {check.questions.length} alla prima.
              {firstTryScore(check) < check.questions.length && ' Le domande sbagliate torneranno nel quiz del capitolo.'}
            </p>
          )}
          <Practice items={view.practice} step={`${chapter}/${sezione}`} />
          {view.oral && <SayIt items={view.oral} step={`${chapter}/${sezione}`} />}
          <NextStep view={view} later={ready.length > 0} />
          <p><button type="button" onClick={onRestart}>Rifai la tappa</button></p>
        </section>
      )}
      <p class="hint keys"><kbd>→</kbd> o <kbd>Invio</kbd> per avanzare{phase === 'leggi' && <>, <kbd>Tab</kbd> per muoverti tra i termini</>}.</p>
    </article>
  );
}

/** Dove la nota sbaglia, prima di leggerla; in tono minore ciò che va solo precisato. `several`: la tappa unisce più sezioni, si dice quale. */
function Errata({ items, several }: { items: NoteErratum[]; several: boolean }) {
  const box = (tipo: NoteErratum['tipo'], title: (n: number) => string, right: string) => {
    const mine = items.filter((e) => e.tipo === tipo);
    return mine.length > 0 && (
      <aside class={`errata ${tipo}`} aria-labelledby={`errata-${tipo}`}>
        <h3 id={`errata-${tipo}`}>{title(mine.length)}</h3>
        {mine.map((e, i) => (
          <dl key={i}>
            <dt>{several && `${e.sezioni.map((s) => `§${s}`).join(', ')} · `}Nella nota</dt><dd><RichText text={e.nota} /></dd>
            <dt>{right}</dt><dd><RichText text={e.giusto} /></dd>
          </dl>
        ))}
      </aside>
    );
  };
  return (
    <>
      {box('errore', (n) => `In questa sezione la nota contiene ${n === 1 ? 'un errore' : `${n} errori`}`, 'Corretto')}
      {box('precisazione', () => 'In questa sezione la nota va precisata', 'Da sapere')}
    </>
  );
}

const sezioniLabel = (sezioni: string[]): string => {
  const names = sezioni.map((s) => (s === 'intro' ? 'introduzione' : s === 'approfondimenti' ? 'approfondimenti' : s.startsWith('lab.') ? `laboratorio ${s.slice(4)}` : `§${s}`));
  return names.join(', ');
};

/** Il pulsante che porta avanti: lo premono anche → e Invio. */
function Forward({ focus = false, onClick, children }: { focus?: boolean; onClick(): void; children: ComponentChildren }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focus) ref.current?.focus({ preventScroll: true }); }, []);
  return <button type="button" class="primary" data-tasto="avanti" ref={ref} onClick={onClick}>{children}</button>;
}

interface CheckProps {
  state: CheckState;
  onChange(state: CheckState): void;
  active: boolean;
  /** Prima di aver risposto si può tornare al testo: si avanza anche per sbaglio. */
  onBack(): void;
  onReread(sezione: string): void;
  /** Risposto all'ultima domanda. */
  onComplete(): void;
  onEnd(): void;
}

function Check({ state, onChange, active, onBack, onReread, onComplete, onEnd }: CheckProps) {
  const api = useApi();
  const { questions, queue, answers, index } = state;
  const root = useRef<HTMLDivElement>(null);
  const { id, again } = queue[index]!;
  const question = questions.find((q) => q.id === id)!;
  const given = answers[index];
  const last = index === queue.length - 1;

  useEffect(() => {
    if (!active) return;
    root.current?.scrollIntoView({ block: 'start' });
    // Dopo "Rileggi il passaggio" la domanda ha già risposta: si riparte da "Avanti".
    root.current?.querySelector<HTMLElement>(given ? '[data-tasto="avanti"]' : 'input')?.focus({ preventScroll: true });
  }, [index, active]);

  const grade = async (selected: number[]): Promise<TheoryAnswerResult> => {
    const known = again ? answers[queue.findIndex((q) => q.id === id)]?.result : undefined;
    // Già risposta: niente secondo tentativo, che farebbe anche salire la domanda di scatola.
    const result = known
      ? { ...known, correct: selected.length === known.correctIndices.length && known.correctIndices.every((i) => selected.includes(i)) }
      : await api.answerTheory(id, selected);
    // Si salva qui, appena registrata: vale anche se intanto si lascia la pagina.
    const next: CheckState = {
      ...state,
      answers: [...answers, { selected, result }],
      queue: result.correct || again ? queue : [...queue, { id, again: true }],
    };
    onChange(next);
    if (isComplete(next)) onComplete();
    return result;
  };

  return (
    <div ref={root}>
      <h2>Verifica</h2>
      <p class="progress">Domanda {index + 1} di {queue.length}</p>
      {again && <p class="hint">Di nuovo: l’avevi sbagliata.</p>}
      {/* `onAnswered`: il focus lo prende "Avanti", non l'esito. */}
      <QuestionCard
        key={index} question={question} mode="practice" answered={given}
        // La ripetizione di un errore ha un ordine suo.
        presentation={state.seed === undefined ? null : `${state.seed}-${again ? 2 : 1}`}
        grade={grade} onAnswered={() => {}} onReread={() => onReread(question.sezione)} />
      {given && (
        <Forward key={index} focus onClick={() => { if (last) onEnd(); else onChange({ ...state, index: index + 1 }); }}>
          {last ? 'Concludi' : 'Avanti'}
        </Forward>
      )}
      {!given && index === 0 && <button type="button" data-tasto="indietro" onClick={onBack}>Torna al testo</button>}
    </div>
  );
}

/** Esercizi della tappa; `step` ("12/12.5") serve alla pagina dell'esercizio per continuare il percorso. */
function Practice({ items, step }: { items: PracticeItem[]; step: string }) {
  const { prefix } = useSubject();
  const held = items.filter((it) => it.held);
  const [first, ...others] = items.filter((it) => !it.after && !it.held);
  const later = items.filter((it) => it.after && !it.held);
  const href = (it: PracticeItem): string =>
    (it.kind === 'calc' ? calcPath(prefix, it.id, undefined, step) : `${prefix}${KIND_PATH[it.kind]}/${it.id}?tappa=${encodeURIComponent(step)}`);
  const badges = (it: PracticeItem) => (
    <>
      {it.exam && <span class="badge exam">{it.exam}</span>}
      {it.passed && <span class="badge">già superato</span>}
    </>
  );
  return (
    <div class="practice">
      {first && (
        <>
          <h3>Metti in pratica</h3>
          <p>{first.title} {badges(first)}</p>
          <p><a class="primary" data-esercizio={first.passed ? 'superato' : 'da-fare'} href={href(first)}>{first.passed ? 'Rifai ora' : 'Fai ora'}</a></p>
        </>
      )}
      {others.length > 0 && (
        <details>
          <summary>{others.length === 1 ? 'Un altro esercizio che puoi fare ora' : `Altri ${others.length} esercizi che puoi fare ora`}</summary>
          <ul>{others.map((it) => <li key={`${it.kind}/${it.id}`}><a href={href(it)}>{it.title}</a>{badges(it)}</li>)}</ul>
        </details>
      )}
      {later.length > 0 && (
        <details>
          <summary>{later.length === 1 ? 'Un esercizio userà' : `${later.length} esercizi useranno`} questa tappa più avanti</summary>
          <ul>{later.map((it) => <li key={`${it.kind}/${it.id}`}>Dopo {sectionName(it.after!)}: <a href={href(it)}>{it.title}</a>{badges(it)}</li>)}</ul>
        </details>
      )}
      {held.length > 0 && (
        <details>
          <summary>{held.length === 1 ? `Un esercizio ${HELD}` : `${held.length} esercizi tenuti da parte per la prova finale`}</summary>
          <p class="hint">Fanno parte di un appello da provare tutto intero. Li puoi aprire lo stesso, ma poi alla prova non saranno più nuovi.</p>
          <ul>{held.map((it) => <li key={it.id}>{it.after && `Dopo ${sectionName(it.after)}: `}<a href={href(it)}>{it.title}</a>{badges(it)}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

/** Le domande d'orale della tappa. */
function SayIt({ items, step }: { items: OralPractice[]; step: string }) {
  const { prefix } = useSubject();
  const [first, ...others] = items.filter((it) => !it.after);
  const later = items.filter((it) => it.after);
  const link = (it: OralPractice) => <><a href={oralPath(prefix, it.id, { step })}>{it.question}</a>{it.passed && <span class="badge">andata bene</span>}</>;
  return (
    <div class="practice">
      <h3>Prova a dirlo</h3>
      {first && (
        <>
          <p>{first.question} {first.passed && <span class="badge">andata bene</span>}</p>
          <p class="hint">Come all’orale: rispondi a voce o con una scaletta in circa {first.minutes} minuti, poi confronti. L’app non ascolta.</p>
          <p><a class="primary" data-esercizio={first.passed ? 'superato' : 'da-fare'} href={oralPath(prefix, first.id, { step })}>{first.passed ? 'Rispondi di nuovo' : 'Rispondi ora'}</a></p>
        </>
      )}
      {others.length > 0 && (
        <details>
          <summary>{others.length === 1 ? 'Un’altra domanda su questa tappa' : `Altre ${others.length} domande su questa tappa`}</summary>
          <ul>{others.map((it) => <li key={it.id}>{link(it)}</li>)}</ul>
        </details>
      )}
      {later.length > 0 && (
        <details>
          <summary>{later.length === 1 ? 'Una domanda userà' : `${later.length} domande useranno`} questa tappa più avanti</summary>
          <ul>{later.map((it) => <li key={it.id}>Dopo {sectionName(it.after!)}: {link(it)}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

function NextStep({ view, later }: { view: LessonView; later: boolean }) {
  const { prefix } = useSubject();
  const { chapter, next } = view;
  const lead = later ? 'Più tardi: ' : '';
  if (next === null) return <p><a data-tasto="avanti" href={`${prefix}/studia/${chapter}`}>{lead}{later ? 'torna' : 'Torna'} al percorso del capitolo {chapter}</a></p>;
  const name = next === 'approfondimenti' ? `approfondimenti${view.nextOptional ? ', facoltativi' : ''}` : next.startsWith('lab.') ? sectionName({ chapter, sezione: next }) : `§${next}`;
  return <p><a class={later ? undefined : 'primary'} data-tasto="avanti" href={lessonPath(chapter, next, false, prefix)}>{lead}{later ? 'vai alla' : 'Vai alla'} prossima tappa ({name})</a></p>;
}
