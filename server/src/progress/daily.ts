/**
 * L'elenco di oggi: si compone una volta e poi resta quello, con le voci fatte segnate. Si rifà il giorno dopo o se
 * cambiano le impostazioni. Funzione pura: chi la chiama salva `save`.
 */
import type { PlanItem, StudyPlan, StudySettings } from '@so/shared';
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

/**
 * Le voci aperte che portano ancora da qualche parte: una pagina che non esiste più non si può finire. L'elenco salvato
 * non si tocca: se il contenuto torna, torna anche la voce. Un quiz perde le domande sparite.
 */
function reachable(items: PlanItem[], input: PlanInput): PlanItem[] {
  const exercises = new Set(input.exercises.map((e) => keyOf(e.kind, e.id)));
  const lessons = new Set(input.lessons.flatMap((p) => p.steps.map((s) => `lesson/${p.chapter}/${s.sezione}`)));
  const questions = new Set(input.questions.map((q) => q.id));
  const modules = new Set(NUMERIC.map((m) => keyOf('numeric', m.module)));
  return items.flatMap((item): PlanItem[] => {
    if (item.done) return [item];
    switch (item.type) {
      case 'theory': {
        const ids = (item.ids ?? []).filter((id) => questions.has(id));
        if (ids.length === 0) return [];
        if (ids.length === item.ids.length) return [item];
        const count = Math.min(item.count, ids.length);
        return [{ ...item, ids, count, minutes: count }];
      }
      case 'simulation': return input.simulationAvailable ? [item] : [];
      case 'code': return exercises.has(itemKey(item)!) ? [item] : [];
      case 'lesson': return lessons.has(itemKey(item)!) ? [item] : [];
      case 'numeric': return modules.has(itemKey(item)!) ? [item] : [];
    }
  });
}

const sameSettings = (a: StudySettings, b: StudySettings): boolean =>
  a.examDate === b.examDate && a.mode === b.mode && a.minutesPerDay === b.minutesPerDay;

/** Ciò che identifica una voce che può essere fatta una volta sola al giorno; i quiz si riconoscono dalle domande. */
function itemKey(item: PlanItem): string | null {
  switch (item.type) {
    case 'theory': return null;
    case 'lesson': return `lesson/${item.chapter}/${item.sezione}`;
    case 'code': return keyOf(item.kind, item.exerciseId);
    case 'numeric': return keyOf('numeric', item.module);
    case 'simulation': return 'simulation';
  }
}

/** Segna le voci fatte. Un quiz a metà conta solo le domande che restano. */
function progress(items: PlanItem[], input: PlanInput, today: string): PlanItem[] {
  const answered = new Set<string>();
  const passed = new Set<string>();
  const failed = new Set<string>();
  for (const a of input.attempts) {
    if (a.outcome === 'error' || romeDay(a.at) !== today) continue;
    // In una prova una risposta sbagliata torna in scatola 1 e il quiz oggi non la serve più; una giusta non muove la scatola: il quiz la serve ancora.
    if (a.kind === 'theory') { if (a.simulationId === null || a.outcome !== 'pass') answered.add(a.exerciseId); }
    else (a.outcome === 'pass' ? passed : failed).add(keyOf(a.kind, a.kind === 'numeric' ? numericModule(a) : a.exerciseId));
  }
  for (const s of input.simulations) if (s.submittedAt !== null && romeDay(s.submittedAt) === today) passed.add(`simulation/${s.mode}`);
  for (const p of input.lessons) for (const s of p.steps) if (s.status === 'fatta') passed.add(`lesson/${p.chapter}/${s.sezione}`);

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
const markDone = (items: PlanItem[], input: PlanInput, today: string): PlanItem[] =>
  items.map((item) => (progress([item], input, today)[0]!.done ? { ...item, done: true } : item));

export function dailyPlan(input: PlanInput, saved: SavedDay | null, now: string): { plan: StudyPlan; save: SavedDay } {
  const fresh = buildPlan(input, now);
  const today = fresh.day;
  let items = saved?.day === today ? saved.items : null;
  let lessonProblems = saved?.lessonProblems ?? [];
  // Composto senza delle note che ora si leggono: mancano le loro lezioni.
  const readableAgain = lessonProblems.some((p) => !input.lessonProblems?.includes(p));
  if (!items || !sameSettings(saved!.settings, input.settings) || readableAgain) {
    lessonProblems = input.lessonProblems ?? [];
    // Del vecchio elenco di oggi resta ciò che è fatto; i suoi minuti li conta già `buildPlan`.
    const kept = (items ?? []).filter((i) => progress([i], input, today)[0]!.done);
    const keys = new Set(kept.map(itemKey));
    items = [...kept, ...inOrder(fresh.items, input).filter((i) => itemKey(i) === null || !keys.has(itemKey(i)))];
  }
  return {
    plan: { ...fresh, items: progress(reachable(markDone(items, input, today), input), input, today) },
    save: { day: today, settings: input.settings, items, ...(lessonProblems.length > 0 && { lessonProblems }) },
  };
}
