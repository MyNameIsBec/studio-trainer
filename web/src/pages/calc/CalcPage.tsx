import { useEffect, useRef, useState } from 'preact/hooks';
import {
  lessonPath, optionOrder, parseStudyRef, sectionName, subjectOfPath,
  type CalcCheck, type CalcLawResult, type CalcView,
} from '@so/shared';
import { NoteText } from '../../components/NoteText.tsx';
import { focusNext } from '../numeric/fields.tsx';
import { parseSeed, randomSeed } from '../numeric/instance.ts';
import {
  calcApi, calcIndexPath, calcPath, firstResult, lastSeed, markCorrected, markSeen, nextSeed, readDraft, rememberSeed, wasCorrected, wasSeen, writeDraft, type Draft, type FirstResult,
} from './client.ts';

type Corrected = Extract<CalcCheck, { status: 'corretta' }>;

export interface CalcPageProps {
  /** Prefisso della materia: "/fisica", "/statistica". */
  prefix: string;
  id: string;
  /** La tappa ("3/3.5") da cui si è aperto l'esercizio; manca se si arriva dall'elenco. */
  step?: string;
}

/** In Fisica si sceglie una legge; in Statistica una distribuzione, una statistica o una formula. */
const WORDS = {
  fisica: {
    title: 'La legge', confirm: 'Conferma la legge', right: 'Legge giusta', wrong: 'Non è questa la legge',
    spoiled: 'Con la legge sbagliata', but: 'ma la legge scelta all\'inizio no', and: 'e la legge scelta all\'inizio era sbagliata',
    digits: 'Bastano tre cifre significative; virgola e punto valgono come separatore dei decimali.',
  },
  statistica: {
    title: 'Il metodo', confirm: 'Conferma la scelta', right: 'Scelta giusta', wrong: 'Non è questa la scelta giusta',
    spoiled: 'Con il metodo sbagliato', but: 'ma il metodo scelto all\'inizio no', and: 'e il metodo scelto all\'inizio era sbagliato',
    digits: 'Nei passaggi tieni almeno quattro cifre significative; nelle risposte i decimali che chiede la traccia. Virgola e punto valgono come separatore dei decimali.',
  },
};
const words = (prefix: string) => (subjectOfPath(prefix).id === 'statistica' ? WORDS.statistica : WORDS.fisica);

const Text = ({ text }: { text: string }) => <NoteText text={text} cover={false} />;

/** Senza seme nell'indirizzo: gli ultimi dati lasciati a metà; se sono corretti, dati nuovi (`drawn`). La prima volta, gli originali. */
function openingSeed(prefix: string, id: string): { seed: number; drawn: boolean } {
  const seed = lastSeed(prefix, id) ?? 0;
  return wasCorrected(prefix, id, seed) ? { seed: randomSeed(), drawn: true } : { seed, drawn: false };
}

/** `<materia>/calcolo/<id>?seed=` */
export function CalcPage(props: CalcPageProps) {
  return <Exercise key={`${props.prefix}/${props.id}`} {...props} />;
}

