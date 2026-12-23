/**
 * L'ordine dentro la giornata: chi si ferma a metà deve aver fatto ciò che pesa di più. Le voci sono quelle di
 * `buildPlan`, cambia solo l'ordine; un esercizio con le lezioni che lo preparano è un blocco solo.
 */
import type { PlanItem } from '@so/shared';
import { keyOf, type PlanInput } from './plan-context.ts';

/** Quanti minuti di argomenti d'esame nuovi vengono prima del primo esercizio. */
const TASTE_MINUTES = 10;

export function inOrder(items: PlanItem[], input: PlanInput): PlanItem[] {
  const topical = new Set(input.questions.filter((q) => q.topic).map((q) => q.id));
  const blocks: PlanItem[][] = [];
  const byExercise = new Map<string, PlanItem[]>();
  for (const item of items) {
    const key = item.type === 'code' ? keyOf(item.kind, item.exerciseId)
      : item.type === 'lesson' && item.prepares ? keyOf(item.prepares.kind, item.prepares.exerciseId) : null;
    let block = key === null ? undefined : byExercise.get(key);
    if (!block) {
      block = [];
      blocks.push(block);
      if (key !== null) byExercise.set(key, block);
    }
    block.push(item);
  }

  let taste = 0;
  let firstNew = true;
  const rank = (block: PlanItem[]): number => {
    // L'ultima del blocco è l'esercizio, se c'è.
    const item = block.at(-1)!;
    switch (item.type) {
      case 'simulation': return 0;
      case 'numeric': return 9;
      case 'code': {
        if (item.reason === 'da rifare: sbagliato in simulazione') return 1;
        if (item.reason.startsWith('da rifare')) return 5;
        if (!item.reason.startsWith('nuovo') || !firstNew) return 7;
        firstNew = false;
        return 4;
      }
      case 'theory':
      case 'lesson': {
        if (item.type === 'theory' && item.review) return item.ids.some((id) => topical.has(id)) ? 2 : 7;
        if (!item.reason.startsWith('argoment')) return 8;
        if (taste >= TASTE_MINUTES) return 6;
        taste += item.minutes;
        return 3;
      }
    }
  };
  return blocks.map((block) => ({ block, rank: rank(block) })).sort((a, b) => a.rank - b.rank).flatMap((b) => b.block);
}
