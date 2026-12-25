/** «Oggi» per Statistica e Fisica II: che cosa fare, la data d'esame di ciascuna e i minuti in comune. */
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  lessonPath, MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY, sectionName, SUBJECTS,
  type PlannedSubject, type SubjectProfile, type TodayItem, type TodaySettingsChange, type TodaySubject, type TodayView,
} from '@so/shared';
import { ApiError, chooseExam, getToday, saveToday } from '../api.ts';
import { calcPath } from '../pages/calc/client.ts';
import { oralPath } from '../pages/oral/client.ts';
import { KIND_PATH } from '../pages/ExerciseList.tsx';

type Lesson = Extract<TodayItem, { type: 'lesson' }>;

const rome = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' });
const sum = (items: TodayItem[]): number => items.reduce((n, i) => n + i.minutes, 0);
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const chapterLabel = ({ chapters }: SubjectProfile, chapter: number): string => `cap. ${chapter}. ${chapters.find((c) => c.n === chapter)?.title ?? ''}`;

function linkOf(item: TodayItem, subject: SubjectProfile): { href: string; label: string } {
  const { prefix } = subject;
  switch (item.type) {
    case 'theory': return {
      href: `${prefix}/teoria/capitolo/${item.chapter}?${item.review ? 'ripasso' : 'nuove'}=1&n=${item.count}`,
      label: `${item.review ? 'Ripasso' : 'Quiz'}: ${count(item.count, 'domanda', 'domande')}, ${chapterLabel(subject, item.chapter)}`,
    };
    case 'lesson': return { href: lessonPath(item.chapter, item.sezione, false, prefix), label: `Tappa ${sectionName(item)}: ${item.title}` };
    case 'code': return { href: `${prefix}${KIND_PATH[item.kind]}/${encodeURIComponent(item.exerciseId)}`, label: `Esercizio in R: ${item.title}` };
    case 'numeric': return { href: calcPath(prefix, item.module.replace(/^calc:/, '')), label: `Calcolo: ${item.title}` };
    case 'oral': return { href: oralPath(prefix, item.id), label: `Orale${item.review ? ', da ripetere' : ''}: ${item.title}` };
    case 'rehearsal': return { href: item.path, label: item.title };
  }
}

function Entry({ item, subject }: { item: TodayItem; subject: SubjectProfile }) {
  const { href, label } = linkOf(item, subject);
  return (
    <>
      <a href={href}>{label}</a>
      <span class="minutes">{item.done ? 'Fatto' : item.tried ? 'Da riprovare' : `${item.minutes} min`}</span>
    </>
  );
}

/** Più tappe dello stesso capitolo stanno in una riga: il primo giorno possono essere trenta. */
function Lessons({ items, subject }: { items: Lesson[]; subject: SubjectProfile }) {
  const done = items.filter((i) => i.done).length;
  const next = items.find((i) => !i.done) ?? items[0]!;
  const reasons = new Set(items.map((i) => i.reason));
  return (
    <li class={done === items.length ? 'done' : ''}>
      <a href={linkOf(next, subject).href}>{items.length} tappe, {chapterLabel(subject, next.chapter)}</a>
      <span class="minutes">{done === items.length ? 'Fatto' : `${sum(items.filter((i) => !i.done))} min`}</span>
      {reasons.size === 1 && done < items.length && <small class="why">{next.reason}</small>}
      <details class="plan-lessons">
        <summary>{done > 0 ? `${done} ${done === 1 ? 'fatta' : 'fatte'} su ${items.length}` : 'Quali sono'}</summary>
        <ol>{items.map((i) => <li key={i.sezione} class={i.done ? 'done' : ''}><Entry item={i} subject={subject} /></li>)}</ol>
      </details>
    </li>
  );
}

function Items({ items, subject }: { items: TodayItem[]; subject: SubjectProfile }) {
  const rows: ComponentChildren[] = [];
  for (let n = 0; n < items.length;) {
    const item = items[n]!;
    let end = n + 1;
    if (item.type === 'lesson') while (items[end]?.type === 'lesson' && (items[end] as Lesson).chapter === item.chapter) end++;
    rows.push(end - n > 1
      ? <Lessons key={`cap-${(item as Lesson).chapter}`} items={items.slice(n, end) as Lesson[]} subject={subject} />
      : (
        <li key={linkOf(item, subject).href} class={item.done ? 'done' : ''}>
          <Entry item={item} subject={subject} />
          {!item.done && <small class="why">{item.reason}</small>}
        </li>
      ));
    n = end;
  }
  return <ol class="plan-items">{rows}</ol>;
}

