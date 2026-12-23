import type { Step } from '@so/shared';

/** Lo svolgimento: un passaggio per voce, con la sua tabella (la prima riga è l'intestazione). */
export function StepsView({ steps }: { steps: Step[] }) {
  return (
    <section class="steps">
      <h2 tabIndex={-1}>Soluzione passo passo</h2>
      <ol>
        {steps.map((s, k) => (
          <li key={k}>
            <p>{s.text}</p>
            {s.table && (
              <div class="scroll">
                <table class="numeric-table">
                  <thead><tr>{s.table[0]!.map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
                  <tbody>
                    {s.table.slice(1).map((row, n) => <tr key={n}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}
                  </tbody>
                </table>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