function Exercise({ prefix, id, step }: CalcPageProps) {
  // l'URL è letto una volta: poi è la pagina ad aggiornarlo
  const [opening] = useState(() => {
    const asked = parseSeed(new URLSearchParams(window.location.search).get('seed') ?? '');
    return asked === null ? openingSeed(prefix, id) : { seed: asked, drawn: false };
  });
  const [seed, setSeed] = useState(opening.seed);
  const [view, setView] = useState<CalcView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    window.history.replaceState(null, '', calcPath(prefix, id, seed, step));
    rememberSeed(prefix, id, seed);
    setView(null); setError(null);
    calcApi.view(prefix, id, seed).then((v) => {
      if (!alive) return;
      // solo ora si sa quante voci ha l'elenco: se quella pescata riaprendo è già stata vista se ne prende un'altra
      if (opening.drawn && seed === opening.seed && wasSeen(prefix, v)) { opening.drawn = false; setSeed(nextSeed(prefix, v)); return; }
      opening.drawn = false;
      markSeen(prefix, v);
      setView(v);
    }, (e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [seed, retry]);

  const renew = () => { setSeed(view ? nextSeed(prefix, view) : randomSeed()); document.documentElement.scrollIntoView?.(); };
  return (
    <article class="numeric calc">
      <p><a href={calcIndexPath(prefix)}>Tutti gli esercizi di calcolo</a></p>
      {error && <p class="error" role="alert">Esercizio non caricato: {error} <button type="button" onClick={() => setRetry(retry + 1)}>Riprova</button></p>}
      {!view && !error && <p>Caricamento…</p>}
      {view && (
        <>
          <h1>{view.title}</h1>
          <div class="controls">
            <button type="button" onClick={renew}>Nuovi dati</button>
            <span class="hint">{view.origin ?? (view.seed === 0 ? 'Dati originali della nota.' : `Dati n. ${view.seed}.`)}</span>
          </div>
          <Work key={view.seed} prefix={prefix} view={view} renew={renew} />
        </>
      )}
      {step && <BackToStep prefix={prefix} step={step} />}
    </article>
  );
}

/** Chi arriva da una lezione torna alla stessa tappa, sull'elenco dei suoi esercizi. */
export function BackToStep({ prefix, step }: { prefix: string; step: string }) {
  const [, chapter, sezione] = /^(\d+)\/(.+)$/.exec(step) ?? [];
  if (sezione === undefined || !subjectOfPath(prefix).chapters.some((c) => c.n === Number(chapter))) return null;
  const ref = { chapter: Number(chapter), sezione };
  return <p><a href={`${prefix}${lessonPath(ref.chapter, sezione)}?passo=pratica`}>Torna alla tappa: {sectionName(ref)}</a></p>;
}

const REOPENED: Record<FirstResult, string> = {
  superato: 'Con questi dati l\'hai già superato: rifarlo non aggiunge tentativi.',
  'non-superato': 'Con questi dati non l\'hai superato: conta la prima risposta. Per segnarlo come superato rifallo con Nuovi dati.',
  ignoto: 'Con questi dati l\'esercizio è già registrato: rifarlo non aggiunge tentativi.',
};

/** Che cosa resta registrato dopo questa correzione; `previous` è l'esito della prima, se non è questa. */
function standing(previous: FirstResult | null, passed: boolean, lawOk: boolean, spoiled: string, retry: string): string | null {
  if (previous === 'superato') return 'Questo esercizio è già superato e resta superato: la prima risposta era giusta.';
  if (!lawOk) return `${spoiled} questi dati non si possono più superare: ${retry}`;
  if (previous === 'non-superato') return `${passed ? 'Ora è giusto, ma conta la prima risposta' : 'Conta la prima risposta, che non era giusta'}: ${retry}`;
  return previous === 'ignoto' ? 'Conta la prima correzione: questa non cambia l\'esito registrato.' : null;
}

export interface WorkProps {
  prefix: string;
  view: CalcView;
  /** Cambia i dati; manca nella prova d'orale, dove l'esercizio è quello. */
  renew?(): void;
  /** Chiamata a ogni correzione. */
  onCorrected?(): void;
}

/** Un'istanza con le sue risposte: con dati nuovi si riparte da capo. */
export function Work({ prefix, view, renew, onCorrected }: WorkProps) {
  const withNew = renew ? 'con Nuovi dati' : 'dall\'elenco degli esercizi, con Nuovi dati';
  const { id, seed } = view;
  const [draft, setDraft] = useState<Draft>(() => readDraft(prefix, id, seed));
  const [law, setLaw] = useState<CalcLawResult | null>(null);
  const [before] = useState(() => firstResult(prefix, id, seed));
  const started = useRef(Date.now());

  const update = (next: Draft) => { setDraft(next); writeDraft(prefix, id, seed, next); };
  const refs = view.study.flatMap((ref) => parseStudyRef(ref) ?? []);
  return (
    <>
      <Text text={view.text} />
      {view.richiamo && <Recall text={view.richiamo} />}
      {before && <p class="hint">{REOPENED[before].replace('con Nuovi dati', withNew)}</p>}
      {view.law && (
        <Law
          prefix={prefix} view={view} law={view.law} chosen={draft.law} result={law}
          onResult={(chosen, r) => { setLaw(r); update({ ...draft, law: chosen }); }}
        />
      )}
      {(!view.law || law) && (
        <>
          {law && !law.ok && before === null && (
            <p class="hint">Con questi dati l'esercizio non si può più superare. Puoi finirlo per esercitarti, poi rifallo {withNew}.</p>
          )}
          {refs.length > 0 && (
            <p class="study-links">
              Teoria:{' '}
              {refs.map((r, i) => <span key={r.sezione}>{i > 0 && ', '}<a href={`${prefix}${lessonPath(r.chapter, r.sezione, true)}`}>{sectionName(r)}</a></span>)}
            </p>
          )}
          {view.studyWarning && <div class="study-warning"><Text text={view.studyWarning} /></div>}
          <Results prefix={prefix} view={view} draft={draft} update={update} started={started.current} renew={renew} onCorrected={onCorrected} retry={`per segnarlo come superato rifallo ${withNew}.`} />
        </>
      )}
    </>
  );
}

/** La teoria che ai capitoli manca: chiusa finché non la si chiede, in ogni momento. */
function Recall({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section class="recall">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Richiamo di teoria</button>
      {open && <div class="recall-body"><Text text={text} /></div>}
    </section>
  );
}

/** Prima domanda: con quale legge. Si corregge subito, così non si fanno conti su una formula sbagliata. */
function Law({ prefix, view, law, chosen, result, onResult }: {
  prefix: string; view: CalcView; law: NonNullable<CalcView['law']>; chosen?: number;
  result: CalcLawResult | null; onResult(chosen: number, r: CalcLawResult): void;
}) {
  const [selected, setSelected] = useState<number | null>(chosen ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const confirm = async (choice: number, focus: boolean) => {
    setBusy(true); setError(null);
    try {
      const r = await calcApi.check(prefix, view.id, { seed: view.seed, law: choice });
      if (!alive.current || r.status !== 'legge') return;
      onResult(choice, r.law);
      if (focus) setTimeout(() => feedback.current?.focus({ preventScroll: true }));
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally { if (alive.current) setBusy(false); }
  };
  // scelta già confermata prima di un ricaricamento
  useEffect(() => { if (chosen !== undefined && !result) void confirm(chosen, false); }, []);

  const say = words(prefix);
  const order = optionOrder({ id: view.id, type: 'mcq', options: law.options }, view.seed);
  return (
    <section class="question-card">
      <h2>1. {say.title}</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy && !result && selected !== null) void confirm(selected, true); }}>
        <div class="stem" id="legge"><Text text={law.question} /></div>
        <fieldset disabled={busy || result !== null} aria-labelledby="legge">
          {order.map((i) => {
            const mark = !result ? null : i === result.correct ? 'ok' : i === selected ? 'ko' : null;
            return (
              <label key={i} class={`option ${mark ?? ''}`}>
                <input type="radio" name="legge" value={i} checked={selected === i} onChange={() => setSelected(i)} />
                <span class="option-body">
                  <Text text={law.options[i]!} />
                  {mark && <em class="mark">{mark === 'ok' ? '✓ quella giusta' : '✗ la tua scelta'}</em>}
                </span>
              </label>
            );
          })}
        </fieldset>
        {!result && <button type="submit" disabled={busy || selected === null}>{busy ? 'Invio…' : say.confirm}</button>}
      </form>
      {error && <p class="error" role="alert">Risposta non inviata: {error}</p>}
      <div role="status">
        {result && (
          <div class={`feedback ${result.ok ? 'ok' : 'ko'}`} ref={feedback} tabIndex={-1}>
            <strong>{result.ok ? say.right : say.wrong}</strong>
            {!result.ok && result.chosenWhy && <Text text={`La tua scelta: ${result.chosenWhy}`} />}
            <Text text={result.ok ? result.correctWhy : `Quella giusta: ${result.correctWhy}`} />
          </div>
        )}
      </div>
    </section>
  );
}

