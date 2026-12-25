import type { CheckResult, GradeReport } from '@so/shared';
import { Plots } from './Plots.tsx';

const OUTCOME = {
  pass: { label: 'Superato', cls: 'pass' },
  fail: { label: 'Non superato', cls: 'fail' },
  error: { label: 'Errore', cls: 'error' },
} as const;

/** Testo con i `nomi di codice` tra apici inversi resi come codice; il resto resta testo (i messaggi citano codice non fidato). */
function Prose({ text }: { text: string }) {
  return <>{text.split(/`([^`\n]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>;
}

/** Da qui in poi il messaggio è un elenco riga per riga: stack di un'eccezione, dump dei thread, eventi registrati. */
const DETAIL_START = /^(?:\s+at |Thread (?:fermi|non terminati) \(|Ultimi eventi \()/;

function Message({ text }: { text: string }) {
  const lines = text.split('\n');
  const at = lines.findIndex((l, i) => i > 0 && DETAIL_START.test(l));
  const prose = (at < 0 ? lines : lines.slice(0, at)).join('\n');
  return (
    <>
      <p><Prose text={prose} /></p>
      {at > 0 && <pre class="check-detail" tabIndex={0}>{lines.slice(at).join('\n')}</pre>}
    </>
  );
}

function Check({ c }: { c: CheckResult }) {
  return (
    <li class={`check ${c.passed ? 'ok' : `ko ${c.severity}`}`}>
      <strong>{c.name}</strong>
      {c.message && <Message text={c.message} />}
      {c.expected !== undefined && c.actual !== undefined && (
        <div class="compare">
          <div><h4>Atteso</h4><pre>{c.expected}</pre></div>
          <div><h4>Ottenuto</h4><pre>{c.actual}</pre></div>
        </div>
      )}
    </li>
  );
}

/** "3 controlli giusti su 19". */
export function score({ checks }: GradeReport): string {
  const n = checks.filter((c) => c.passed).length;
  return `${n} ${n === 1 ? 'controllo giusto' : 'controlli giusti'} su ${checks.length}`;
}

/**
 * `collapsePassed`: i controlli superati stanno in un riquadro chiuso, restano in vista quelli falliti.
 * `label`: l'esito a parole, se chi lo mostra ne usa altre.
 */
export function GradeReportView({ report, collapsePassed = false, label }: { report: GradeReport; collapsePassed?: boolean; label?: string }) {
  const o = OUTCOME[report.outcome];
  const failed = report.checks.filter((c) => !c.passed);
  const passed = report.checks.filter((c) => c.passed);
  // In R si lavora a pezzi: ciò che non è ancora stato creato non è un errore, e sta in un riquadro solo.
  const r = report.kind === 'r';
  const todo = r ? [...new Set(failed.flatMap((c) => c.missing ?? []))] : [];
  const wrong = r ? failed.filter((c) => c.missing === undefined) : failed;
  const list = (checks: CheckResult[]) => <ul class="checks">{checks.map((c, i) => <Check key={`${c.name}${i}`} c={c} />)}</ul>;
  return (
    <section class="report">
      <span class={`badge ${o.cls}`}>{label ?? o.label}</span>
      <small> {report.durationMs} ms</small>
      {r && !report.infrastructure && <p>{score(report)}</p>}
      {report.notices.length > 0 && <ul class="notices">{report.notices.map((n) => <li key={n}>{n}</li>)}</ul>}
      {report.warnings.length > 0 && (
        <div class="warnings" role="note">
          <strong>Attenzione</strong>
          <ul>{report.warnings.map((w) => <li key={w}><Prose text={w} /></li>)}</ul>
        </div>
      )}
      {report.compileOutput && <pre class="compile-output">{report.compileOutput}</pre>}
      {todo.length === 0 && list(collapsePassed ? wrong : [...wrong, ...passed])}
      {todo.length > 0 && (
        <>
          {list(wrong)}
          <p class="todo"><strong>Ancora da fare:</strong> {todo.map((name, i) => <span key={name}>{i > 0 && ', '}<code>{name}</code></span>)}</p>
          <p class="hint">Se li hai già calcolati, controlla che abbiano esattamente questi nomi e che non siano creati dentro una funzione.</p>
          {!collapsePassed && list(passed)}
        </>
      )}
      {collapsePassed && passed.length > 0 && <details><summary>Controlli superati ({passed.length})</summary>{list(passed)}</details>}
      {report.plots && <Plots plots={report.plots} />}
      {report.stdout !== undefined && (
        <div class="stdout">
          <h4>Output del programma</h4>
          <pre>{report.stdout}</pre>
          {report.stdoutTruncated && <small>(output troncato a 64 KB)</small>}
        </div>
      )}
    </section>
  );
}
