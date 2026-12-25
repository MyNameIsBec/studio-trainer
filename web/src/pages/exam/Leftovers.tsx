import { useState } from 'preact/hooks';
import type { Leftover } from './draft.ts';

/** Testo scritto in questo browser e mai arrivato al server: si legge, si copia, e si toglie solo a mano. */
export function Leftovers({ items, onDiscard }: { items: Leftover[]; onDiscard(l: Leftover): void }) {
  const [asking, setAsking] = useState<string | null>(null);
  const [note, setNote] = useState('');
  if (items.length === 0) return null;
  const copy = (text: string) => {
    // `navigator.clipboard` manca fuori da localhost e può essere negato
    void Promise.resolve().then(() => navigator.clipboard.writeText(text))
      .then(() => setNote('Copiato'), () => setNote('Il browser non permette di copiare: seleziona il testo e copialo a mano.'));
  };
  return (
    <section class="exam-leftovers warnings">
      <h2>Testo non consegnato</h2>
      <p>Hai scritto questo in questo browser, ma non fa parte di ciò che è stato consegnato né corretto. {items.every((l) => l.saved) ? 'Resta qui finché non lo elimini.' : 'Il browser non riesce a salvarlo: copialo prima di chiudere la pagina.'}</p>
      {items.map((l) => {
        const name = `${l.slot}, ${l.field}`;
        return (
          <div key={l.key}>
            <h3>{name}</h3>
            <pre tabIndex={0} aria-label={`Testo non consegnato: ${name}`}>{l.text}</pre>
            <div class="actions">
              <button type="button" aria-label={`Copia ${name}`} onClick={() => copy(l.text)}>Copia</button>
              {asking === l.key
                ? (
                  <>
                    <button type="button" onClick={() => onDiscard(l)}>Sì, elimina</button>
                    <button type="button" onClick={() => setAsking(null)}>No, tienilo</button>
                  </>
                )
                : <button type="button" aria-label={`Elimina ${name}`} onClick={() => setAsking(l.key)}>Elimina</button>}
            </div>
          </div>
        );
      })}
      <p role="status">{note}</p>
    </section>
  );
}
