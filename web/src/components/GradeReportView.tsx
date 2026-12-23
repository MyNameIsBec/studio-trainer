import type { CheckResult, GradeReport } from '@so/shared';

const OUTCOME = {
  pass: { label: 'Superato', cls: 'pass' },
  fail: { label: 'Non superato', cls: 'fail' },
  error: { label: 'Errore', cls: 'error' },
} as const;

function Check({ c }: { c: CheckResult }) {
  return (
    <li class={`check ${c.passed ? 'ok' : 'ko'} ${c.severity}`}>
      <strong>{c.name}</strong>
      {c.message && <p>{c.message}</p>}
      {c.expected !== undefined && c.actual !== undefined && (
        <div class="compare">
          <div><h4>Atteso</h4><pre>{c.expected}</pre></div>
          <div><h4>Ottenuto</h4><pre>{c.actual}</pre></div>
        </div>
      )}
    </li>
  );
}

/** `collapsePassed`: i controlli superati stanno in un riquadro chiuso, restano in vista quelli falliti. */
export function GradeReportView({ report, collapsePassed = false }: { report: GradeReport; collapsePassed?: boolean }) {
  const o = OUTCOME[report.outcome];
  const failed = report.checks.filter((c) => !c.passed);
  const passed = report.checks.filter((c) => c.passed);
  const list = (checks: CheckResult[]) => <ul class="checks">{checks.map((c, i) => <Check key={`${c.name}${i}`} c={c} />)}</ul>;
  return (
    <section class="report">
      <span class={`badge ${o.cls}`}>{o.label}</span>
      <small> {report.durationMs} ms</small>
      {report.notices.length > 0 && <ul class="notices">{report.notices.map((n) => <li key={n}>{n}</li>)}</ul>}
      {report.compileOutput && <pre class="compile-output">{report.compileOutput}</pre>}
      {list(collapsePassed ? failed : [...failed, ...passed])}
      {collapsePassed && passed.length > 0 && <details><summary>Controlli superati ({passed.length})</summary>{list(passed)}</details>}
      {report.warnings.length > 0 && <ul class="warnings">{report.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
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
