import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isOptionalStep, lessonPath, type LessonView, type PracticeItem, type TheoryAnswerResult, type TheoryQuestionView } from '@so/shared';
import { api } from '../api.ts';
import { NoteText } from '../components/NoteText.tsx';
import { QuestionCard, RichText } from '../components/QuestionCard.tsx';
import { KIND_PATH } from './ExerciseList.tsx';

export interface LessonPageProps {
  chapter: string;
  sezione: string;
  /** Si arriva per rileggere un passaggio: si parte dal testo, senza la domanda iniziale. */
  read?: boolean;
}

/** `/studia/:chapter/:sezione`: prova prima → leggi → verifica → metti in pratica. */
export function LessonPage(props: LessonPageProps) {
  const [round, setRound] = useState(0);
  // "Rifai la tappa" riparte sempre dalla domanda iniziale.
  const read = props.read === true && round === 0;
  return <Loader key={`${props.chapter}|${props.sezione}|${read}|${round}`} {...props} read={read} onRestart={() => setRound(round + 1)} />;
}

function Loader({ chapter, sezione, read = false, onRestart }: LessonPageProps & { onRestart(): void }) {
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
  if (error) return <div><p class="error" role="alert">{error}</p><p><a href="/studia">Torna al percorso</a></p></div>;
  if (!view) return <p>Caricamento…</p>;
  return <Lesson view={view} requested={sezione} read={read} onRestart={onRestart} />;
}

type Phase = 'prova' | 'leggi' | 'verifica' | 'pratica';
const PHASES: { id: Phase; label: string }[] = [
  { id: 'prova', label: 'Prova prima' }, { id: 'leggi', label: 'Leggi' }, { id: 'verifica', label: 'Verifica' }, { id: 'pratica', label: 'Metti in pratica' },
];

/** Dove i tasti hanno già un loro significato. */
const TYPING = 'input, textarea, select, [contenteditable], pre, .table-scroll';

