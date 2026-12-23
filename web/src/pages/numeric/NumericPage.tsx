import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  banker, chapterTitle, conventionBelady, gradeBelady, paging, placement, scheduling, solveBelady, solvePaging,
  solveScheduling, translation,
  type Attempt, type BankerInstance, type BeladyInstance, type Difficulty, type FieldResult, type PagingInstance,
  type PlacementInstance, type SchedInstance, type Step, type TranslationInstance,
} from '@so/shared';
import { api } from '../../api.ts';
import { BankerForm } from './BankerForm.tsx';
import { ExerciseContext } from './fields.tsx';
import {
  BELADY, findInstance, instanceId, MODULES, paramsUrl, parseSeed, randomSeed, readMark, readParams, writeMark,
  type AnyInstance, type ModuleId, type Params,
} from './instance.ts';
import { BeladyForm, PagingForm } from './PagingForm.tsx';
import { PlacementForm } from './PlacementForm.tsx';
import { SchedulingForm } from './SchedulingForm.tsx';
import { StepsView } from './StepsView.tsx';
import { TranslationForm } from './TranslationForm.tsx';

/** `/numerici`: l'indice dei cinque moduli. */
export function NumericIndex() {
  return (
    <div class="exercise-list">
      <h1>Esercizi numerici</h1>
      <ul>
        {Object.entries(MODULES).map(([id, m]) => (
          <li key={id}>
            <a href={`/numerici/${id}`}>{m.title}</a>
            <small class="stats">Capitolo {m.chapter}. {chapterTitle(m.chapter)}</small>
            <div>{m.trains}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Exercise {
  convention: string[];
  grade(answer: any): FieldResult[];
  steps(): Step[];
  /** Riepilogo che precede i passaggi, al posto dell'elenco aperto. */
  summary?(): Step;
  form(onSubmit: (a: unknown) => void, results: FieldResult[] | null): preact.JSX.Element;
}

/** Ciò che la pagina chiede al modulo, per l'istanza mostrata. */
function exerciseOf(module: ModuleId, variant: string, instance: AnyInstance): Exercise {
  if (variant === BELADY) {
    const i = instance as BeladyInstance;
    return {
      convention: conventionBelady(i), grade: (a) => gradeBelady(i, a), steps: () => solveBelady(i).steps,
      form: (s, r) => <BeladyForm instance={i} onSubmit={s} results={r} />,
    };
  }
  const bind = <I,>(
    m: { convention(i: I): string[]; grade(i: I, a: any): FieldResult[]; solve(i: I): { steps: Step[] } },
    i: I,
    Form: (p: { instance: I; onSubmit(a: any): void; results: FieldResult[] | null }) => preact.JSX.Element,
  ): Exercise => ({
    convention: m.convention(i), grade: (a) => m.grade(i, a), steps: () => m.solve(i).steps,
    form: (s, r) => <Form instance={i} onSubmit={s} results={r} />,
  });
  switch (module) {
    case 'scheduling': {
      const i = instance as SchedInstance;
      return { ...bind(scheduling, i, SchedulingForm), steps: () => schedulingSteps(i) };
    }
    case 'paging': {
      const i = instance as PagingInstance;
      return { ...bind(paging, i, PagingForm), summary: () => pagingGrid(i) };
    }
    case 'banker': return bind(banker, instance as BankerInstance, BankerForm);
    case 'placement': return bind(placement, instance as PlacementInstance, PlacementForm);
    case 'translation': return bind(translation, instance as TranslationInstance, TranslationForm);
  }
}

/** I passaggi del solutore, con il Gantt su una riga sola prima della tabella dei tempi e delle medie. */
function schedulingSteps(i: SchedInstance): Step[] {
  const { steps, timeline } = solveScheduling(i);
  const gantt: Step = {
    text: 'Diagramma di Gantt completo.',
    table: [timeline.map((_, t) => String(t)), timeline.map((id) => id ?? '–')],
  };
  return [...steps.slice(0, -2), gantt, ...steps.slice(-2)];
}

/** La tabella della soluzione con la forma di quella da compilare: una colonna per riferimento. */
function pagingGrid(i: PagingInstance): Step {
  const { rows, faults } = solvePaging(i);
  return {
    text: `Tabella completa: ${faults} page fault.`,
    table: [
      ['Rif.', ...rows.map((r, k) => `${k + 1}: ${r.ref}`)],
      ...Array.from({ length: i.frames }, (_, j) => [`Frame ${j}`, ...rows.map((r) => r.frames[j] ?? '–')]),
      ['Fault?', ...rows.map((r) => r.fault ? 'sì' : 'no')],
    ],
  };
}

const NUMBER_LIST = new Intl.ListFormat('it');

/** La riga che dice che cosa fare, anche quando la variante è stata sorteggiata. */
function task(module: ModuleId, variant: string, i: AnyInstance): string {
  if (variant === BELADY) {
    const { small, large } = i as BeladyInstance;
    return `Applica FIFO con ${small} e con ${large} frame, conta i page fault e di' se c'è l'anomalia di Belady.`;
  }
  const label = MODULES[module].variants[variant]!;
  switch (module) {
    case 'scheduling': {
      const { quantum, mlfqQuanta = [] } = i as SchedInstance;
      const q = variant === 'RR' ? ` con quanto ${quantum}`
        : variant === 'MLFQ' ? ` con quanti ${NUMBER_LIST.format(mlfqQuanta.map(String))}` : '';
      return `Applica ${label}${q} e compila la timeline e i tempi.`;
    }
    case 'paging': {
      const { frames, nurResetEvery } = i as PagingInstance;
      const reset = variant === 'NUR' && nurResetEvery ? ` (bit R azzerati ogni ${nurResetEvery} riferimenti)` : '';
      return `Applica ${label} con ${frames} frame${reset} e compila la tabella e i page fault.`;
    }
    case 'banker': {
      const { request } = i as BankerInstance;
      const last = request
        ? `scrivi una sequenza sicura e decidi se concedere la richiesta di ${typeof request.proc === 'number' ? `P${request.proc}` : request.proc}`
        : "di' se lo stato è safe e, se lo è, scrivi una sequenza sicura";
      return `Applica il banchiere: calcola disponibili e claim, ${last}.`;
    }
    case 'placement': return `Applica ${label}: indica il buco di ogni richiesta e lo spazio libero alla fine.`;
    default: return `Traduci l'indirizzo virtuale in reale: ${label.toLowerCase()}.`;
  }
}

/** Invii in corso: riaprendo un esercizio si segue il suo, invece di mandarne un altro. */
const inFlight = new Map<string, Promise<void>>();

function save(id: string, attempt: Omit<Attempt, 'at'>): Promise<void> {
  const running = api.postAttempt(attempt)
    .then(() => writeMark(id, 'corrected'))
    .finally(() => inFlight.delete(id));
  inFlight.set(id, running);
  return running;
}

export function NumericPage({ module }: { module: ModuleId }) {
  // l'URL è letto una volta: poi è la pagina ad aggiornarlo
  const [state, setState] = useState(() => resolve(module, readParams(module, window.location.search)));
  const { params } = state;

  useEffect(() => { window.history.replaceState(null, '', paramsUrl(module, params)); }, [module, params]);

  const open = (next: Partial<Params>) => setState(resolve(module, { ...params, ...next }));

  return (
    <article class="numeric">
      <p><a href="/numerici">Tutti gli esercizi numerici</a></p>
      <h1>{MODULES[module].title}</h1>
      <Controls module={module} state={state} open={open} />
      <Attempted
        key={paramsUrl(module, params)} module={module} state={state}
        another={() => { open({ seed: randomSeed() }); document.documentElement.scrollIntoView?.(); }}
      />
    </article>
  );
}

interface State {
  /** Variante, difficoltà e seed scelti (la variante può essere `any`). */
  params: Params;
  instance: AnyInstance;
  /** Variante dell'istanza mostrata. */
  variant: string;
}

function resolve(module: ModuleId, params: Params): State {
  const found = findInstance(module, params.variant, params.difficulty, params.seed);
  return { params: { ...params, seed: found.seed }, instance: found.instance, variant: found.variant };
}

function Controls({ module, state, open }: { module: ModuleId; state: State; open(p: Partial<Params>): void }) {
  const { params } = state;
  const [seed, setSeed] = useState(String(params.seed));
  useEffect(() => setSeed(String(params.seed)), [params]);
  return (
    <form
      class="controls"
      onSubmit={(e) => {
        e.preventDefault();
        const n = parseSeed(seed);
        if (n === null) setSeed(String(params.seed));
        else open({ seed: n });
      }}
    >
      <label>Variante{' '}
        <select value={params.variant} onChange={(e) => open({ variant: e.currentTarget.value })}>
          <option value="any">Casuale</option>
          {Object.entries(MODULES[module].variants).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </label>
      <label>Difficoltà{' '}
        <select
          value={String(params.difficulty)} disabled={params.variant === BELADY}
          onChange={(e) => open({ difficulty: Number(e.currentTarget.value) as Difficulty })}
        >
          <option value="1">1</option><option value="2">2</option><option value="3">3</option>
        </select>
      </label>
      <label>Seed{' '}
        <input type="text" inputMode="numeric" size={9} value={seed} onInput={(e) => setSeed(e.currentTarget.value)} />
      </label>
      <button type="submit">Apri</button>
      <button type="button" onClick={() => open({ seed: randomSeed() })}>Nuovo esercizio</button>
    </form>
  );
}

type Save = 'no' | 'saving' | 'saved' | 'failed';

/** Un'istanza con la sua correzione: cambiando esercizio si riparte da capo. */
function Attempted({ module, state, another }: { module: ModuleId; state: State; another(): void }) {
  const { instance, variant } = state;
  const exercise = useMemo(() => exerciseOf(module, variant, instance), [instance]);
  const id = useMemo(() => instanceId(module, instance), [instance]);
  const [results, setResults] = useState<FieldResult[] | null>(null);
  /** Dall'ultima correzione un campo è cambiato: il riepilogo non vale più. */
  const [edited, setEdited] = useState(false);
  const [repeated, setRepeated] = useState(false);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [status, setStatus] = useState<Save>('no');
  const [before] = useState(() => readMark(id));
  const started = useRef(Date.now());
  const pending = useRef<Omit<Attempt, 'at'> | null>(before?.state === 'pending' ? before.attempt : null);
  const solution = useRef<HTMLDivElement>(null);

  const follow = (running: Promise<void>) => {
    setStatus('saving');
    running.then(() => setStatus('saved'), () => setStatus('failed'));
  };
  // un primo esito rimasto senza conferma si rinvia tale e quale
  useEffect(() => { if (pending.current) follow(inFlight.get(id) ?? save(id, pending.current)); }, []);

  const correct = (answer: unknown) => {
    const graded = exercise.grade(answer);
    setResults(graded);
    setEdited(false);
    // un solo tentativo per istanza: conta la prima correzione, anche se fatta in una visita precedente
    const mark = readMark(id);
    if (pending.current || (mark && mark.state !== 'seen')) {
      setRepeated(true);
      return;
    }
    pending.current = {
      kind: 'numeric',
      exerciseId: `${module}:${algoOf(module, variant, instance)}`,
      chapter: MODULES[module].chapter,
      outcome: !mark && !steps && graded.every((r) => r.ok) ? 'pass' : 'fail',
      durationMs: Math.max(0, Math.round(Date.now() - started.current)),
      simulationId: null,
    };
    writeMark(id, pending.current);
    follow(save(id, pending.current));
  };

  const reveal = () => {
    const mark = readMark(id);
    if (!mark) writeMark(id, 'seen');
    setSteps(exercise.steps());
  };
  useEffect(() => {
    if (!steps) return;
    solution.current?.scrollIntoView?.({ block: 'start' });
    solution.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [steps]);

  const right = results?.filter((r) => r.ok).length;
  const fields = (n: number) => n === 1 ? '1 campo' : `${n} campi`;
  return (
    <>
      <p class="task" data-testid="task">{task(module, variant, instance)}</p>
      {before?.state === 'corrected' &&
        <p class="hint">Questo esercizio è già registrato: rifarlo non aggiunge tentativi.</p>}
      {before?.state === 'pending' && status !== 'saved' &&
        <p class="hint">La prima correzione di questo esercizio conta già: rifarlo non aggiunge tentativi.</p>}
      {before?.state === 'seen' &&
        <p class="hint">Di questo esercizio hai già visto la soluzione o i valori attesi: non conterà come superato.</p>}

      <ExerciseContext.Provider value={{ rules: exercise.convention, id, onEdit: () => setEdited(true) }}>
        {exercise.form(correct, results)}
      </ExerciseContext.Provider>

      {results && !edited && (
        <>
          <p class={`summary ${right === results.length ? 'ok' : 'ko'}`} role="status">
            {right === results.length
              ? `✓ Tutto corretto: ${fields(right)} su ${results.length}.`
              : `✗ ${right === 1 ? '1 campo corretto' : `${right} campi corretti`} su ${results.length} `
                + '(il valore atteso è scritto sotto ogni campo errato).'}
          </p>
          {repeated && <p class="hint">Conta la prima correzione: questa non cambia l'esito registrato.</p>}
        </>
      )}
      {status === 'saved' && <p class="hint">Tentativo salvato.</p>}
      {status === 'failed' && (
        <p class="error" role="alert">
          Tentativo non salvato.{' '}
          <button type="button" onClick={() => follow(save(id, pending.current!))}>Riprova a salvare</button>
        </p>
      )}
      {results && <div class="actions"><button type="button" onClick={another}>Un altro esercizio</button></div>}

      <div class="actions">
        <button type="button" onClick={reveal}>Soluzione passo passo</button>
        {!results && !steps && <span class="hint">Se la apri prima di correggere, l'esercizio non conta come superato.</span>}
      </div>
      <div ref={solution}>{steps && <StepsView steps={steps} summary={exercise.summary?.()} />}</div>
    </>
  );
}

/** La parte di `exerciseId` dopo il modulo. */
function algoOf(module: ModuleId, variant: string, instance: AnyInstance): string {
  if (module !== 'banker') return variant;
  const i = instance as BankerInstance;
  return i.request ? `${i.mode}-request` : i.mode;
}
