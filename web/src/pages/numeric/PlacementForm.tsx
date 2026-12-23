import type { PlacementAnswer, PlacementInstance } from '@so/shared';
import { advanceTo, FormShell, Rules, SelectField, TextField, useFields, type NumericFormProps } from './fields.tsx';
import { asChoice, asInt } from './instance.ts';

export function PlacementForm({ instance, onSubmit, results }: NumericFormProps<PlacementInstance, PlacementAnswer>) {
  const f = useFields(results);
  const { holes, requests } = instance;
  const assigned = requests.map((_, k) => `assignments[${k}]`);
  const after = holes.map((_, j) => `holesAfter[${j}]`);
  const options = [...holes.map((_, j) => [String(j), `buco ${j}`] as const), ['-', '– (non entra)'] as const];

  const submit = () => onSubmit({
    assignments: assigned.map((n) => asChoice(f.values[n])),
    holesAfter: after.map((n) => asInt(f.values[n])),
  });

  /** La cifra di un buco (o «-») sceglie e passa alla richiesta dopo. */
  const type = (e: KeyboardEvent, k: number) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const value = /^[-–]$/.test(e.key) ? '-' : options.find(([v]) => v === e.key)?.[0];
    if (value === undefined) return;
    e.preventDefault();
    f.set(assigned[k]!, value);
    advanceTo(e.target as HTMLElement, k + 1, 0);
  };

  return (
    <FormShell fields={f} names={[...assigned, ...after]} onSubmit={submit}>
      <div class="scroll">
        <table class="numeric-table" aria-label="Buchi liberi">
          <tbody>
            <tr><th>Buco</th>{holes.map((_, j) => <td key={j}>{j}</td>)}</tr>
            <tr><th>Dimensione</th>{holes.map((h, j) => <td key={j}>{h}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <p>Richieste, nell'ordine: <span class="refs">{requests.map((r, k) => <span key={k}>{r}</span>)}</span></p>
      <Rules />

      <h3>Dove va ogni richiesta</h3>
      <p class="hint">Con la tastiera: il numero del buco o «-» e si passa alla richiesta dopo.</p>
      <div class="scroll">
        <table class="numeric-table" data-grid>
          <thead><tr><th>Richiesta</th><th>Dimensione</th><th>Buco assegnato</th></tr></thead>
          <tbody>
            {requests.map((size, k) => (
              <tr key={k} onKeyDown={(e) => type(e, k)}>
                <th>{k}</th>
                <td>{size}</td>
                <td><SelectField f={f} field={assigned[k]!} label={`Buco della richiesta ${k} (${size})`} at={{ row: k, col: 0 }} options={options} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Dimensioni dei buchi alla fine</h3>
      <div class="scroll">
        <table class="numeric-table" data-grid>
          <thead><tr><th>Buco</th>{holes.map((_, j) => <th key={j}>{j}</th>)}</tr></thead>
          <tbody>
            <tr>
              <th>Libero</th>
              {after.map((name, j) => (
                <td key={name}><TextField f={f} field={name} label={`Spazio libero finale del buco ${j}`} at={{ row: 0, col: j }} numeric /></td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </FormShell>
  );
}