function Lesson({ view, requested, read, onRestart }: { view: LessonView; requested: string; read: boolean; onRestart(): void }) {
  const { chapter, sezione } = view;
  const root = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<Phase>(view.pretest && !read ? 'prova' : 'leggi');
  const [tried, setTried] = useState<'giusta' | 'sbagliata' | null>(null);
  /** Sezione da rileggere dopo un errore; null alla prima lettura. */
  const [reread, setReread] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [unsaved, setUnsaved] = useState(false);
  const opened = useRef(false);

  const markOpened = () => {
    if (opened.current) return;
    opened.current = true;
    // Serve solo a "Riprendi": se non si salva, la lezione va avanti lo stesso.
    api.lessonStatus(chapter, sezione, 'iniziata').catch(() => {});
  };
  // Chi apre solo per rileggere un passaggio non sta iniziando la tappa.
  useEffect(() => { if (!read) markOpened(); }, []);
  const markDone = () => {
    opened.current = true;
    api.lessonStatus(chapter, sezione, 'fatta').then(() => setUnsaved(false), () => setUnsaved(true));
  };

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
      if (at?.closest(TYPING)) return;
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

  const toCheck = () => { markOpened(); setStarted(true); setPhase('verifica'); };
  const finishReading = () => { markDone(); setPhase('pratica'); };
  const phases = PHASES.filter(({ id }) =>
    id === 'prova' ? view.pretest && !read : id === 'verifica' ? view.check.length > 0 : id === 'pratica' ? view.practice.length > 0 : true);

  return (
    <article class="lesson" ref={root}>
      <p class="progress">
        <a href={`/studia/${chapter}`}>Capitolo {chapter}</a> · {sezioniLabel(view.sezioni)} · {view.minutes} min
        {isOptionalStep(sezione) && ' · facoltativa'}{view.status === 'fatta' && ' · già fatta'}
      </p>
      <h1>{view.title}</h1>
      <ol class="phases">
        {phases.map((p) => <li key={p.id} aria-current={p.id === phase ? 'step' : undefined}>{p.label}</li>)}
      </ol>
      {unsaved && <p class="error" role="alert">Tappa non salvata come fatta. <button type="button" onClick={markDone}>Riprova a salvare</button></p>}

      {phase === 'prova' && view.pretest && (
        <section data-passo="prova">
          <h2>Prova prima di leggere</h2>
          {!tried && <p class="hint">Rispondi con quello che sai o intuisci. Sbagliare è normale e non conta: serve a sapere cosa cercare nel testo.</p>}
          <QuestionCard question={view.pretest} mode="practice" grade={(s) => api.pretest(chapter, sezione, view.pretest!.id, s)} onAnswered={(r) => setTried(r.correct ? 'giusta' : 'sbagliata')} />
          {tried
            ? <Forward focus onClick={() => setPhase('leggi')}>Leggi il testo</Forward>
            : <button type="button" onClick={() => setPhase('leggi')}>Salta e leggi</button>}
        </section>
      )}

      {phase !== 'prova' && (
        // Resta montato: tornando al testo i termini già scoperti rimangono scoperti.
        <section data-passo="leggi" hidden={phase !== 'leggi'}>
          <h2>{reread === null ? 'Leggi' : 'Rileggi il passaggio'}</h2>
          {reread === null && <p class="hint">I termini chiave sono coperti: prova a dirli a mente, poi scoprili.</p>}
          {reread === null && tried && view.pretest && (
            <aside class="look-for"><strong>Mentre leggi, cerca {tried === 'giusta' ? 'il perché della tua risposta a' : 'la risposta a'}:</strong> <RichText text={view.pretest.stem} /></aside>
          )}
          <NoteText text={view.markdown} cover={reread === null} />
          <div class="actions">
            {view.check.length === 0
              ? <Forward onClick={finishReading}>Ho finito di leggere</Forward>
              : <Forward onClick={toCheck}>{reread === null ? 'Passa alla verifica' : 'Torna alla verifica'}</Forward>}
            <a href={view.link}>Apri la nota in Obsidian</a>
          </div>
        </section>
      )}

      {started && (
        <section data-passo="verifica" hidden={phase !== 'verifica'}>
          <Check
            questions={view.check} active={phase === 'verifica'}
            onBack={() => { setReread(null); setPhase('leggi'); }}
            onReread={(s) => { setReread(s); setPhase('leggi'); }}
            onComplete={markDone}
            onEnd={(right) => { setScore(right); setPhase('pratica'); }}
          />
        </section>
      )}

      {phase === 'pratica' && (
        <section data-passo="pratica">
          <h2>Tappa completata</h2>
          {view.check.length > 0 && (
            <p>
              {score} su {view.check.length} alla prima.
              {score < view.check.length && ' Le domande sbagliate torneranno nel quiz del capitolo.'}
            </p>
          )}
          <Practice items={view.practice} />
          <NextStep view={view} later={view.practice.length > 0} />
          <p><button type="button" onClick={onRestart}>Rifai la tappa</button></p>
        </section>
      )}
      <p class="hint keys"><kbd>→</kbd> o <kbd>Invio</kbd> per avanzare, <kbd>Tab</kbd> per muoverti tra i termini.</p>
    </article>
  );
}

const sezioniLabel = (sezioni: string[]): string => {
  const names = sezioni.map((s) => (s === 'intro' ? 'introduzione' : s === 'approfondimenti' ? 'approfondimenti' : `§${s}`));
  return names.join(', ');
};

/** Il pulsante che porta avanti: lo premono anche → e Invio. */
function Forward({ focus = false, onClick, children }: { focus?: boolean; onClick(): void; children: ComponentChildren }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focus) ref.current?.focus({ preventScroll: true }); }, []);
  return <button type="button" class="primary" data-tasto="avanti" ref={ref} onClick={onClick}>{children}</button>;
}

interface CheckProps {
  questions: TheoryQuestionView[];
  active: boolean;
  /** Prima di aver risposto si può tornare al testo: si avanza anche per sbaglio. */
  onBack(): void;
  onReread(sezione: string): void;
  /** Risposto all'ultima domanda. */
  onComplete(): void;
  onEnd(right: number): void;
}

