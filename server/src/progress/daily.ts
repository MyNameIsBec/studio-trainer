/**
 * L'elenco di oggi: si compone una volta e poi resta quello, con le voci fatte segnate. Si rifà il giorno dopo o se
 * cambiano le impostazioni. Funzione pura: chi la chiama salva `save`.
 */
import type { PlanItem, StudyPlan, StudySettings } from '@so/shared';
import { romeDay } from '../rome.ts';
import { keyOf, numericModule, type PlanInput } from './plan-context.ts';
import { buildPlan } from './plan.ts';

export interface SavedDay {
  day: string;
  settings: StudySettings;
  items: PlanItem[];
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
  for (const a of input.attempts) {
    if (a.outcome === 'error' || romeDay(a.at) !== today) continue;
    // Le risposte date in una prova non spostano le scatole: il quiz quelle domande le serve ancora.
    if (a.kind === 'theory') { if (a.simulationId === null) answered.add(a.exerciseId); }
    else if (a.outcome === 'pass') passed.add(keyOf(a.kind, a.kind === 'numeric' ? numericModule(a) : a.exerciseId));
  }
  for (const s of input.simulations) if (s.submittedAt !== null && romeDay(s.submittedAt) === today) passed.add(`simulation/${s.mode}`);
  for (const p of input.lessons) for (const s of p.steps) if (s.status === 'fatta') passed.add(`lesson/${p.chapter}/${s.sezione}`);

  return items.map((item) => {
    if (item.type === 'theory') {
      const rest = item.ids.filter((id) => !answered.has(id)).length;
      return rest === 0 ? { ...item, done: true } : { ...item, count: rest, minutes: rest };
    }
    const done = passed.has(item.type === 'simulation' ? `simulation/${item.mode}` : itemKey(item)!);
    return done ? { ...item, done: true } : item;
  });
}

export function dailyPlan(input: PlanInput, saved: SavedDay | null, now: string): { plan: StudyPlan; save: SavedDay } {
  const fresh = buildPlan(input, now);
  const today = fresh.day;
  let items = saved?.day === today ? saved.items : null;
  if (!items || !sameSettings(saved!.settings, input.settings)) {
    // Del vecchio elenco di oggi resta ciò che è fatto; i suoi minuti li conta già `buildPlan`.
    const kept = progress(items ?? [], input, today).flatMap((p, i) => (p.done ? [items![i]!] : []));
    const keys = new Set(kept.map(itemKey));
    items = [...kept, ...fresh.items.filter((i) => itemKey(i) === null || !keys.has(itemKey(i)))];
  }
  return { plan: { ...fresh, items: progress(items, input, today) }, save: { day: today, settings: input.settings, items } };
}
