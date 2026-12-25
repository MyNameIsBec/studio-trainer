/** Una domanda d'orale: si risponde, ci si confronta con i punti chiave, si registra l'esito. La usano allenamento e prova. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { lessonPath, oralVerdict, sectionName, type OralPoint, type OralView, type StudyLink } from '@so/shared';
import { ApiError } from '../../api.ts';
import { NoteText } from '../../components/NoteText.tsx';
import { subjectKey, useSubject } from '../../subject.ts';
import { clock, isOld, newOralDraft, oralApi, today, useElapsed, useStored, type Change, type OralDraft } from './client.ts';

export const Text = ({ text, naming }: { text: string; naming?: boolean }) => <NoteText text={text} cover={false} naming={naming} />;

export const RULE = 'La risposta va bene se hai detto tutti i punti indispensabili e almeno metà degli altri.';
export const NOT_LISTENING = 'L’app non registra e non ascolta nulla: sei tu a parlare e a confrontarti con i punti chiave.';

export const OUTSIDE = { manca: 'non è nelle lezioni', accenno: 'nelle lezioni c’è solo un accenno' };

const whenBack = (days: number): string => (days === 1 ? 'domani' : `fra ${days} giorni`);

/** Quando torna, contato da oggi; di un esito di giorni fa si dice solo di quando è, perché intanto il ripasso è andato avanti. */
export const outcomeNote = ({ outcome, day }: OralDraft): string => (day === today() || day === undefined
  ? `La domanda torna ${whenBack(outcome!.nextInDays)} nel ripasso.`
  : `Esito del ${new Date(day).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}.`);

export const sectionLabel = (link: StudyLink): string => `${sectionName(link)}${link.title === null ? '' : ` ${link.title}`}`;

export function SectionLinks({ links }: { links: StudyLink[] }) {
  const { prefix } = useSubject();
  return <ul>{links.map((l) => <li key={`${l.chapter}/${l.sezione}`}><a href={lessonPath(l.chapter, l.sezione, true, prefix)}>{sectionLabel(l)}</a></li>)}</ul>;
}

export function Missed({ points }: { points: OralPoint[] }) {
  return <ul class="oral-missed">{points.map((p) => <li key={p.text}><Text text={p.text} />{p.key && <span class="badge">indispensabile</span>}</li>)}</ul>;
}

export interface OralWorkProps {
  view: OralView;
  /** Dove sta la bozza, senza la materia. */
  storageKey: string;
  /** Il giro della prova intera di cui la domanda fa parte. */
  exam?: string;
  /** Livello del titolo con la domanda: 1 da sola, 2 dentro la prova. */
  level: 1 | 2;
  /** Una bozza finita un altro giorno non serve più; nella prova invece l'esito resta. */
  keepOutcome?: boolean;
  /** Se la risposta è scoperta: all'apertura e a ogni cambio, anche se si ricomincia da un'altra scheda. */
  onCompared?(seen: boolean): void;
  /** Lo stesso, se l'esito c'è. */
  onDone?(done: boolean): void;
}

export function OralWork({ view, storageKey, exam, level, keepOutcome = false, onCompared, onDone }: OralWorkProps) {
  const { id: subject } = useSubject();
  const { value: draft, update, saved } = useStored<OralDraft>(subjectKey(subject, storageKey), newOralDraft, (d) => isOld(d) && !(keepOutcome && d.outcome));
  const { run } = draft;
  const [seen, done] = [draft.card !== undefined, draft.outcome !== undefined];
  useEffect(() => { onCompared?.(seen); }, [seen]);
  useEffect(() => { onDone?.(done); }, [done]);
  // Un giro nuovo, anche da un'altra scheda, riparte da capo; ciò che resta di quello prima (tempo, invii) non lo tocca.
  return <Round key={run} exam={exam} view={view} level={level} draft={draft} saved={saved} update={(change) => update((now) => (now.run !== run ? {} : typeof change === 'function' ? change(now) : change))} />;
}