const countdown = (days: number): string =>
  days === 0 ? 'L’esame è oggi' : days === 1 ? 'L’esame è domani' : `Mancano ${days} giorni all’esame`;

function Part({ part, titled }: { part: TodaySubject; titled: boolean }) {
  const subject = SUBJECTS[part.id];
  const { items, daysLeft, doneMinutes, notices, reread } = part;
  const todo = items.filter((i) => !i.done);
  // Il tempo di ciò che si è provato è già fra i minuti fatti.
  const left = sum(todo.filter((i) => !i.tried));
  const past = daysLeft !== null && daysLeft < 0;
  return (
    <div class="today-part">
      {titled && <h3>{subject.label}</h3>}
      {daysLeft === null && <p>Scrivi qui sotto la data dell’esame di {subject.label}: il piano ne terrà conto.</p>}
      {past && <p class="plan-notice">L’esame di {subject.label} è passato e il piano non ne tiene più conto. Se ne hai un altro, aggiorna la data qui sotto.</p>}
      {daysLeft !== null && !past && <p class="today-countdown">{countdown(daysLeft)}</p>}
      {notices.map((n) => <p key={n} class="hint plan-notice">{n}</p>)}
      {!past && (
        <p class={todo.length === 0 && doneMinutes > 0 ? 'plan-done' : 'hint'}>
          {todo.length === 0
            ? doneMinutes > 0 ? `Per oggi hai finito: circa ${doneMinutes} minuti fatti.`
              : reread.length > 0 ? 'Non c’è niente in scadenza: rileggi con calma i capitoli qui sotto.' : 'Per questa materia oggi non c’è niente da fare.'
            : left === 0 ? `Resta da riprovare ciò che oggi non è passato (${doneMinutes} minuti già fatti).`
              : `Da fare: circa ${left} minuti${doneMinutes > 0 ? `, dopo i ${doneMinutes} già fatti` : ''}.`}
        </p>
      )}
      {items.length > 0 && <Items items={items} subject={subject} />}
      {reread.length > 0 && (
        <>
          <p>{items.length > 0 ? 'Se hai tempo, rileggi:' : 'Da rileggere:'}</p>
          <ul class="plan-reread">{reread.map((r) => <li key={r.link}><a href={r.link}>{r.label}</a></li>)}</ul>
        </>
      )}
    </div>
  );
}

interface Draft { minutes?: string; dates: Partial<Record<PlannedSubject, string>> }
const EMPTY: Draft = { dates: {} };

/** Si manda solo ciò che è cambiato: un'altra scheda può aver cambiato il resto. */
function changeOf({ minutes, dates }: Draft, view: TodayView): TodaySettingsChange | null {
  const changed = view.subjects.flatMap(({ id, examDate }) => {
    const date = dates[id];
    return date === undefined || date === (examDate ?? '') ? [] : [[id, date || null] as const];
  });
  const change: TodaySettingsChange = {
    ...(minutes !== undefined && Number(minutes) !== view.minutesPerDay ? { minutesPerDay: Number(minutes) } : {}),
    ...(changed.length > 0 ? { examDates: Object.fromEntries(changed) } : {}),
  };
  return Object.keys(change).length > 0 ? change : null;
}

