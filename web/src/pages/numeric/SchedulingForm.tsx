import { useMemo } from 'preact/hooks';
import { solveScheduling, type SchedAnswer, type SchedInstance } from '@so/shared';
import { advanceTo, FormShell, SelectField, TextField, useFields, type NumericFormProps } from './fields.tsx';
import { asNumber } from './instance.ts';

const STATS = [
  ['completion', 'Completamento'], ['turnaround', 'Turnaround'], ['waiting', 'Attesa'], ['response', 'Risposta'],
] as const;
const AVERAGES = STATS.slice(1) as readonly (readonly ['turnaround' | 'waiting' | 'response', string])[];

export function SchedulingForm({ instance, onSubmit, results }: NumericFormProps<SchedInstance, SchedAnswer>) {
  const f = useFields(results);
  // la lunghezza del Gantt è quella della soluzione: caselle in più sarebbero errate
  const length = useMemo(() => solveScheduling(instance).timeline.length, [instance]);
  const slots = Array.from({ length }, (_, t) => `timeline[${t}]`);
  const ids = instance.procs.map((p) => p.id);
  const options = [...ids.map((id) => [id, id] as const), ['-', '–'] as const];
  const names = [
    ...slots, ...ids.flatMap((id) => STATS.map(([k]) => `${id}.${k}`)), ...AVERAGES.map(([k]) => `avg.${k}`),
  ];

  const submit = () => onSubmit({
    timeline: slots.map((n) => f.values[n] === '-' ? null : f.values[n] ?? ''),
    perProc: Object.fromEntries(ids.map((id) =>
      [id, Object.fromEntries(STATS.map(([k]) => [k, asNumber(f.values[`${id}.${k}`])]))])),
    avg: Object.fromEntries(AVERAGES.map(([k]) => [k, asNumber(f.values[`avg.${k}`])])),
  });

  /** Sulle caselle del Gantt: la cifra sceglie il processo e passa alla casella dopo. */
  const type = (e: KeyboardEvent, t: number) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const cell = e.target as HTMLElement;
    const id = /^[1-9]$/.test(e.key) ? ids.find((x) => x === `P${e.key}`) : /^[-–]$/.test(e.key) ? '-' : undefined;
    if (id !== undefined) {
      f.set(slots[t]!, id);
      advanceTo(cell, 0, t + 1);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      f.set(slots[t]!, '');
    } else return;
    e.preventDefault();
  };

  return (
    <FormShell fields={f} names={names} onSubmit={submit}>
      <table class="numeric-table" aria-label="Processi">
        <thead><tr><th>Processo</th><th>Arrivo</th><th>Burst</th></tr></thead>
        <tbody>
          {instance.procs.map((p) => <tr key={p.id}><th>{p.id}</th><td>{p.arrival}</td><td>{p.burst}</td></tr>)}
        </tbody>
      </table>

      <h3>Diagramma di Gantt</h3>
      <p class="hint">
        La casella t è l'unità di tempo [t, t+1). Con la tastiera: 1–{ids.length} scrive il processo e avanza,
        «-» CPU inattiva, frecce ← → per spostarsi.
      </p>
      <div class="gantt" data-grid>
        {slots.map((name, t) => (
          <div class="slot" key={name} onKeyDown={(e) => type(e, t)}>
            <span class="time">{t}</span>
            <SelectField f={f} field={name} label={`Unità di tempo ${t}`} at={{ row: 0, col: t }} options={options} />
          </div>
        ))}
      </div>

      <h3>Tempi per processo</h3>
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
    </FormShell>
  );
}
