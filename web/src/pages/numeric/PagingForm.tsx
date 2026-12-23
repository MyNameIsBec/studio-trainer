import type { BeladyInstance, BeladySolution, PagingAnswer, PagingInstance } from '@so/shared';
import {
  advanceTo, FormShell, Rules, SelectField, TextField, useFields, YES_NO, type NumericFormProps,
} from './fields.tsx';
import { asBool, asCell, asInt, toYesNo } from './instance.ts';

export function PagingForm({ instance, onSubmit, results }: NumericFormProps<PagingInstance, PagingAnswer>) {
  const f = useFields(results);
  const { refs, frames, algo } = instance;
  const slots = Array.from({ length: frames }, (_, j) => j);
  const cell = (k: number, j: number) => `rows[${k}].frames[${j}]`;
  const names = [...refs.flatMap((_, k) => [...slots.map((j) => cell(k, j)), `rows[${k}].fault`]), 'faults'];

  const submit = () => onSubmit({
    rows: refs.map((_, k) => ({
      fault: asBool(f.values[`rows[${k}].fault`]),
      frames: slots.map((j) => asCell(f.values[cell(k, j)])),
    })),
    faults: asInt(f.values.faults),
  });

  /** Si compila per colonne, come sugli appunti: giù fino a «Fault?», poi il riferimento dopo. */
  const advance = (from: HTMLElement, k: number, row: number) =>
    row < frames ? advanceTo(from, row + 1, k) : advanceTo(from, 0, k + 1);

  const pages = new Set(refs.map((r) => r.page.toUpperCase()));
  /** Nelle celle dei frame valgono solo le pagine dei riferimenti e il trattino. */
  const page = (typed: string) => {
    const c = typed.slice(-1).toUpperCase();
    return /^[-–—−]$/.test(c) ? '-' : pages.has(c) ? c : null;
  };
  /** La seconda lettera di «sì» e di «no» è anche il nome di una pagina? Allora va aspettata. */
  const clash = { sì: pages.has('I'), no: pages.has('O') };
  const second = { sì: /^[iì]$/i, no: /^o$/i };
  const yesNo = (typed: string, current: string) =>
    toYesNo(typed) || ((current === 'sì' || current === 'no') && second[current].test(typed) ? current : null);
  const afterFault = (input: HTMLInputElement, typed: string, k: number) => {
    const value = input.value as 'sì' | 'no';
    const first = /^[sn]$/i.test(typed);
    if (first && clash[value]) return;
    advance(input, k, frames);
    if (first) f.swallow.current = second[value];
  };

  return (
    <FormShell fields={f} names={names} order={names} onSubmit={submit}>
      <p>
        <strong>{frames} frame</strong>, inizialmente vuoti. Riferimenti:{' '}
        <span class="refs">
          {refs.map((r, k) => (
            <span key={k}>{r.page}{r.write && <sup title="scrittura" class="write">W</sup>}</span>
          ))}
        </span>
        {algo === 'NUR' && <span class="hint"> (W = scrittura)</span>}
      </p>
      <Rules />
      <p class="hint">
        Scrivi la pagina di ogni frame («-» se vuoto) e s o n in «Fault?»: si passa da soli alla cella dopo.
        «=» ricopia la cella a sinistra, le frecce spostano.
      </p>
      <div class="scroll">
        <table class="numeric-table trace" data-grid>
          <thead>
            <tr>
              <th>Rif.</th>
              {refs.map((r, k) => (
                <th key={k}><small>{k + 1}</small><br />{r.page}{r.write && <sup class="write">W</sup>}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((j) => (
              <tr key={j}>
                <th>Frame {j}</th>
                {refs.map((_, k) => (
                  <td key={k} onKeyDown={(e) => {
                    if (e.key !== '=') return;
                    e.preventDefault();
                    if (k === 0) return;
                    f.set(cell(k, j), f.values[cell(k - 1, j)] ?? '');
                    advance(e.target as HTMLElement, k, j);
                  }}>
                    <TextField
                      f={f} field={cell(k, j)} label={`Riferimento ${k + 1}, frame ${j}`} at={{ row: j, col: k }} size={1}
                      normalize={page} onType={(input) => advance(input, k, j)}
                    />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th>Fault?</th>
              {refs.map((_, k) => (
                <td key={k}>
                  <TextField
                    f={f} field={`rows[${k}].fault`} label={`Riferimento ${k + 1}, page fault (s o n)`}
                    at={{ row: frames, col: k }} size={2} normalize={yesNo}
                    onType={(input, typed) => afterFault(input, typed, k)}
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p>Page fault totali: <TextField f={f} field="faults" label="Page fault totali" numeric /></p>
    </FormShell>
  );
}

export function BeladyForm({ instance, onSubmit, results }: NumericFormProps<BeladyInstance, BeladySolution>) {
  const f = useFields(results);
  const { refs, small, large } = instance;
  const submit = () => onSubmit({
    faultsSmall: asInt(f.values.faultsSmall),
    faultsLarge: asInt(f.values.faultsLarge),
    anomaly: asBool(f.values.anomaly),
  });
  return (
    <FormShell fields={f} names={['faultsSmall', 'faultsLarge', 'anomaly']} onSubmit={submit}>
      <p>Riferimenti (FIFO): <span class="refs">{refs.map((p, k) => <span key={k}>{p}</span>)}</span></p>
      <Rules />
      <p>Page fault con {small} frame: <TextField f={f} field="faultsSmall" label={`Page fault con ${small} frame`} numeric /></p>
      <p>Page fault con {large} frame: <TextField f={f} field="faultsLarge" label={`Page fault con ${large} frame`} numeric /></p>
      <p>C'è l'anomalia di Belady? <SelectField f={f} field="anomaly" label="Anomalia di Belady" options={YES_NO} /></p>
    </FormShell>
  );
}
