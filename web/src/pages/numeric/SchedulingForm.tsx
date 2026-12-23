import { asRecord, solveScheduling, type SchedAnswer, type SchedInstance, type Step } from '@so/shared';
import {
  advanceTo, blanks, FormShell, Rules, SelectField, TextField, useFields, type NumericFormProps, type Values,
} from './fields.tsx';
import { asInt, asNumber } from './instance.ts';

const STATS = [
  ['completion', 'Completamento'], ['turnaround', 'Turnaround'], ['waiting', 'Attesa'], ['response', 'Risposta'],
] as const;
const AVERAGES = STATS.slice(1) as readonly (readonly ['turnaround' | 'waiting' | 'response', string])[];

const NUMBER_LIST = new Intl.ListFormat('it');

/** La riga che dice che cosa fare. */
export function schedulingTask({ algo, quantum, mlfqQuanta = [] }: SchedInstance): string {
  const q = algo === 'RR' ? ` con quanto ${quantum}` : algo === 'MLFQ' ? ` con quanti ${NUMBER_LIST.format(mlfqQuanta.map(String))}` : '';
  return `Applica ${algo}${q} e compila la timeline e i tempi.`;
}

/** I passaggi del solutore, con il Gantt su una riga sola prima della tabella dei tempi e delle medie. */
export function schedulingSteps(i: SchedInstance): Step[] {
  const { steps, timeline } = solveScheduling(i);
  const gantt: Step = {
    text: 'Diagramma di Gantt completo.',
    table: [timeline.map((_, t) => String(t)), timeline.map((id) => id ?? '–')],
  };
  return [...steps.slice(0, -2), gantt, ...steps.slice(-2)];
}

function layout(instance: SchedInstance, values: Values) {
  // Le caselle non devono dire quanto dura la simulazione: bastano sempre (ultimo arrivo + somma dei
  // burst), arrotondate a 5. Quelle vuote in coda non si inviano.
  const bound = instance.procs.reduce((sum, p) => sum + p.burst, 0) + Math.max(...instance.procs.map((p) => p.arrival));
  const length = Math.ceil(bound / 5) * 5;
  const slots = Array.from({ length }, (_, t) => `timeline[${t}]`);
  const ids = instance.procs.map((p) => p.id);
  // fra i campi da compilare contano le caselle fino all'ultima riempita (almeno la prima)
  const last = slots.reduce((end, n, t) => values[n] ? t + 1 : end, 0);
  const names = [
    ...slots.slice(0, Math.max(last, 1)), ...ids.flatMap((id) => STATS.map(([k]) => `${id}.${k}`)), ...AVERAGES.map(([k]) => `avg.${k}`),
  ];
  return { slots, ids, last, names };
}

/** Quanti campi restano da compilare. */
export const schedulingBlanks = (instance: SchedInstance, values: Values): number =>
  blanks(layout(instance, values).names, values);

/** I campi scritti, nella forma che il correttore si aspetta. */
export function schedulingAnswer(instance: SchedInstance, values: Values): SchedAnswer {
  const { slots, ids, last } = layout(instance, values);
  return {
    timeline: slots.slice(0, last).map((n) => values[n] === '-' ? null : values[n] ?? ''),
    perProc: Object.fromEntries(ids.map((id) =>
      [id, Object.fromEntries(STATS.map(([k]) => [k, asInt(values[`${id}.${k}`])]))])) as unknown as SchedAnswer['perProc'],
    avg: Object.fromEntries(AVERAGES.map(([k]) => [k, asNumber(values[`avg.${k}`])])) as unknown as SchedAnswer['avg'],
  };
}

/** L'inverso di `schedulingAnswer`, per rimostrare una risposta consegnata; tollera quelle assenti o malformate. */
export function schedulingValues(instance: SchedInstance, answer: SchedAnswer | undefined): Values {
  const { timeline, perProc, avg } = asRecord(answer);
  const text = (x: unknown) => typeof x === 'string' || typeof x === 'number' ? String(x) : '';
  return Object.fromEntries([
    ...(Array.isArray(timeline) ? timeline : []).map((c, t) => [`timeline[${t}]`, c === null ? '-' : text(c)]),
    ...instance.procs.flatMap(({ id }) => STATS.map(([k]) => [`${id}.${k}`, text(asRecord(asRecord(perProc)[id])[k])])),
    ...AVERAGES.map(([k]) => [`avg.${k}`, text(asRecord(avg)[k])]),
  ]);
}

