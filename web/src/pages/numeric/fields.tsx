/** Campi compilabili dei form numerici: stato comune, esito accanto al campo, tastiera. */
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useRef, useState } from 'preact/hooks';
import type { FieldResult } from '@so/shared';
import { readAnswers, writeAnswers } from './instance.ts';

export interface NumericFormProps<I, A> {
  instance: I;
  onSubmit(a: A): void;
  results: FieldResult[] | null;
}

export type Values = Record<string, string>;

/** Campi tenuti da chi mostra il form (la prova d'esame li salva con il resto del lavoro). */
export interface OwnFields { values: Values; set(field: string, value: string): void }

/**
 * Ciò che la pagina passa ai form: convenzioni da mostrare, istanza, avviso di modifica. Con `own` il form
 * non tiene né salva nulla da sé.
 */
export const ExerciseContext = createContext<{ rules: string[]; id: string | null; onEdit(): void; own?: OwnFields }>(
  { rules: [], id: null, onEdit: () => {} },
);

/** Le convenzioni, in un blocco compatto che ogni form mette dopo i dati e prima delle risposte. */
export function Rules() {
  const { rules } = useContext(ExerciseContext);
  if (rules.length === 0) return null;
  return (
    <section class="convention" aria-label="Convenzioni">
      <h2>Convenzioni</h2>
      <ul>{rules.map((c) => <li key={c}>{c}</li>)}</ul>
    </section>
  );
}

export function useFields(results: FieldResult[] | null) {
  const { id, onEdit, own } = useContext(ExerciseContext);
  const [mine, setValues] = useState<Values>(() => id === null ? {} : readAnswers(id));
  const values = own?.values ?? mine;
  /** Tasto da ignorare se è il prossimo: la seconda lettera di «sì» o «no», scritta dopo l'avanzamento. */
  const swallow = useRef<RegExp | null>(null);
  /** I valori com'erano all'ultima correzione: un campo modificato dopo perde il suo esito. */
  const graded = useRef<{ results: FieldResult[]; values: Values; byField: Map<string, FieldResult> } | null>(null);
  if (results && graded.current?.results !== results)
    graded.current = { results, values, byField: new Map(results.map((r) => [r.field, r])) };
  if (!results) graded.current = null;
  return {
    values,
    swallow,
    set(field: string, value: string) {
      onEdit();
      if (own) return own.set(field, value);
      setValues((v) => {
        const next = { ...v, [field]: value };
        if (id !== null) writeAnswers(id, next);
        return next;
      });
    },
    result(field: string): FieldResult | undefined {
      const g = graded.current;
      return g && (g.values[field] ?? '') === (values[field] ?? '') ? g.byField.get(field) : undefined;
    },
  };
}

export type Fields = ReturnType<typeof useFields>;

/** Posizione in una griglia navigabile con le frecce. */
export interface At { row: number; col: number }

/** Come si mostra il valore atteso: il trattino di «vuoto» è quello lungo. */
const show = (expected: string) => expected === '-' ? '–' : expected;

const idOf = (field: string) => `mark-${field.replace(/[^\w]+/g, '-')}`;

function Marked({ result, field, children }: {
  result: FieldResult | undefined; field: string; children: ComponentChildren;
}) {
  if (!result) return <span class="field">{children}</span>;
  return (
    <span
      class={`field ${result.ok ? 'ok' : 'ko'}`} data-testid={result.ok ? 'field-ok' : 'field-wrong'}
      title={result.ok ? 'corretto' : `atteso: ${show(result.expected)}`}
    >
      {children}
      <span class="mark" id={idOf(field)}>
        {result.ok ? <>✓<span class="sr-only"> corretto</span></>
          : <>✗ <span class="sr-only">errato, atteso </span>{show(result.expected)}</>}
      </span>
    </span>
  );
}

/** Attributi comuni a input e select: nome del campo, esito, posizione in griglia. */
const attrs = (f: Fields, field: string, label: string, at?: At) => {
  const result = f.result(field);
  return {
    'data-field': field,
    'aria-label': label,
    'aria-invalid': result ? !result.ok : undefined,
    'aria-describedby': result ? idOf(field) : undefined,
    'data-row': at?.row,
    'data-col': at?.col,
  };
};

export function TextField({ f, field, label, at, size = 4, numeric, normalize, onType }: {
  f: Fields; field: string; label: string; at?: At; size?: number; numeric?: boolean;
  /** Per le celle da un tasto: il valore dato dal testo appena scritto, o null se va ignorato. */
  normalize?(typed: string, current: string): string | null;
  /** Chiamata dopo aver scritto un valore non vuoto (per passare da soli al campo dopo). */
  onType?(input: HTMLInputElement, typed: string): void;
}) {
  return (
    <Marked result={f.result(field)} field={field}>
      <input
        type="text" inputMode={numeric ? 'numeric' : undefined} autocomplete="off" spellcheck={false}
        size={size} placeholder="…" {...attrs(f, field, label, at)} value={f.values[field] ?? ''}
        onFocus={(e) => e.currentTarget.select()}
        onInput={(e) => {
          const input = e.currentTarget;
          const { inputType, data } = e as unknown as { inputType?: string; data?: string | null };
          const typed = data || input.value;
          let value = input.value;
          // in una cella da un tasto il valore vecchio non conta: cancellare svuota, scrivere sostituisce
          if (normalize) {
            const current = f.values[field] ?? '';
            const next = inputType?.startsWith('delete') ? '' : normalize(typed, current);
            if (next === null) {
              input.value = current;
              input.select();
              return;
            }
            value = input.value = next;
          }
          f.set(field, value);
          if (value !== '') onType?.(input, typed);
        }}
      />
    </Marked>
  );
}