function Settings({ view, parts, onSaved }: { view: TodayView; parts: TodaySubject[]; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  // Solo all'inizio: dopo il salvataggio il modulo non si chiude sotto le dita.
  const [open] = useState(parts.some((p) => p.daysLeft === null || p.daysLeft < 0));
  const edit = (next: Partial<Draft>) => { setDraft((d) => ({ ...d, ...next })); setMessage(''); setError(null); };
  const save = async (e: Event) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    const change = changeOf(draft, view);
    if (!change) { setMessage('Non hai cambiato niente.'); return; }
    setSaving(true);
    try {
      await saveToday(change);
      await onSaved();
      setDraft(EMPTY);
      setMessage('Salvato.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <details open={open}>
      <summary>{parts.length > 1 ? 'Date degli esami e minuti al giorno' : 'Data dell’esame e minuti al giorno'}</summary>
      <form class="plan-settings" onSubmit={save}>
        {parts.map(({ id, examDate }) => (
          <label key={id}>Esame di {SUBJECTS[id].label}
            <input type="date" value={draft.dates[id] ?? examDate ?? ''} onInput={(e) => { const { value } = e.currentTarget; edit({ dates: { ...draft.dates, [id]: value } }); }} />
          </label>
        ))}
        <label>Minuti al giorno, in tutto
          <input type="number" min={MIN_MINUTES_PER_DAY} max={MAX_MINUTES_PER_DAY} step="1" required value={draft.minutes ?? view.minutesPerDay} onInput={(e) => edit({ minutes: e.currentTarget.value })} />
        </label>
        <button type="submit">Salva</button>
        {error && <p class="error" role="alert">{error}</p>}
        <p class="hint today-saved" role="status">{message}</p>
      </form>
    </details>
  );
}

/** Il giorno della prova intera: chi non ha tre ore la rimanda, e finché è lo stesso giorno ci può ripensare. */
function ExamDay({ view: { exam, day }, reload }: { view: TodayView; reload: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  if (!exam && !error) return null;
  const choose = async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      await chooseExam({ exam: exam === 'today' ? 'later' : 'today', day });
    } catch (e) {
      setError((e as Error).message);
    }
    await reload();
    busy.current = false;
  };
  return (
    <div class="today-exam">
      {exam && <p class="hint" role="status">{exam === 'today' ? 'Oggi non hai tempo per la prova? Rimandala: avrai una giornata normale.' : 'Hai rimandato la prova: torna nei prossimi giorni, se prima dell’esame c’è ancora posto.'}</p>}
      {exam && <button type="button" onClick={choose}>{exam === 'today' ? 'Non oggi' : 'Fai la prova oggi'}</button>}
      {error && <p class="error" role="alert">{error}</p>}
    </div>
  );
}

function useToday() {
  const [view, setView] = useState<TodayView | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const asked = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++asked.current;
    // Senza risposta resta ciò che c'era; una risposta superata da un'altra non conta.
    const next = await getToday().catch((e: unknown) => {
      if (mine === asked.current && e instanceof ApiError && e.status === 503) setUnavailable(e.detail);
      return null;
    });
    if (next && mine === asked.current) { setView(next); setUnavailable(null); }
  }, []);
  useEffect(() => {
    void reload();
    let day = rome.format(new Date());
    const again = () => { day = rome.format(new Date()); void reload(); };
    const visible = () => { if (document.visibilityState === 'visible') again(); };
    // Con «indietro» il browser può rimettere la pagina com'era, senza rifarla.
    const shown = (e: PageTransitionEvent) => { if (e.persisted) again(); };
    const timer = setInterval(() => { if (rome.format(new Date()) !== day) again(); }, 60_000);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pageshow', shown);
    return () => {
      asked.current = -1;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pageshow', shown);
    };
  }, [reload]);
  return { view, unavailable, reload };
}

/** `only`: la sola parte di una materia, nella sua pagina. Se il piano non arriva non si mostra niente, a meno che il server dica perché. */
export function Today({ only, onSaved }: { only?: PlannedSubject; onSaved: () => void }) {
  const { view, unavailable, reload } = useToday();
  if (!view) return unavailable === null ? null : <section class="plan"><p class="hint">{unavailable}</p></section>;
  const parts = view.subjects.filter((s) => only === undefined || s.id === only);
  if (parts.length === 0) return null;
  const todo = parts.flatMap((p) => p.items.filter((i) => !i.done).map((item) => ({ item, subject: SUBJECTS[p.id] })));
  // Ciò che oggi non è passato resta aperto, ma prima si va avanti con il resto.
  const next = todo.find(({ item }) => !item.tried) ?? todo[0];
  // Alla vigilia senza voci si rilegge: il pulsante salterebbe alla materia dopo.
  const [first] = parts;
  const rereading = first !== undefined && (first.daysLeft === 0 || first.daysLeft === 1) && first.items.length === 0;
  const begun = parts.some((p) => p.doneMinutes > 0);
  const saved = async () => { await reload(); onSaved(); };
  return (
    <section class="plan" aria-labelledby="today-title">
      <h2 id="today-title">Oggi</h2>
      <p class="hint">
        {view.minutesPerDay} minuti al giorno per {view.subjects.map((s) => SUBJECTS[s.id].label).join(' e ')}{view.subjects.length > 1 && ' insieme'}.{' '}
        Sistemi Operativi non è compreso: i suoi progressi stanno nell’altra app.
      </p>
      {view.rule && <p class="hint">{view.rule}</p>}
      {next && !rereading && <p><a class="primary" href={linkOf(next.item, next.subject).href}>{begun ? 'Continua da dove sei' : 'Comincia dalla prima voce'}</a></p>}
      <ExamDay view={view} reload={reload} />
      {parts.map((p) => <Part key={p.id} part={p} titled={parts.length > 1} />)}
      <Settings view={view} parts={parts} onSaved={saved} />
    </section>
  );
}
