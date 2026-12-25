/**
 * L'elenco di oggi: si compone una volta e poi resta quello, con le voci fatte segnate. Si rifà il giorno dopo o se
 * cambiano le impostazioni. Funzione pura: chi la chiama salva `save`.
 */
import type { Attempt, ChapterPath, PathStep, PlanItem, StudyPlan, StudySettings } from '@so/shared';
import { romeDay } from '../rome.ts';
import { inOrder } from './order.ts';
import { keyOf, numericModule, type PlanInput } from './plan-context.ts';
import { NUMERIC } from './plan-turns.ts';
import { buildPlan } from './plan.ts';

export interface SavedDay {
  day: string;
  settings: StudySettings;
  items: PlanItem[];
  /** Le note che non si leggevano quando l'elenco è stato composto. */
  lessonProblems?: string[];
}

export const RETRY_REASON = 'oggi non è ancora passato, riprovalo';

/** Ciò che esiste adesso, per chiave come in `itemKey`; delle domande gli id. */
export interface Existing { keys: Set<string>; questions: Set<string> }

/**
 * Le voci aperte che portano ancora da qualche parte: una pagina che non esiste più non si può finire. L'elenco salvato
 * non si tocca: se il contenuto torna, torna anche la voce. Un quiz perde le domande sparite.
 */
export function reachable<T extends PlanItem>(items: T[], { keys, questions }: Existing): T[] {
  return items.flatMap((item): T[] => {
    if (item.done) return [item];
    if (item.type !== 'theory') return keys.has(itemKey(item)!) ? [item] : [];
    const ids = (item.ids ?? []).filter((id) => questions.has(id));
    if (ids.length === 0) return [];
    if (ids.length === item.ids.length) return [item];
    const count = Math.min(item.count, ids.length);
    return [{ ...item, ids, count, minutes: count }];
  });
}

const existing = (input: PlanInput): Existing => ({
  keys: new Set([
    ...input.exercises.map((e) => keyOf(e.kind, e.id)),
    ...lessonKeys(input.lessons),
    ...NUMERIC.map((m) => keyOf('numeric', m.module)),
    ...(input.simulationAvailable ? ['simulation'] : []),
  ]),
  questions: new Set(input.questions.map((q) => q.id)),
});

export const lessonKeys = (lessons: ChapterPath[], when: (s: PathStep) => boolean = () => true): string[] =>
  lessons.flatMap((p) => p.steps.filter(when).map((s) => `lesson/${p.chapter}/${s.sezione}`));

const sameSettings = (a: StudySettings, b: StudySettings): boolean =>
  a.examDate === b.examDate && a.mode === b.mode && a.minutesPerDay === b.minutesPerDay;

/** Ciò che identifica una voce che può essere fatta una volta sola al giorno; i quiz si riconoscono dalle domande. */
export function itemKey(item: PlanItem): string | null {
  switch (item.type) {
    case 'theory': return null;
    case 'lesson': return `lesson/${item.chapter}/${item.sezione}`;
    case 'code': return keyOf(item.kind, item.exerciseId);
    case 'numeric': return keyOf('numeric', item.module);
    case 'simulation': return 'simulation';
  }
}

/** Il lavoro di oggi: domande risposte, e chiavi di ciò che è passato o no. */
export interface DayWork { answered: Set<string>; passed: Set<string>; failed: Set<string> }

/** `idOf`: il nome con cui un esercizio numerico sta nell'elenco. */
export function workOf({ attempts, lessons }: Pick<PlanInput, 'attempts' | 'lessons'>, today: string, idOf: (a: Attempt) => string = numericModule): DayWork {
  const answered = new Set<string>();
  const passed = new Set<string>(lessonKeys(lessons, (s) => s.status === 'fatta'));
  const failed = new Set<string>();
  for (const a of attempts) {
    if (a.outcome === 'error' || romeDay(a.at) !== today) continue;
    // In una prova una risposta sbagliata torna in scatola 1 e il quiz oggi non la serve più; una giusta non muove la scatola: il quiz la serve ancora.
    if (a.kind === 'theory') { if (a.simulationId === null || a.outcome !== 'pass') answered.add(a.exerciseId); }
    else (a.outcome === 'pass' ? passed : failed).add(keyOf(a.kind, a.kind === 'numeric' ? idOf(a) : a.exerciseId));
  }
  return { answered, passed, failed };
}

function soWork(input: PlanInput, today: string): DayWork {
  const work = workOf(input, today);
  for (const s of input.simulations) if (s.submittedAt !== null && romeDay(s.submittedAt) === today) work.passed.add(`simulation/${s.mode}`);
  return work;
}

/** Segna le voci fatte. Un quiz a metà conta solo le domande che restano. */
export function progress<T extends PlanItem>(items: T[], { answered, passed, failed }: DayWork): T[] {
  return items.map((item) => {
    if (item.type === 'theory') {
      const rest = (item.ids ?? []).filter((id) => !answered.has(id)).length;
      if (!item.ids?.length) return item;
      return rest === 0 ? { ...item, done: true } : { ...item, count: rest, minutes: rest };
    }
    const key = item.type === 'simulation' ? `simulation/${item.mode}` : itemKey(item)!;
    if (passed.has(key)) return { ...item, done: true };
    return failed.has(key) ? { ...item, tried: true, reason: RETRY_REASON } : item;
  });
}

/** Le voci come salvate, sapendo quali sono già fatte: quelle restano anche se il contenuto sparisce. */
export const markDone = <T extends PlanItem>(items: T[], work: DayWork): T[] =>
  items.map((item) => (progress([item], work)[0]!.done ? { ...item, done: true } : item));

export function dailyPlan(input: PlanInput, saved: SavedDay | null, now: string): { plan: StudyPlan; save: SavedDay } {
  const fresh = buildPlan(input, now);
  const today = fresh.day;
  const work = soWork(input, today);
  let items = saved?.day === today ? saved.items : null;
  let lessonProblems = saved?.lessonProblems ?? [];
  // Composto senza delle note che ora si leggono: mancano le loro lezioni.
  const readableAgain = lessonProblems.some((p) => !input.lessonProblems?.includes(p));
  if (!items || !sameSettings(saved!.settings, input.settings) || readableAgain) {
    lessonProblems = input.lessonProblems ?? [];
    // Del vecchio elenco di oggi resta ciò che è fatto; i suoi minuti li conta già `buildPlan`.
    const kept = (items ?? []).filter((i) => progress([i], work)[0]!.done);
    const keys = new Set(kept.map(itemKey));
    items = [...kept, ...inOrder(fresh.items, input).filter((i) => itemKey(i) === null || !keys.has(itemKey(i)))];
  }
  return {
    plan: { ...fresh, items: progress(reachable(markDone(items, work), existing(input)), work) },
    save: { day: today, settings: input.settings, items, ...(lessonProblems.length > 0 && { lessonProblems }) },
  };
}