function Round({ view, exam, level, draft, saved, update }: Pick<OralWorkProps, 'view' | 'exam' | 'level'> & { draft: OralDraft; saved: boolean; update(change: Change<OralDraft>): void }) {
  const { prefix } = useSubject();
  const { card, outcome } = draft;
  const locked = outcome !== undefined || draft.sent === true;

  const time = useElapsed(draft.elapsedMs, !card, (elapsedMs) => update({ elapsedMs }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const alive = useRef(true);
  const compareTitle = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLElement>(null);
  useEffect(() => () => { alive.current = false; }, []);

  const once = async (work: () => Promise<void>) => {
    if (sending.current) return; // `busy` si aggiorna al disegno successivo
    sending.current = true;
    setBusy(true); setError(null);
    try { await work(); } catch (e) { if (alive.current) setError((e as Error).message); } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const compare = () => once(async () => {
    const found = await oralApi.card(prefix, view.id);
    if (!alive.current) return;
    update({ card: found, day: today() });
    setTimeout(() => { compareTitle.current?.scrollIntoView({ block: 'start' }); compareTitle.current?.focus({ preventScroll: true }); });
  });
  const record = () => once(async () => {
    // Dall'ultima versione: una spunta messa nello stesso istante conta.
    let last = draft;
    update((now) => { last = now; return { sent: true }; });
    const { run, said, elapsedMs } = last;
    try {
      const done = await oralApi.outcome(prefix, view.id, { run, ...(exam !== undefined && { exam }), said, durationMs: Math.round(elapsedMs) });
      // Anche se intanto si è cambiata pagina: l'esito è registrato e la bozza deve saperlo.
      update({ outcome: done, day: today() });
    } catch (e) {
      // Il server ha rifiutato il primo invio: non c'è niente di registrato e si può cambiare. Senza risposta non si sa.
      if (e instanceof ApiError && !last.sent) update({ sent: false });
      throw e;
    }
    setTimeout(() => { result.current?.scrollIntoView({ block: 'nearest' }); result.current?.focus({ preventScroll: true }); });
  });
  const toggle = (list: number[], i: number): number[] => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i].sort((a, b) => a - b));

  const Title = `h${level}` as 'h1' | 'h2';
  const Part = `h${level + 1}` as 'h2' | 'h3';
  const Small = `h${level + 2}` as 'h3' | 'h4';
  const verdict = card && oralVerdict(card.points, draft.said);
  return (
    <div class="oral-work">
      <Title class="oral-question" tabIndex={-1}>{view.question}</Title>
      {view.outside && <p class="hint">{view.outside === 'manca' ? 'Questo argomento non è nelle lezioni' : 'Nelle lezioni di questo argomento c’è solo un accenno'}, ma all’orale può capitare: la risposta modello è più completa.</p>}
      <p class="oral-time">
        <span class="timer" role="timer" aria-label="Tempo di risposta">{clock(time.ms)}</span>
        <span class="hint">Tempo indicativo: {view.minutes} min.{!card && ' Il cronometro non interrompe nulla.'}</span>
        {!card && <button type="button" onClick={time.reset}>Azzera il tempo</button>}
      </p>

      {!card && (
        <>
          <p>Rispondi a voce alta, come davanti al docente. Se non puoi parlare, scrivi una scaletta.</p>
          <p class="hint">{NOT_LISTENING}</p>
          <label class="oral-notes">
            Scaletta (facoltativa)
            <textarea rows={6} maxLength={5000} value={draft.text} onInput={(e) => update({ text: e.currentTarget.value })} />
          </label>
          <div class="actions"><button type="button" class="primary" disabled={busy} onClick={() => void compare()}>{busy ? 'Un momento…' : 'Confronta'}</button></div>
        </>
      )}

      {card && verdict && (
        <>
          <Part ref={compareTitle} tabIndex={-1}>Confronta la tua risposta</Part>
          {draft.text.trim() !== '' && (
            <section class="oral-mine"><Small>La tua scaletta</Small><p>{draft.text}</p></section>
          )}
          <fieldset class="oral-points" disabled={busy || locked}>
            <legend>Spunta i punti che hai detto davvero</legend>
            {card.points.map((p, i) => (
              <label key={i} class="option">
                <input type="checkbox" checked={draft.said.includes(i)} onChange={() => update((now) => ({ said: toggle(now.said, i) }))} />
                <span class="option-body"><Text text={p.text} naming />{p.key && <span class="badge">indispensabile</span>}</span>
              </label>
            ))}
          </fieldset>

          <section>
            <Small>Risposta modello</Small>
            <div class="oral-answer">{card.answer.map((t, i) => <Text key={i} text={t} />)}</div>
            <div class="look-for"><strong>Errore tipico.</strong> <Text text={card.mistake} /></div>
            {card.noteError && <div class="warnings"><strong>Attenzione: la nota non è precisa.</strong> <Text text={card.noteError} /></div>}
            {card.worked && <p class="hint">Esercizio svolto nelle note: «{card.worked.note}», {card.worked.section}.</p>}
          </section>

          <section>
            <Small>Che cosa può chiedere dopo</Small>
            <p class="hint">Prova a rispondere prima di scoprire la risposta. Non conta nell’esito.</p>
            <ol class="oral-follow">
              {card.followUps.map((f, i) => (
                <li key={i}>
                  <Text text={f.question} />
                  {draft.open.includes(i)
                    ? <div class="recall-body"><Text text={f.answer} /></div>
                    : <button type="button" aria-label={`Scopri la risposta ${i + 1}`} onClick={() => update((now) => ({ open: toggle(now.open, i) }))}>Scopri la risposta</button>}
                </li>
              ))}
            </ol>
          </section>

          {!outcome && (
            <>
              <p class="hint">{RULE} Se non hai detto nessun punto, registra lo stesso: la domanda tornerà domani.</p>
              {draft.sent && !busy && <p class="hint">L’esito è già partito, ma manca la conferma: le spunte non si cambiano più. Se la conferma non arriva, registra di nuovo: conta una volta sola.</p>}
              <div class="actions"><button type="button" class="primary" disabled={busy} onClick={() => void record()}>{busy ? 'Invio…' : 'Registra l’esito'}</button></div>
            </>
          )}
        </>
      )}
      {error && <p class="error" role="alert">{card ? 'Esito non registrato' : 'Risposta modello non caricata'}: {error}</p>}
      {!saved && <p class="error" role="alert">Il browser non riesce a salvare la bozza: non chiudere questa pagina.</p>}

      {card && verdict && outcome && (
        <section class={`feedback ${outcome.passed ? 'ok' : 'ko'}`} aria-label="Esito" ref={result} tabIndex={-1}>
          <p class={`summary ${outcome.passed ? 'ok' : 'ko'}`}>{outcome.passed ? '✓ Va bene.' : '✗ Da ripetere.'}</p>
          <p>
            Indispensabili: {verdict.keys.said} su {verdict.keys.total}. Altri punti: {verdict.others.said} su {verdict.others.total}. {outcomeNote(draft)}
          </p>
          {verdict.missed.length > 0 && <><Small>Che cosa è mancato</Small><Missed points={verdict.missed} /></>}
          {card.links.length > 0 && <><Small>{card.outside === 'manca' ? 'Sezioni collegate' : verdict.missed.length > 0 ? 'Dove rivederlo' : 'Le sezioni di questa domanda'}</Small><SectionLinks links={card.links} /></>}
        </section>
      )}
    </div>
  );
}