export function SelectField({ f, field, label, at, options }: {
  f: Fields; field: string; label: string; at?: At; options: readonly (readonly [value: string, text: string])[];
}) {
  return (
    <Marked result={f.result(field)} field={field}>
      <select
        {...attrs(f, field, label, at)} class={f.values[field] ? undefined : 'blank'}
        value={f.values[field] ?? ''} onChange={(e) => f.set(field, e.currentTarget.value)}
      >
        <option value="">?</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </Marked>
  );
}

export const YES_NO = [['sì', 'sì'], ['no', 'no']] as const;

/** Sposta il fuoco sulla cella (row, col) della stessa griglia; false se non c'è. */
export function focusCell(from: Element, row: number, col: number): boolean {
  const cell = from.closest('[data-grid]')?.querySelector<HTMLElement>(`[data-row="${row}"][data-col="${col}"]`);
  cell?.focus();
  return !!cell;
}

/**
 * Il campo compilabile `step` posti più in là, nell'ordine `order` o in quello di lettura;
 * false se non c'è.
 */
export function focusNext(from: HTMLElement, order?: string[], step = 1): boolean {
  const all = [...from.closest('form')?.querySelectorAll<HTMLElement>('[data-field]') ?? []];
  const byName = new Map(all.map((e) => [e.dataset.field!, e]));
  const fields = order ? order.flatMap((n) => byName.get(n) ?? []) : all;
  const at = fields.indexOf(from);
  const next = at < 0 ? undefined : fields[at + step];
  next?.focus();
  return !!next;
}

/** Passa alla cella (row, col); oltre l'ultima, al campo successivo. */
export function advanceTo(from: HTMLElement, row: number, col: number): void {
  if (!focusCell(from, row, col)) focusNext(from);
}

/** In una casella di testo le frecce orizzontali lasciano la cella solo dal bordo (o con tutto selezionato). */
function atEdge(input: HTMLInputElement, key: string): boolean {
  const { selectionStart: a, selectionEnd: b, value } = input;
  if (a === 0 && b === value.length) return true;
  return a === b && a === (key === 'ArrowLeft' ? 0 : value.length);
}

const STEP: Record<string, [number, number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

function arrows(e: KeyboardEvent): void {
  const target = e.target as HTMLElement;
  const step = STEP[e.key];
  const { row, col } = target.dataset;
  if (!step || row === undefined || col === undefined || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  // nelle select su e giù cambiano il valore, come ci si aspetta
  if (target instanceof HTMLSelectElement && step[0] !== 0) return;
  if (target instanceof HTMLInputElement && step[1] !== 0 && !atEdge(target, e.key)) return;
  focusCell(target, Number(row) + step[0], Number(col) + step[1]);
  e.preventDefault(); // anche al bordo: in una select sinistra/destra cambierebbero il valore
}

export const blanks = (names: string[], values: Values): number => names.filter((n) => !values[n]?.trim()).length;
export const toFill = (n: number): string => `${n} ${n === 1 ? 'campo' : 'campi'} da compilare`;

/**
 * Il form di un esercizio. Si corregge solo col pulsante o con Ctrl+Invio: un Invio scappato non deve
 * registrare il tentativo, quindi passa al campo successivo. Senza `onSubmit` (prova d'esame) non si corregge.
 */
export function FormShell({ children, fields, names, order, onSubmit }: {
  children: ComponentChildren; fields: Fields; names: string[]; onSubmit?: () => void;
  /** Ordine di Tab e Invio, se diverso da quello di lettura. */
  order?: string[];
}) {
  const blank = blanks(names, fields.values);
  return (
    <form
      class="numeric-form" onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}
      onMouseDown={() => { fields.swallow.current = null; }}
      onKeyDownCapture={(e) => {
        // prima dei gestori delle singole celle
        if (e.key === 'Shift' || e.key === 'CapsLock') return;
        const skip = fields.swallow.current;
        fields.swallow.current = null;
        if (skip?.test(e.key) && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onKeyDown={(e) => {
        const target = e.target as HTMLElement;
        if (e.key === 'Tab' && order) {
          if (focusNext(target, order, e.shiftKey ? -1 : 1)) e.preventDefault();
          return;
        }
        if (e.key === 'Enter' && !(target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) onSubmit?.();
          else focusNext(target, order);
        } else if (!e.defaultPrevented) arrows(e);
      }}
    >
      {children}
      <div class="actions">
        {onSubmit && <button type="submit" class="primary">Correggi</button>}
        <span class="hint">
          {blank === 0 ? 'Tutti i campi compilati' : toFill(blank)}
        </span>
      </div>
    </form>
  );
}
