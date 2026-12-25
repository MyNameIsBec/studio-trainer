import type { RRunView } from '@so/shared';
import { Plots } from './Plots.tsx';

/** Che cosa non è andato nelle righe prima della selezione, che R esegue senza mostrarle. */
function Before({ error, cursor }: { error: NonNullable<RRunView['beforeError']>; cursor: boolean }) {
  const { message, line, more, stopped } = error;
  return (
    <div class="warnings" role="alert">
      {stopped && <p><strong>{cursor ? 'L’istruzione' : 'La selezione'} non è stata eseguita</strong>: R si è fermato prima.</p>}
      <strong>Nelle righe {cursor ? 'precedenti' : 'prima della selezione'}{line !== undefined && `: riga ${line}`}</strong>
      <pre class="r-before">{message}</pre>
      {more !== undefined && <p>{more === 1 ? 'C’è un altro errore' : `Ci sono altri ${more} errori`} in quelle righe.</p>}
    </div>
  );
}

const stopped = (error: RRunView['beforeError']) => error?.stopped === true;

/**
 * Ciò che ha fatto «Esegui»: testo stampato (avvisi compresi), errore e grafici. Nessun giudizio.
 * `selectionLine`: la riga in cui comincia la parte eseguita; null se si è eseguito tutto il file.
 * `cursor`: si è chiesta l'istruzione sulla riga del cursore; quali righe siano lo dice `output.ran`.
 */
export function RRunOutput({ output, selectionLine, cursor = false }: { output: RRunView; selectionLine: number | null; cursor?: boolean }) {
  const { error, plots, infrastructure, beforeError, skippedFrom, unclosed, ran } = output;
  const nothing = cursor && !ran && !error && !beforeError;
  const title = cursor
    ? nothing ? 'Niente da eseguire' : stopped(beforeError) ? 'Istruzione non eseguita'
      : !ran ? 'Risultato dell’esecuzione' : ran.from === ran.to ? `Risultato della riga ${ran.from}` : `Risultato delle righe ${ran.from}-${ran.to}`
    : selectionLine === null ? 'Risultato dell’esecuzione' : stopped(beforeError) ? 'Selezione non eseguita' : 'Risultato della selezione';
  // Dopo l'errore possono esserci note del motore: si toglie l'ultima copia, non per forza la coda.
  const at = error ? output.stdout.lastIndexOf(error.message) : -1;
  const stdout = at < 0 ? output.stdout : (output.stdout.slice(0, at) + output.stdout.slice(at + error!.message.length).replace(/^\n/, '')).trimEnd();
  return (
    <section class="r-run" aria-labelledby="r-run-title">
      <h2 id="r-run-title">{title}</h2>
      {beforeError && <Before error={beforeError} cursor={cursor} />}
      {nothing && <p class="hint">Dalla riga del cursore in poi non c’è nessuna istruzione.</p>}
      {/* Una riga tagliata a metà dalla selezione è normale; se l'istruzione parte più in alto, forse è aperta per sbaglio. */}
      {unclosed && selectionLine !== null && skippedFrom !== undefined && skippedFrom < selectionLine && (
        <p class="warnings" role="note">Da riga {skippedFrom} c’è un’istruzione non chiusa: forse manca una parentesi, o la selezione comincia a metà di un’istruzione. Da lì alla selezione non è stato eseguito nulla.</p>
      )}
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
      {stdout === '' && !error && !nothing && !stopped(beforeError) && skippedFrom === undefined && plots.length === 0 && (
        <p class="hint">Nessun output: assegnare un valore non stampa nulla. Scrivi il nome dell’oggetto per vederlo.</p>
      )}
      <Plots plots={plots} />
    </section>
  );
}
