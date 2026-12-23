import type { TranslationAnswer, TranslationInstance } from '@so/shared';
import { FormShell, Rules, TextField, useFields, type Fields, type NumericFormProps } from './fields.tsx';
import { asChoice, asInt } from './instance.ts';

type Kind = TranslationInstance['kind'];

/** Le stesse domande per tutte le istanze di un tipo: non devono far capire l'esito. */
const QUESTIONS: Record<Kind, [field: keyof TranslationAnswer, label: string, hint?: string][]> = {
  paging: [
    ['offsetBits', 'Bit dello spiazzamento'], ['pageBits', 'Bit del numero di pagina'],
    ['p', 'Numero di pagina p'], ['d', 'Spiazzamento d'], ['frame', 'Frame', 'numero, oppure «-»'],
    ['real', 'Indirizzo reale', 'in base 10, oppure «page fault»'],
  ],
  segmentation: [['real', 'Indirizzo reale', 'in base 10, oppure «violazione»']],
  segpaging: [
    ['frame', 'Frame', 'numero, oppure «-»'],
    ['real', 'Indirizzo reale', 'in base 10, oppure «page fault» o «violazione»'],
  ],
};

function Statement({ i }: { i: TranslationInstance }) {
  if (i.kind === 'paging') {
    return (
      <>
        <p>
          Indirizzi di <strong>{i.addressBits} bit</strong>, pagine di <strong>{i.pageSize} byte</strong>.
          Indirizzo virtuale: <strong>{i.address}</strong>.
        </p>
        <p class="hint">Le pagine non elencate non sono in memoria.</p>
        <div class="scroll">
          <table class="numeric-table" aria-label="Tabella delle pagine">
            <thead><tr><th>Pagina</th><th>Frame</th></tr></thead>
            <tbody>
              {i.pageTable.flatMap((frame, p) => frame === null ? [] : [<tr key={p}><td>{p}</td><td>{frame}</td></tr>])}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  if (i.kind === 'segmentation') {
    return (
      <>
        <p>Indirizzo virtuale <strong>(s, d) = ({i.s}, {i.d})</strong>.</p>
        <div class="scroll">
          <table class="numeric-table" aria-label="Tabella dei segmenti">
            <thead><tr><th>Segmento</th><th>Base</th><th>Limite</th></tr></thead>
            <tbody>
              {i.segments.map((x, s) => <tr key={s}><td>{s}</td><td>{x.base}</td><td>{x.limit}</td></tr>)}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  return (
    <>
      <p>Pagine di <strong>{i.pageSize} byte</strong>. Indirizzo virtuale <strong>(s, p, d) = ({i.s}, {i.p}, {i.d})</strong>.</p>
      <div class="tables">
        {i.segments.map((segment, s) => (
          <div class="scroll" key={s}>
            <table class="numeric-table" aria-label={`Pagine del segmento ${s}`}>
              <caption>Segmento {s}</caption>
              <thead><tr><th>Pagina</th><th>Frame</th></tr></thead>
              <tbody>
                {segment.pageTable.map((frame, p) => <tr key={p}><td>{p}</td><td>{frame ?? '–'}</td></tr>)}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </>
  );
}

function Question({ f, field, label, hint }: { f: Fields; field: string; label: string; hint?: string }) {
  return (
    <p class="question">
      <span class="label">{label}</span>
      <TextField f={f} field={field} label={label} size={field === 'real' ? 14 : 6} />
      {hint && <span class="hint">{hint}</span>}
    </p>
  );
}

export function TranslationForm({ instance, onSubmit, results }: NumericFormProps<TranslationInstance, TranslationAnswer>) {
  const f = useFields(results);
  const questions = QUESTIONS[instance.kind];
  const submit = () => onSubmit(Object.fromEntries(questions.map(([field]) =>
    [field, field === 'frame' || field === 'real' ? asChoice(f.values[field]) : asInt(f.values[field])])));
  return (
    <FormShell fields={f} names={questions.map(([field]) => field)} onSubmit={submit}>
      <Statement i={instance} />
      <Rules />
      {questions.map(([field, label, hint]) => <Question key={field} f={f} field={field} label={label} hint={hint} />)}
    </FormShell>
  );
}
