/** Un periodo intero, giorno per giorno, con uno studente che fa tutto e sbaglia ogni tanto: ciò che deve valere sempre. */
import { describe, expect, test } from 'vitest';
import { mulberry32, type Attempt, type TodayItem } from '@so/shared';
import { todayPlan, type SavedToday } from '../../src/today/day.ts';
import type { SubjectInput } from '../../src/today/subject.ts';
import { nextState } from '../../src/theory/leitner.ts';
import { day, fisica, NOW, statistica } from './fixtures.ts';

interface Opts { minutes: number; exams: [number | null, number | null]; days: number; skip?: number[] }
const HELD = /^2026-0[67]/;

function simulate({ minutes, exams, days, skip = [] }: Opts) {
  const rng = mulberry32(3);
  const inputs: SubjectInput[] = [statistica(), fisica()].map((s, i) => ({ ...s, examDate: exams[i] === null ? null : day(exams[i]!) }));
  let saved: SavedToday | null = null;
  const rDays: number[] = [];
  const calcDays: number[] = [];
  for (let d = 0; d < days; d++) {
    if (skip.includes(d)) continue;
    let clock = Date.parse(NOW) + d * 86_400_000;
    const now = () => new Date(clock += 1000).toISOString();
    const first = todayPlan(inputs, minutes, saved, now());
    saved = first.save;
    const where = `${minutes} min, esami ${exams}, giorno ${d}`;
    const total = first.view.subjects.flatMap((s) => s.items).reduce((n, i) => n + i.minutes, 0);
    expect(total, where).toBeLessThanOrEqual(Math.max(minutes, 40));
    const eve = exams.some((e) => e !== null && (e - d === 0 || e - d === 1));
    if (!eve && exams.some((e) => e === null || e > d)) expect(total, where).toBeGreaterThan(0);

    first.view.subjects.forEach((s, n) => {
      const input = inputs[n]!;
      const left = exams[n] === null ? null : exams[n]! - d;
      const isDone = (ref: string) => input.lessons.flatMap((p) => p.steps).find((x) => x.sezioni.includes(ref))!.status === 'fatta';
      if (left !== null && left < 0) expect(s.items, where).toEqual([]);
      if (left === 0 || left === 1) expect(s.items.every((i) => i.type === 'theory' && i.review), where).toBe(true);
      // Se oggi si leggono tutte le tappe rimaste, il ripasso può riempire ciò che avanza.
      const listed = new Set(s.items.flatMap((i) => (i.type === 'lesson' ? [i.sezione] : [])));
      const open = input.lessons.some((p) => p.steps.some((x) => x.status !== 'fatta' && !listed.has(x.sezione)));
      const review = s.items.filter((i) => i.type === 'theory').reduce((m, i) => m + i.minutes, 0);
      if (open && left === null) expect(review, where).toBeLessThanOrEqual(minutes / 2);
      for (const i of s.items) {
        if (i.type === 'code') {
          rDays.push(d);
          const others = input.r.filter((e) => !HELD.test(e.id) && !input.attempts.some((a) => a.exerciseId === e.id));
          if (HELD.test(i.exerciseId)) expect(others, where).toEqual([]);
          input.r.find((e) => e.id === i.exerciseId)!.study!.forEach((ref) => expect(isDone(ref), `${where}: ${i.exerciseId}`).toBe(true));
        }
        if (i.type === 'numeric' && s.id === 'statistica') calcDays.push(d);
        if (i.type === 'numeric') input.calc.find((e) => `calc:${e.id}` === i.module)!.study.forEach((ref) => expect(isDone(ref), `${where}: ${i.module}`).toBe(true));
      }
    });

    // Le tappe si segnano dopo aver controllato l'elenco: gli esercizi non devono contare su quelle di oggi.
    first.view.subjects.forEach((s, n) => s.items.forEach((i) => perform(inputs[n]!, i)));
    const end = todayPlan(inputs, minutes, saved, now()).view.subjects.flatMap((s) => s.items);
    expect(end.every((i) => i.done || i.tried), `${where}: tutto segnato`).toBe(true);
    expect(end).toHaveLength(first.view.subjects.flatMap((s) => s.items).length);

    function perform(input: SubjectInput, item: TodayItem): void {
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
    }
  }
  return { inputs, rDays, calcDays };
}

describe('tutto il periodo', { timeout: 60_000 }, () => {
  test.each([15, 30, 60, 120, 480])('%i minuti: senza date, date vicine, lontane, uguali, giorni saltati', (minutes) => {
    for (const exams of [[null, null], [4, 9], [9, 4], [null, 6], [27, 33], [12, 12], [0, 1], [-2, 8]] as Opts['exams'][]) simulate({ minutes, exams, days: 16 });
    simulate({ minutes, exams: [20, 25], days: 20, skip: [3, 4, 5, 11] });
  });

  test('un esercizio R arriva con ogni quota, e non sparisce per settimane', () => {
    // Fino a quando qualche esercizio è ancora nuovo.
    for (const [minutes, gap, days] of [[15, 20, 60], [30, 8, 40], [60, 4, 30], [120, 3, 25]] as const) {
      const { rDays } = simulate({ minutes, exams: [null, null], days });
      expect(rDays.length, `${minutes} minuti`).toBeGreaterThan(1);
      rDays.slice(1).forEach((d, i) => expect(d - rDays[i]!, `${minutes} minuti, dopo il giorno ${rDays[i]}`).toBeLessThanOrEqual(gap));
    }
  });

  test('in Statistica il calcolo non sparisce dietro agli esercizi R', () => {
    for (const minutes of [60, 90, 120, 150, 180, 240]) for (const exams of [[27, 33], [null, null]] as Opts['exams'][]) {
      const { rDays, calcDays } = simulate({ minutes, exams, days: 20 });
      expect(calcDays.length, `${minutes} min, ${exams}`).toBeGreaterThanOrEqual(3);
      expect(rDays.length, `${minutes} min, ${exams}`).toBeGreaterThanOrEqual(4);
    }
  });

  test('senza l’avviso le tappe finiscono prima degli ultimi giorni', () => {
    for (const minutes of [60, 90, 120, 180]) for (const exam of [10, 15, 20, 25]) {
      const inputs = [statistica({ examDate: day(exam) }), fisica({ examDate: day(exam) })];
      const { view } = todayPlan(inputs, minutes, null, NOW);
      if (view.subjects.some((s) => s.notices.length > 0)) continue;
      const end = simulate({ minutes, exams: [exam, exam], days: exam - 4 }).inputs;
      expect(end.flatMap((i) => i.lessons.flatMap((p) => p.steps)).filter((s) => s.status !== 'fatta'), `${minutes} min, ${exam} giorni`).toEqual([]);
    }
  });
});
