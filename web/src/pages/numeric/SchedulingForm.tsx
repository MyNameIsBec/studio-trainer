import type { SchedAnswer, SchedInstance } from '@so/shared';
import { advanceTo, FormShell, Rules, SelectField, TextField, useFields, type NumericFormProps } from './fields.tsx';
import { asInt, asNumber } from './instance.ts';

const STATS = [
  ['completion', 'Completamento'], ['turnaround', 'Turnaround'], ['waiting', 'Attesa'], ['response', 'Risposta'],
] as const;
const AVERAGES = STATS.slice(1) as readonly (readonly ['turnaround' | 'waiting' | 'response', string])[];

export function SchedulingForm({ instance, onSubmit, results }: NumericFormProps<SchedInstance, SchedAnswer>) {
  const f = useFields(results);
  // Le caselle non devono dire quanto dura la simulazione: bastano sempre (ultimo arrivo + somma dei
  // burst), arrotondate a 5. Quelle vuote in coda non si inviano.
  const bound = instance.procs.reduce((sum, p) => sum + p.burst, 0) + Math.max(...instance.procs.map((p) => p.arrival));
  const length = Math.ceil(bound / 5) * 5;
  const slots = Array.from({ length }, (_, t) => `timeline[${t}]`);
  const ids = instance.procs.map((p) => p.id);
  const options = [...ids.map((id) => [id, id] as const), ['-', '–'] as const];
  // fra i campi da compilare contano le caselle fino all'ultima riempita (almeno la prima)
  const last = slots.reduce((end, n, t) => f.values[n] ? t + 1 : end, 0);
  const names = [
    ...slots.slice(0, Math.max(last, 1)), ...ids.flatMap((id) => STATS.map(([k]) => `${id}.${k}`)), ...AVERAGES.map(([k]) => `avg.${k}`),
  ];

  const submit = () => onSubmit({
    timeline: slots.slice(0, last).map((n) => f.values[n] === '-' ? null : f.values[n] ?? ''),
    perProc: Object.fromEntries(ids.map((id) =>
      [id, Object.fromEntries(STATS.map(([k]) => [k, asInt(f.values[`${id}.${k}`])]))])),
    avg: Object.fromEntries(AVERAGES.map(([k]) => [k, asNumber(f.values[`avg.${k}`])])),
  });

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

  return (
    <FormShell fields={f} names={names} onSubmit={submit}>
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
      <p class="hint">
        La casella t è l'unità di tempo [t, t+1): lascia vuote quelle dopo la fine. Con la tastiera: 1–{ids.length} scrive il processo e avanza,
        «-» CPU inattiva, frecce ← → per spostarsi,
        Invio su una casella vuota dopo la fine per passare ai tempi.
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
    </FormShell>
  );
}
