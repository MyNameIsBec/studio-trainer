import { useLayoutEffect, useState } from 'preact/hooks';
import { isUnsaved, readSaved, readText, writeText } from '../storedDraft.ts';
import { subjectKey, useApi, useSubject } from '../subject.ts';
import { Markdown } from './Markdown.tsx';

/**
 * Il commento ai risultati dello studente, da confrontare con quello modello. Il modello arriva solo quando lo si
 * chiede: contiene anche i valori dei risultati. `inOpenExam`: allora leggerlo si registra sempre, anche a chi l'ha superato.
 */
export function RComment({ id, passed, inOpenExam }: { id: string; passed: boolean; inOpenExam: boolean }) {
  const api = useApi();
  const { id: subject } = useSubject();
  const key = subjectKey(subject, `draft:r:${id}:commento`);
  const [text, setText] = useState(() => readText(key).text ?? '');
  const [saved, setSaved] = useState(() => readText(key).ok);
  const [model, setModel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Come il codice: un'altra scheda ha scritto e la si segue, a meno che qui ci sia testo non salvato.
  useLayoutEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === key && !isUnsaved(key)) setText(readSaved(key) ?? ''); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  const show = async () => {
    setBusy(true); setError(null);
    try {
      const { commento } = await api.solution('r', id);
      setModel(commento ?? 'Questo esercizio non ha un commento modello.');
    } catch (e) {
      setError(`Commento modello non disponibile: ${(e as Error).message}`);
    } finally { setBusy(false); }
  };

  return (
    <section class="r-comment">
      <h2><label for="r-commento">Il tuo commento</label></h2>
      <p class="hint" id="r-commento-nota">All’esame i risultati vanno commentati. Questo testo resta a te: l’app non lo giudica e non viene corretto.</p>
      <textarea
        id="r-commento" rows={6} aria-describedby="r-commento-nota" value={text}
        onInput={(e) => { const v = (e.target as HTMLTextAreaElement).value; setText(v); setSaved(writeText(key, v)); }}
      />
      {!saved && <p class="error" role="alert">Il browser non sta salvando il commento: copialo altrove prima di chiudere la pagina.</p>}
      {model === null && (
        <>
          <p class="hint" id="r-modello-nota">
            Il commento modello contiene i risultati dell’esercizio. {inOpenExam ? 'È nella prova in corso: leggerlo lo segna nel resoconto.' : passed
              ? 'L’hai già superato: leggerlo non registra nulla.'
              : 'Non l’hai ancora superato: leggerlo registra «soluzione vista».'}
          </p>
          <p>
            <button type="button" disabled={busy} aria-describedby="r-modello-nota" onClick={show}>
              {text.trim() ? 'Confronta con il commento modello' : 'Mostra il commento modello senza scrivere'}
            </button>
          </p>
        </>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      {model !== null && (
        <div class="r-model">
          <h3>Commento modello</h3>
          <Markdown text={model} />
        </div>
      )}
    </section>
  );
}