function Check({ questions, active, onBack, onReread, onComplete, onEnd }: CheckProps) {
  const [queue, setQueue] = useState(() => questions.map((question) => ({ question, again: false })));
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [right, setRight] = useState(0);
  const results = useRef(new Map<string, TheoryAnswerResult>());
  const root = useRef<HTMLDivElement>(null);
  const { question, again } = queue[index]!;

  useEffect(() => {
    if (!active) return;
    root.current?.scrollIntoView({ block: 'start' });
    // Dopo "Rileggi il passaggio" la domanda ha già risposta: si riparte da "Avanti".
    root.current?.querySelector<HTMLElement>(answered ? '[data-tasto="avanti"]' : 'input')?.focus({ preventScroll: true });
  }, [index, active]);

  const grade = async (selected: number[]): Promise<TheoryAnswerResult> => {
    const known = results.current.get(question.id);
    if (again && known) {
      // La risposta è già nota: niente secondo tentativo, che farebbe anche salire la domanda di scatola.
      const correct = selected.length === known.correctIndices.length && known.correctIndices.every((i) => selected.includes(i));
      return { ...known, correct };
    }
    const r = await api.answerTheory(question.id, selected);
    results.current.set(question.id, r);
    return r;
  };
  const onAnswered = ({ correct }: { correct: boolean }) => {
    setAnswered(true);
    if (correct && !again) setRight(right + 1);
    if (!correct && !again) setQueue([...queue, { question, again: true }]);
    else if (index === queue.length - 1) onComplete();
  };
  const last = index === queue.length - 1;

  return (
    <div ref={root}>
      <h2>Verifica</h2>
      <p class="progress">Domanda {index + 1} di {queue.length}</p>
      {again && <p class="hint">Di nuovo: l’avevi sbagliata.</p>}
      <QuestionCard key={index} question={question} mode="practice" grade={grade} onAnswered={onAnswered} onReread={() => onReread(question.sezione)} />
      {answered && (
        <Forward key={index} focus onClick={() => { if (last) onEnd(right); else { setAnswered(false); setIndex(index + 1); } }}>
          {last ? 'Concludi' : 'Avanti'}
        </Forward>
      )}
      {!answered && index === 0 && <button type="button" data-tasto="indietro" onClick={onBack}>Torna al testo</button>}
    </div>
  );
}

function Practice({ items }: { items: PracticeItem[] }) {
  const [first, ...others] = items;
  if (!first) return null;
  const row = (it: PracticeItem) => (
    <>
      {it.exam && <span class="badge exam">{it.exam}</span>}
      {it.passed && <span class="badge">già superato</span>}
    </>
  );
  return (
    <div class="practice">
      <h3>Metti in pratica</h3>
      <p>{first.title} {row(first)}</p>
      <p><a class="primary" data-esercizio={first.passed ? 'superato' : 'da-fare'} href={`${KIND_PATH[first.kind]}/${first.id}`}>{first.passed ? 'Rifai ora' : 'Fai ora'}</a></p>
      {others.length > 0 && (
        <details>
          <summary>{others.length === 1 ? 'Un altro esercizio usa' : `Altri ${others.length} esercizi usano`} questa sezione</summary>
          <ul>{others.map((it) => <li key={`${it.kind}/${it.id}`}><a href={`${KIND_PATH[it.kind]}/${it.id}`}>{it.title}</a>{row(it)}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

function NextStep({ view, later }: { view: LessonView; later: boolean }) {
  const { chapter, next } = view;
  const prefix = later ? 'Più tardi: ' : '';
  if (next === null) return <p><a data-tasto="avanti" href={`/studia/${chapter}`}>{prefix}{later ? 'torna' : 'Torna'} al percorso del capitolo {chapter}</a></p>;
  const name = isOptionalStep(next) ? 'approfondimenti, facoltativi' : `§${next}`;
  return <p><a class={later ? undefined : 'primary'} data-tasto="avanti" href={lessonPath(chapter, next)}>{prefix}{later ? 'vai alla' : 'Vai alla'} prossima tappa ({name})</a></p>;
}