/** Senza `onSubmit` il form si compila ma non si corregge; `readOnly` mostra una risposta già corretta. */
export function SchedulingForm({ instance, onSubmit, results, readOnly = false }:
  Omit<NumericFormProps<SchedInstance, SchedAnswer>, 'onSubmit'> & { onSubmit?(a: SchedAnswer): void; readOnly?: boolean }) {
  const f = useFields(results);
  const { slots: all, ids, last, names } = layout(instance, f.values);
  // corretta, non servono le caselle di scorta
  const slots = readOnly ? all.filter((n) => results?.some((r) => r.field === n)) : all;
  const options = [...ids.map((id) => [id, id] as const), ['-', '–'] as const];

  /** Sulle caselle del Gantt: la cifra sceglie il processo e passa alla casella dopo. */
  const type = (e: KeyboardEvent, t: number) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const cell = e.target as HTMLElement;
    // da una casella oltre l'ultima riempita, Invio lascia il Gantt: quelle di scorta non vanno percorse
    if (e.key === 'Enter' && t >= last) {
      e.preventDefault();
      e.stopPropagation(); // altrimenti il form passerebbe alla casella dopo
      cell.closest('form')?.querySelector<HTMLElement>(`[data-field="${ids[0]}.completion"]`)?.focus();
      return;
    }
    const id = /^[1-9]$/.test(e.key) ? ids.find((x) => x === `P${e.key}`) : /^[-–]$/.test(e.key) ? '-' : undefined;
    if (id !== undefined) {
      f.set(slots[t]!, id);
      advanceTo(cell, 0, t + 1);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      f.set(slots[t]!, '');
    } else return;
    e.preventDefault();
  };

  const body = (
    <>
      <div class="scroll">
        <table class="numeric-table" aria-label="Processi">
          <thead><tr><th>Processo</th><th>Arrivo</th><th>Burst</th></tr></thead>
          <tbody>
            {instance.procs.map((p) => <tr key={p.id}><th>{p.id}</th><td>{p.arrival}</td><td>{p.burst}</td></tr>)}
          </tbody>
        </table>
      </div>

      <Rules />

      <h3>Diagramma di Gantt</h3>
      {!readOnly && (
        <p class="hint">
          La casella t è l'unità di tempo [t, t+1): lascia vuote quelle dopo la fine. Con la tastiera: 1–{ids.length} scrive il processo e avanza,
          «-» CPU inattiva, frecce ← → per spostarsi,
          Invio su una casella vuota dopo la fine per passare ai tempi.
        </p>
      )}
      <div class="gantt" data-grid>
        {slots.map((name, t) => (
          <div class="slot" key={name} onKeyDown={(e) => type(e, t)}>
            <span class="time">{t}</span>
            <SelectField f={f} field={name} label={`Unità di tempo ${t}`} at={{ row: 0, col: t }} options={options} />
          </div>
        ))}
      </div>

      <h3>Tempi per processo</h3>
      <div class="scroll">
        <table class="numeric-table" data-grid>
          <thead><tr><th>Processo</th>{STATS.map(([k, label]) => <th key={k}>{label}</th>)}</tr></thead>
          <tbody>
            {ids.map((id, row) => (
              <tr key={id}>
                <th>{id}</th>
                {STATS.map(([k, label], col) => (
                  <td key={k}>
                    <TextField f={f} field={`${id}.${k}`} label={`${label} di ${id}`} at={{ row, col }} numeric />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th>Media</th>
              <td />
              {AVERAGES.map(([k, label], col) => (
                <td key={k}>
                  <TextField f={f} field={`avg.${k}`} label={`${label} media`} at={{ row: ids.length, col: col + 1 }} numeric />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
  if (readOnly) return <fieldset disabled class="numeric-form">{body}</fieldset>;
  return (
    <FormShell fields={f} names={names} onSubmit={onSubmit && (() => onSubmit(schedulingAnswer(instance, f.values)))}>{body}</FormShell>
  );
}
