import type { RRunView } from '@so/shared';
import { Plots } from './Plots.tsx';

/** Ciò che ha fatto «Esegui»: testo stampato (avvisi compresi), errore e grafici. Nessun giudizio. */
export function RRunOutput({ output, selection }: { output: RRunView; selection: boolean }) {
  const { error, plots, infrastructure } = output;
  // L'errore è già nel suo riquadro: in coda all'uscita sarebbe ripetuto.
  const printed = output.stdout.trimEnd();
  const stdout = error && printed.endsWith(error.message) ? printed.slice(0, -error.message.length).trimEnd() : output.stdout;
  return (
    <section class="r-run" aria-labelledby="r-run-title">
      <h2 id="r-run-title">{selection ? 'Risultato della selezione' : 'Risultato dell’esecuzione'}</h2>
      {stdout !== '' && <pre tabIndex={0} aria-label="Testo stampato da R">{stdout}</pre>}
      {error && (infrastructure
        ? (
          <div class="warnings" role="alert">
            <strong>R non si è potuto avviare</strong>
            <p>{error.message}. Il problema non dipende dal tuo codice.</p>
          </div>
        )
        : (
          <div class="r-error" role="alert">
            <strong>{error.line === undefined ? 'Errore' : `Errore alla riga ${error.line}`}</strong>
            <pre>{error.message}</pre>
          </div>
        ))}
      {stdout === '' && !error && plots.length === 0 && (
        <p class="hint">Nessun output: assegnare un valore non stampa nulla. Scrivi il nome dell’oggetto per vederlo.</p>
      )}
      <Plots plots={plots} />
    </section>
  );
}
