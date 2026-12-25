/** Composizione delle prove di Statistica: funzioni pure sugli esercizi in R e su ciò che lo studente ha già fatto. */
import { mulberry32, parseRExerciseId, R_SLOTS, shuffle, type Attempt, type ExerciseSummary, type RExamItem, type RExamSpec, type RHistory } from '@so/shared';
import type { HelpRecord } from '../store/db.ts';

export interface Appello { key: string; label: string; exercises: RExamItem[] }

/** Gli appelli completi, dal più vecchio. */
export function appelli(list: Pick<ExerciseSummary, 'id' | 'exam'>[]): Appello[] {
  const found = new Map<string, Appello>();
  for (const { id, exam } of list) {
    const parsed = parseRExerciseId(id);
    if (!parsed) continue;
    const a = found.get(parsed.appello) ?? { key: parsed.appello, label: exam ?? parsed.appello, exercises: [] };
    a.exercises.push({ slot: parsed.slot, id });
    found.set(a.key, a);
  }
  return [...found.values()]
    .map((a) => ({ ...a, exercises: a.exercises.sort((x, y) => x.slot.localeCompare(y.slot)) }))
    .filter((a) => a.exercises.length === R_SLOTS.length)
    .sort((a, b) => a.key.localeCompare(b.key));
}

/** Gli esercizi già visti; chi non c'è è nuovo. */
export type SeenMap = Map<string, { history: RHistory; at: string }>;

/**
 * `attempts` in ordine di tempo crescente. Conta l'ultimo tentativo; la soluzione letta senza provarci è comunque «visto»,
 * e così ogni esercizio di una prova avviata (`started`), anche se poi è stata abbandonata o R era guasto.
 */
export function historyOf(attempts: Attempt[], help: HelpRecord[], started: Pick<RExamSpec, 'startedAt' | 'exercises'>[] = []): SeenMap {
  const seen: SeenMap = new Map();
  for (const { exerciseId, outcome, at } of attempts) seen.set(exerciseId, { history: outcome === 'pass' ? 'superato' : 'non-superato', at });
  for (const { exerciseId, what, kind, at } of help) {
    if (kind !== 'r' || what !== 'solution') continue;
    const before = seen.get(exerciseId);
    seen.set(exerciseId, { history: before?.history ?? 'soluzione-vista', at: before && before.at > at ? before.at : at });
  }
  for (const { startedAt, exercises } of started) {
    for (const { id } of exercises) {
      const before = seen.get(id);
      seen.set(id, { history: before?.history ?? 'visto-in-prova', at: before && before.at > startedAt ? before.at : startedAt });
    }
  }
  return seen;
}

/** Quanti appelli, fra i più recenti, restano da parte come prove finali. */
const HELD = 2;
const MIN_POOL = R_SLOTS.length;

/** Gli ultimi appelli, finché non si fanno come appello o non se ne sono già visti tutti gli esercizi. `started` e `seen`: senza le prove abbandonate. */
export const heldAppelli = (pool: Appello[], started: Pick<RExamSpec, 'kind' | 'exercises'>[], seen: SeenMap): Appello[] =>
  pool.slice(-HELD).filter(({ exercises }) => !exercises.every((e) => seen.has(e.id))
    && !started.some((s) => s.kind === 'appello' && s.exercises.some((x) => exercises.some((e) => e.id === x.id))));

/** Gli appelli da cui pesca la prova mista; se senza quelli da parte non bastano, tutti. */
export function mixedPool(pool: Appello[], started: Pick<RExamSpec, 'kind' | 'exercises'>[], seen: SeenMap): Appello[] {
  const held = heldAppelli(pool, started, seen);
  const rest = pool.filter((a) => !held.includes(a));
  return rest.length >= MIN_POOL ? rest : pool;
}

/** Quanto è poco adatta una scelta: esercizi già visti, poi superati, poi visti di recente. Si confronta in quest'ordine. */
type Cost = readonly [seen: number, passed: number, recent: number];
const NONE: Cost = [0, 0, 0];
const less = (a: Cost, b: Cost): boolean => {
  const i = a.findIndex((x, j) => x !== b[j]);
  return i >= 0 && a[i]! < b[i]!;
};

/**
 * Un esercizio per posto da quattro appelli diversi. Si provano tutte le combinazioni (840 con sette appelli): scegliendo
 * posto per posto un appello preso presto può togliere l'unico esercizio nuovo di un posto dopo. A parità decide il seme.
 */
export function composeMixed(seed: number, pool: Appello[], seen: SeenMap): RExamItem[] | null {
  const rng = mulberry32(seed);
  const options = R_SLOTS.map((slot) => shuffle(rng, pool).map((a) => {
    const item = a.exercises.find((e) => e.slot === slot)!;
    const past = seen.get(item.id);
    const cost: Cost = past ? [1, past.history === 'superato' ? 1 : 0, Date.parse(past.at)] : NONE;
    return { item, appello: a.key, cost };
  }));
  let best: { items: RExamItem[]; cost: Cost } | null = null;
  const visit = (items: RExamItem[], used: string[], cost: Cost): void => {
    const next = options[items.length];
    if (!next) {
      if (!best || less(cost, best.cost)) best = { items, cost };
      return;
    }
    for (const o of next) {
      if (!used.includes(o.appello)) visit([...items, o.item], [...used, o.appello], [cost[0] + o.cost[0], cost[1] + o.cost[1], cost[2] + o.cost[2]]);
    }
  };
  visit([], [], NONE);
  return (best as { items: RExamItem[] } | null)?.items ?? null;
}