function Results({ prefix, view, draft, update, started, renew, onCorrected, retry }: WorkProps & {
  draft: Draft; update(d: Draft): void; started: number; retry: string;
}) {
  const { id, seed, parts } = view;
  const { answers } = draft;
  /** L'ultima correzione e le risposte a cui si riferisce: un campo modificato dopo perde il suo esito. */
  const [graded, setGraded] = useState<{ check: CalcCheck; answers: Draft['answers'] } | null>(null);
  const [steps, setSteps] = useState<Corrected | null>(null);
  const [previous, setPrevious] = useState<FirstResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const alive = useRef(true);
  const solution = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => {
    if (!steps) return;
    solution.current?.scrollIntoView?.({ block: 'start' });
    solution.current?.focus({ preventScroll: true });
  }, [steps]);

  const correct = async () => {
    // `busy` si aggiorna al render successivo: un doppio invio registrerebbe due tentativi
    if (sending.current) return;
    sending.current = true;
    setBusy(true); setError(null);
    const first = firstResult(prefix, id, seed);
    try {
      const check = await calcApi.check(prefix, id, {
        seed, law: draft.law, answers, record: first === null, durationMs: Math.max(0, Math.round(Date.now() - started)),
      });
      if (check.status === 'corretta') markCorrected(prefix, id, seed, check.passed);
      if (!alive.current) return;
      setGraded({ check, answers });
      if (check.status === 'corretta') onCorrected?.();
      setPrevious(first);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const say = words(prefix);
  const check = graded?.check;
  const outcome = (part: string): { ok: boolean; message: string } | null => {
    if (!graded || (graded.answers[part] ?? '') !== (answers[part] ?? '')) return null;
    if (check?.status === 'corretta') return check.parts.find((p) => p.id === part) ?? null;
    const problem = check?.status === 'da-riscrivere' ? check.problems.find((p) => p.id === part) : undefined;
    return problem ? { ok: false, message: problem.message } : null;
  };
  const edited = graded !== null && parts.some((p) => (graded.answers[p.id] ?? '') !== (answers[p.id] ?? ''));
  const blank = parts.filter((p) => !answers[p.id]?.trim()).length;
  const units = parts.some((p) => p.needsUnit);
  const done = check?.status === 'corretta' ? check : null;
  const right = done?.parts.filter((p) => p.ok).length ?? 0;
  const lawOk = done?.law?.ok !== false;
  const score = `✗ ${right} ${right === 1 ? 'risultato giusto' : 'risultati giusti'} su ${parts.length}`;
  const note = done && standing(previous, done.passed, lawOk, say.spoiled, retry);

  return (
    <section>
      <h2>{view.law ? '2. ' : ''}I risultati</h2>
      <p class="hint">
        {units && 'Scrivi numero e unità di misura, per esempio '}{units && <code>6,64·10^6 N/C</code>}{units && ', '}
        {units && <code>6,64e6 N/C</code>}{units && ' o '}{units && <code>6,64 MN/C</code>}{units && '. '}
        {say.digits}
      </p>
      <form
        class="numeric-form" onSubmit={(e) => { e.preventDefault(); void correct(); }}
        onKeyDown={(e) => {
          // un Invio scappato non deve registrare il tentativo: passa al campo dopo. Si corregge con Ctrl+Invio
          if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) void correct();
          else focusNext(e.target);
        }}
      >
        {parts.map((p) => {
          const r = outcome(p.id);
          const [labelId, noteId] = [`etichetta-${p.id}`, `esito-${p.id}`];
          return (
            <div key={p.id} class="calc-part">
              <div id={labelId}><Text text={p.label} /></div>
              <span class={`field ${r ? (r.ok ? 'ok' : 'ko') : ''}`}>
                <input
                  type="text" autocomplete="off" spellcheck={false} size={24} maxLength={200} data-field={p.id}
                  placeholder={p.needsUnit ? 'numero e unità' : 'numero'}
                  aria-labelledby={labelId} aria-describedby={noteId} aria-invalid={r ? !r.ok : undefined}
                  value={answers[p.id] ?? ''}
                  onInput={(e) => update({ ...draft, answers: { ...answers, [p.id]: e.currentTarget.value } })}
                />
                <span class="mark" id={noteId}>{r && `${r.ok ? '✓' : '✗'} ${r.message}`}</span>
              </span>
            </div>
          );
        })}
        <div class="actions">
          <button type="submit" disabled={busy}>{busy ? 'Invio…' : 'Correggi'}</button>
          {blank > 0 && !done && <span class="hint">{blank === 1 ? 'Un campo vuoto conta come sbagliato.' : `${blank} campi vuoti: contano come sbagliati.`}</span>}
        </div>
      </form>
      {error && <p class="error" role="alert">Correzione non riuscita: {error}</p>}
      <div role="status">
        {check?.status === 'da-riscrivere' && !edited &&
          <p class="summary">Qualche risposta va riscritta: non ho ancora corretto né registrato niente.</p>}
        {done && !edited && (
          <>
            <p class={`summary ${done.passed ? 'ok' : 'ko'}`}>
              {done.passed ? '✓ Tutto giusto.'
                : lawOk ? `${score}. Puoi correggerti e riprovare, o guardare i passaggi.`
                  : right === parts.length ? `✗ I risultati sono giusti, ${say.but}: non conta come superato.`
                    : `${score}, ${say.and}.`}
            </p>
            {note && <p class="hint">{note}</p>}
          </>
        )}
      </div>
      {done && (
        <div class="actions">
          <button type="button" onClick={() => setSteps(done)}>Mostra i passaggi</button>
          {renew && <button type="button" onClick={renew}>Nuovi dati</button>}
        </div>
      )}
      {steps && (
        <section class="steps">
          <h2 ref={solution} tabIndex={-1}>I passaggi</h2>
          <ol>{steps.steps.map((s, i) => <li key={i}><Text text={s} /></li>)}</ol>
          <h3>Risultati attesi</h3>
          <ul>{parts.map((p, i) => <li key={p.id}><Text text={p.label} /><strong>{steps.parts[i]!.expected}</strong></li>)}</ul>
          <p class="hint">{view.origin ? 'Il modello è nella' : 'Dalla'} nota «{steps.source.note}», {steps.source.section}.</p>
        </section>
      )}
    </section>
  );
}
