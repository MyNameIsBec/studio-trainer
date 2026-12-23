/** Campi compilabili dei form numerici: stato comune, esito accanto al campo, tastiera. */
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { FieldResult } from '@so/shared';

export interface NumericFormProps<I, A> {
  instance: I;
  onSubmit(a: A): void;
  results: FieldResult[] | null;
}

export type Values = Record<string, string>;

export function useFields(results: FieldResult[] | null) {
  const [values, setValues] = useState<Values>({});
  /** I valori com'erano all'ultima correzione: un campo modificato dopo perde il suo esito. */
  const graded = useRef<{ results: FieldResult[]; values: Values; byField: Map<string, FieldResult> } | null>(null);
  if (results && graded.current?.results !== results)
    graded.current = { results, values, byField: new Map(results.map((r) => [r.field, r])) };
  if (!results) graded.current = null;
  return {
    values,
    set: (field: string, value: string) => setValues((v) => ({ ...v, [field]: value })),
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
  /** Per le celle da un solo tasto: riduce al valore il carattere appena scritto. */
  normalize?(s: string): string;
  /** Chiamata dopo aver scritto un valore non vuoto (per passare da soli al campo dopo). */
  onType?(input: HTMLInputElement): void;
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
          // in una cella da un tasto il valore vecchio non conta: cancellare svuota, scrivere sostituisce
          const value = !normalize ? input.value
            : inputType?.startsWith('delete') ? '' : normalize(data || input.value);
          input.value = value;
          f.set(field, value);
          if (value !== '') onType?.(input);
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

/** Il campo compilabile successivo, nell'ordine di lettura. */
export function focusNext(from: HTMLElement): void {
  const all = [...from.closest('form')?.querySelectorAll<HTMLElement>('[data-field]') ?? []];
  all[all.indexOf(from) + 1]?.focus();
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

/**
 * Il form di un esercizio. Si corregge solo col pulsante o con Ctrl+Invio: un Invio scappato non deve
 * registrare il tentativo, quindi passa al campo successivo.
 */
export function FormShell({ children, fields, names, onSubmit }: {
  children: ComponentChildren; fields: Fields; names: string[]; onSubmit(): void;
}) {
  const blank = names.filter((n) => !fields.values[n]?.trim()).length;
  return (
    <form
      class="numeric-form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}
      onKeyDown={(e) => {
        const target = e.target as HTMLElement;
        if (e.key === 'Enter' && !(target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) onSubmit();
          else focusNext(target);
        } else if (!e.defaultPrevented) arrows(e);
      }}
    >
      {children}
      <div class="actions">
        <button type="submit" class="primary">Correggi</button>
        <span class="hint">
          {blank === 0 ? 'Tutti i campi compilati' : `${blank} ${blank === 1 ? 'campo' : 'campi'} da compilare`}
        </span>
      </div>
    </form>
  );
}
