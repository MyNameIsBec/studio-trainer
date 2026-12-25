/** Uno studente finto: fa le voci dell'elenco, e sbaglia ogni tanto. */
import type { Attempt, TodayItem } from '@so/shared';
import { romeDay } from '../../src/rome.ts';
import { todayPlan, type SavedToday } from '../../src/today/day.ts';
import type { SubjectInput } from '../../src/today/subject.ts';
import { nextState } from '../../src/theory/leitner.ts';
import { day, NOW } from './fixtures.ts';

/** `now` va avanti a ogni chiamata. */
export function perform(input: SubjectInput, item: TodayItem, rng: () => number, now: () => string): void {
  const today = romeDay(now());
  const add = (a: Pick<Attempt, 'kind' | 'exerciseId'>, chapter = 1) => {
    const attempt: Attempt = { ...a, chapter, outcome: rng() < 0.7 ? 'pass' : 'fail', durationMs: 0, at: now(), simulationId: null };
    input.attempts.push(attempt);
    return attempt;
  };
  const answer = (id: string, chapter: number) => {
    const { outcome, at } = add({ kind: 'theory', exerciseId: id }, chapter);
    input.boxes.set(id, nextState(input.boxes.get(id) ?? null, outcome === 'pass', at));
  };
  if (item.type === 'theory') item.ids.forEach((id) => answer(id, item.chapter));
  else if (item.type === 'lesson') {
    const step = input.lessons.find((p) => p.chapter === item.chapter)!.steps.find((x) => x.sezione === item.sezione)!;
    Object.assign(step, { status: 'fatta', at: now() });
    input.questions.filter((q) => q.chapter === item.chapter && !input.boxes.has(q.id)).slice(0, step.questions).forEach((q) => answer(q.id, q.chapter));
  } else if (item.type === 'code') add({ kind: 'r', exerciseId: item.exerciseId });
  else if (item.type === 'numeric') add({ kind: 'numeric', exerciseId: item.module });
  else if (item.type === 'oral') answer(`orale:${item.id}`, item.chapter);
  else if (input.exams) {
    const key = input.exams.held.find((a) => item.title.includes(a.key))?.key;
    input.exams = { ...input.exams, held: input.exams.held.filter((a) => a.key !== key), lastDay: today, lastStart: today };
    for (const e of input.r.filter((x) => key && x.id.startsWith(key))) input.attempts.push({ kind: 'r', exerciseId: e.id, chapter: 1, outcome: 'pass', durationMs: 0, at: now(), simulationId: 'prova' });
  } else input.oral = { ...input.oral!, exams: { halfway: false, lastDay: today } };
}

export interface Walked { d: number; stat: TodayItem[]; fis: TodayItem[]; rule: string | null; notices: string[]; about: Record<string, string> }

/** Più giorni di seguito; `does`: quali voci si fanno. */
export function walk(inputs: [SubjectInput, SubjectInput], { minutes = 120, days, does = () => true, rng = () => 0 }: {
  minutes?: number; days: number; does?: (d: number, item: TodayItem) => boolean; rng?: () => number;
}): Walked[] {
  let saved: SavedToday | null = null;
  return Array.from({ length: days }, (_, d) => {
    let clock = Date.parse(NOW) + d * 86_400_000;
    const now = () => new Date(clock += 1000).toISOString();
    const { view, save } = todayPlan(inputs, minutes, saved, now());
    saved = save;
    const items = (id: string): TodayItem[] => view.subjects.find((s) => s.id === id)!.items;
    for (const input of inputs) for (const i of items(input.id)) if (does(d, i)) perform(input, i, rng, now);
    return { d, stat: items('statistica'), fis: items('fisica'), rule: view.rule, notices: view.subjects.flatMap((s) => s.notices), about: Object.fromEntries(view.subjects.map((s) => [s.id, s.notices.join(' ')])) };
  });
}
export { day };
