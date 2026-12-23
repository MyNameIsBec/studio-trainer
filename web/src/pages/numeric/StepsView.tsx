import type { Step } from '@so/shared';

function Table({ rows }: { rows: string[][] }) {
  return (
    <div class="scroll">
      <table class="numeric-table">
        <thead><tr>{rows[0]!.map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.slice(1).map((row, n) => <tr key={n}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

function Item({ s }: { s: Step }) {
  return (
    <>
      <p>{s.text}</p>
      {s.table && <Table rows={s.table} />}
    </>
  );
}

/**
 * Lo svolgimento: un passaggio per voce, con la sua tabella (la prima riga è l'intestazione). Con un
 * riepilogo, quello viene per primo e i passaggi si aprono a parte.
 */
export function StepsView({ steps, summary }: { steps: Step[]; summary?: Step }) {
  const list = <ol>{steps.map((s, k) => <li key={k}><Item s={s} /></li>)}</ol>;
  return (
    <section class="steps">
      <h2 tabIndex={-1}>Soluzione passo passo</h2>
      {summary
        ? <><Item s={summary} /><details><summary>Passaggi dettagliati</summary>{list}</details></>
        : list}
    </section>
  );
}
