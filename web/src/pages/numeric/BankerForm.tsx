import { bankerFields, type BankerAnswer, type BankerInstance } from '@so/shared';
import { FormShell, Rules, SelectField, TextField, useFields, YES_NO, type NumericFormProps } from './fields.tsx';
import { asBool, asInt, asSequence } from './instance.ts';

const RESOURCES = 'ABCDEFG';

export function BankerForm({ instance: i, onSubmit, results }: NumericFormProps<BankerInstance, BankerAnswer>) {
  const f = useFields(results);
  const asked = bankerFields(i);

  // la risorsa singola è il caso con una sola colonna, senza indice nel nome del campo
  const single = i.mode === 'single';
  const rows = i.mode === 'single'
    ? i.procs.map((p) => ({ id: p.id, max: [p.max], loan: [p.loan] }))
    : i.max.map((max, k) => ({ id: `P${k}`, max, loan: i.allocation[k]! }));
  const columns = rows[0]!.max.map((_, j) => ({ j, name: single ? '' : ` ${RESOURCES[j]}` }));
  const claim = (k: number, j: number) => single ? `claims[${k}]` : `claims[${k}][${j}]`;
  const available = (j: number) => single ? 'available' : `available[${j}]`;

  const names = [
    ...columns.map(({ j }) => available(j)),
    ...rows.flatMap((_, k) => columns.map(({ j }) => claim(k, j))),
    // chi risponde «unsafe» lascia la sequenza vuota: non è un campo da compilare
    ...asked.filter((a) => a === 'safe' || a === 'requestGranted' || (a === 'sequence' && f.values.safe !== 'no')),
  ];

  const submit = () => {
    const a = (name: string) => asInt(f.values[name]);
    onSubmit({
      available: single ? a('available') : columns.map(({ j }) => a(available(j))),
      claims: single ? rows.map((_, k) => a(claim(k, 0))) : rows.map((_, k) => columns.map(({ j }) => a(claim(k, j)))),
      ...(asked.includes('safe') && { safe: asBool(f.values.safe) }),
      sequence: asSequence(f.values.sequence),
      ...(asked.includes('requestGranted') && { requestGranted: asBool(f.values.requestGranted) }),
    });
  };

  const request = i.mode === 'single'
    ? i.request && { proc: i.request.proc, amount: String(i.request.amount) }
    : i.request && { proc: `P${i.request.proc}`, amount: `(${i.request.vector.join(', ')})` };

  return (
    <FormShell fields={f} names={names} onSubmit={submit}>
      {i.mode === 'single'
        ? <p>Un solo tipo di risorsa, <strong>t = {i.t}</strong> unità in tutto.</p>
        : <p>Disponibili: <strong>a = ({i.available.join(', ')})</strong> per le risorse {columns.map((c) => RESOURCES[c.j]).join(', ')}.</p>}
      {request && <p class="request">Richiesta: <strong>{request.proc}</strong> chiede <strong>{request.amount}</strong>.</p>}
      <Rules />

      <div class="scroll">
        <table class="numeric-table" data-grid aria-label="Stato">
          <thead>
            <tr>
              <th>Processo</th>
              {columns.map(({ j, name }) => <th key={j}>max{name}</th>)}
              {columns.map(({ j, name }) => <th key={j}>loan{name}</th>)}
              {columns.map(({ j, name }) => <th key={j}>claim{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, k) => (
              <tr key={r.id}>
                <th>{r.id}</th>
                {r.max.map((x, j) => <td key={j}>{x}</td>)}
                {r.loan.map((x, j) => <td key={j}>{x}</td>)}
                {columns.map(({ j, name }) => (
                  <td key={j}>
                    <TextField f={f} field={claim(k, j)} label={`claim${name} di ${r.id}`} at={{ row: k, col: j }} size={2} numeric />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th>Disponibili</th>
              <td colSpan={columns.length * 2} />
              {columns.map(({ j, name }) => (
                <td key={j}>
                  <TextField f={f} field={available(j)} label={`Disponibili${name}`} at={{ row: rows.length, col: j }} size={2} numeric />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {asked.includes('safe') && <p>Lo stato è safe? <SelectField f={f} field="safe" label="Stato safe" options={YES_NO} /></p>}
      <p>
        Sequenza sicura: <TextField f={f} field="sequence" label="Sequenza sicura" size={24} />
        <span class="hint">
          {' '}i processi nell'ordine, separati da spazi o virgole (bastano i numeri)
          {asked.includes('safe') && '; lascia vuoto se lo stato è unsafe'}
        </span>
      </p>
      {results?.some((r) => r.field === 'sequence' && !r.ok && r.expected !== 'vuota') &&
        <p class="hint">La sequenza indicata come attesa è un esempio: vale qualunque sequenza sicura.</p>}
      {asked.includes('requestGranted') &&
        <p>La richiesta va concessa? <SelectField f={f} field="requestGranted" label="Richiesta concessa" options={YES_NO} /></p>}
    </FormShell>
  );
}
