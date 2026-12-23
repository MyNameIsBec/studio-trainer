import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  banker, chapterTitle, conventionBelady, gradeBelady, paging, placement, scheduling, solveBelady, translation,
  type Attempt, type BankerInstance, type BeladyInstance, type Difficulty, type FieldResult, type PagingInstance,
  type PlacementInstance, type SchedInstance, type Step, type TranslationInstance,
} from '@so/shared';
import { api } from '../../api.ts';
import { BankerForm } from './BankerForm.tsx';
import {
  BELADY, findInstance, MODULES, paramsUrl, parseSeed, randomSeed, readMark, readParams, writeMark,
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
    case 'scheduling': return bind(scheduling, instance as SchedInstance, SchedulingForm);
    case 'paging': return bind(paging, instance as PagingInstance, PagingForm);
    case 'banker': return bind(banker, instance as BankerInstance, BankerForm);
    case 'placement': return bind(placement, instance as PlacementInstance, PlacementForm);
    case 'translation': return bind(translation, instance as TranslationInstance, TranslationForm);
  }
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
  const key = { ...state.params, variant };
  const exercise = useMemo(() => exerciseOf(module, variant, instance), [instance]);
  const [results, setResults] = useState<FieldResult[] | null>(null);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [save, setSave] = useState<Save>('no');
  const [before] = useState(() => readMark(module, key));
  const started = useRef(Date.now());
  const pending = useRef<Omit<Attempt, 'at'> | null>(null);
  const solution = useRef<HTMLDivElement>(null);

  const send = (a: Omit<Attempt, 'at'>) => {
    setSave('saving');
    // «registrato» solo a salvataggio riuscito: altrimenti, riaprendo, si riprova
    api.postAttempt(a).then(() => { writeMark(module, key, 'corrected'); setSave('saved'); }, () => setSave('failed'));
  };

  const correct = (answer: unknown) => {
    const graded = exercise.grade(answer);
    setResults(graded);
    // un solo tentativo per istanza: conta la prima correzione, anche se fatta in una visita precedente
    const mark = readMark(module, key);
    if (mark === 'corrected' || pending.current) return;
    writeMark(module, key, 'seen'); // ora i valori attesi sono visibili
    pending.current = {
      kind: 'numeric',
      exerciseId: `${module}:${algoOf(module, variant, instance)}`,
      chapter: MODULES[module].chapter,
      outcome: mark !== 'seen' && !steps && graded.every((r) => r.ok) ? 'pass' : 'fail',
      durationMs: Math.max(0, Math.round(Date.now() - started.current)),
      simulationId: null,
    };
    send(pending.current);
  };

  const reveal = () => {
    if (readMark(module, key) !== 'corrected') writeMark(module, key, 'seen');
    setSteps(exercise.steps());
  };
  useEffect(() => {
    if (!steps) return;
    solution.current?.scrollIntoView?.({ block: 'start' });
    solution.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [steps]);

  const right = results?.filter((r) => r.ok).length;
  return (
    <>
      <section class="convention" aria-label="Convenzioni">
        <h2>Convenzioni</h2>
        <ul>{exercise.convention.map((c) => <li key={c}>{c}</li>)}</ul>
      </section>
      {before === 'corrected' && <p class="hint">Questo esercizio è già registrato: rifarlo non aggiunge tentativi.</p>}
      {before === 'seen' && <p class="hint">Di questo esercizio hai già visto la soluzione o i valori attesi: non conterà come superato.</p>}

      {exercise.form(correct, results)}

      {results && (
        <p class={`summary ${right === results.length ? 'ok' : 'ko'}`} role="status">
          {right === results.length ? '✓ Tutto corretto' : '✗'} {right === 1 ? '1 campo corretto' : `${right} campi corretti`} su {results.length}
          {right !== results.length && ' (il valore atteso è scritto sotto ogni campo errato)'}.
          {save === 'saved' && <span class="hint"> Tentativo salvato.</span>}
        </p>
      )}
      {results && <div class="actions"><button type="button" onClick={another}>Un altro esercizio</button></div>}
      {save === 'failed' && (
        <p class="error" role="alert">
          Tentativo non salvato. <button type="button" onClick={() => send(pending.current!)}>Riprova a salvare</button>
        </p>
      )}

      <div class="actions">
        <button type="button" onClick={reveal}>Soluzione passo passo</button>
        {!results && !steps && <span class="hint">Se la apri prima di correggere, l'esercizio non conta come superato.</span>}
      </div>
      <div ref={solution}>{steps && <StepsView steps={steps} />}</div>
    </>
  );
}

/** La parte di `exerciseId` dopo il modulo. */
function algoOf(module: ModuleId, variant: string, instance: AnyInstance): string {
  if (module !== 'banker') return variant;
  const i = instance as BankerInstance;
  return i.request ? `${i.mode}-request` : i.mode;
}
