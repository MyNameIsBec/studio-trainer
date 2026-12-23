import { describe, expect, test } from 'vitest';
import type { Attempt, ChapterPath, ExerciseSummary, PlanItem, StudySettings } from '@so/shared';
import { dailyPlan, type SavedDay } from '../../src/progress/daily.ts';
import type { PlanInput } from '../../src/progress/plan.ts';

const NOW = '2026-12-23T09:00:00.000Z';
const LATER = '2026-12-23T11:00:00.000Z';
const att = (p: Partial<Attempt> = {}): Attempt => ({
  kind: 'script', exerciseId: 's1', chapter: 12, outcome: 'pass', durationMs: 0, at: '2026-12-23T10:00:00.000Z', simulationId: null, ...p,
});
const ex = (id: string): ExerciseSummary => ({ id, kind: 'script', title: id, chapter: 12, family: 'bash' });
const questions = Array.from({ length: 30 }, (_, i) => ({ id: `q${i}`, chapter: 10 }));
const lessons: ChapterPath[] = [{ chapter: 1, title: 'Uno', steps: [{ sezione: '1.1', sezioni: ['1.1'], title: 'T', minutes: 3, status: 'da-fare', optional: false, questions: 0, practice: 0 }] }];
const settings: StudySettings = { examDate: '2027-01-21', mode: 'finale', minutesPerDay: 90 };
const input = (p: Partial<PlanInput> = {}): PlanInput => ({
  settings, attempts: [], help: [], exercises: ['s1', 's2', 's3', 's4'].map(ex), questions,
  boxes: new Map(questions.slice(0, 5).map((q) => [q.id, { box: 1, lastReview: '2026-12-20T09:00:00.000Z' }])),
  lessons, simulations: [], simulationAvailable: true, ...p,
});
const key = (i: PlanItem): string =>
  i.type === 'code' ? i.exerciseId : i.type === 'lesson' ? `L${i.sezione}` : i.type === 'theory' ? `T${i.chapter}${i.review ? 'r' : 'n'}` : i.type === 'numeric' ? i.module : 'SIM';
const first = () => dailyPlan(input(), null, NOW);

describe('l’elenco di oggi', () => {
  test('la prima volta è quello di buildPlan, e si salva con giorno e impostazioni', () => {
    const { plan, save } = first();
    expect(plan.items.length).toBeGreaterThan(3);
    expect(plan.items.every((i) => !i.done)).toBe(true);
    expect(save).toMatchObject({ day: '2026-12-23', settings });
    expect(save.items.map(key)).toEqual(plan.items.map(key));
  });

  test('fatta una voce, resta al suo posto segnata come fatta e le altre non cambiano', () => {
    const { plan, save } = first();
    const i = plan.items.findIndex((x) => x.type === 'code');
    const item = plan.items[i] as Extract<PlanItem, { type: 'code' }>;
    const next = dailyPlan(input({ attempts: [att({ exerciseId: item.exerciseId })] }), save, LATER);
    expect(next.plan.items.map(key)).toEqual(plan.items.map(key));
    expect(next.plan.items.map((x) => x.done === true)).toEqual(plan.items.map((_, j) => j === i));
    expect(next.plan.doneMinutes).toBe(15);
  });

  test('un tentativo non passato non segna la voce', () => {
    const { plan, save } = first();
    const id = (plan.items.find((x) => x.type === 'code') as { exerciseId: string }).exerciseId;
    const next = dailyPlan(input({ attempts: [att({ exerciseId: id, outcome: 'fail' })] }), save, LATER);
    expect(next.plan.items.some((x) => x.done)).toBe(false);
  });

  test('un quiz a metà conta le domande che restano; finito, è fatto', () => {
    const { save } = first();
    const quiz = save.items[0] as Extract<PlanItem, { type: 'theory' }>;
    expect(quiz.ids).toHaveLength(5);
    const answered = (n: number) => quiz.ids.slice(0, n).map((id) => att({ kind: 'theory', exerciseId: id, chapter: 10, outcome: 'fail' }));
    expect(dailyPlan(input({ attempts: answered(2) }), save, LATER).plan.items[0]).toMatchObject({ count: 3, minutes: 3 });
    expect(dailyPlan(input({ attempts: answered(5) }), save, LATER).plan.items[0]).toMatchObject({ done: true, count: 5 });
  });

  test('il lavoro fuori elenco non toglie voci', () => {
    const { plan, save } = first();
    const next = dailyPlan(input({ attempts: [att({ kind: 'monitor', exerciseId: 'altro' })] }), save, LATER);
    expect(next.plan.items.map(key)).toEqual(plan.items.map(key));
  });

  test('una simulazione consegnata segna solo la sua voce', () => {
    const i = input({ settings: { ...settings, examDate: '2027-01-02' } });
    const { plan, save } = dailyPlan(i, null, NOW);
    expect(plan.items[0]!.type).toBe('simulation');
    const simulations = [{ mode: 'finale' as const, durationMin: 120, submittedAt: '2026-12-23T10:00:00.000Z' }];
    const next = dailyPlan({ ...i, simulations }, save, LATER).plan;
    expect(next.items.map((x) => x.done === true)).toEqual(plan.items.map((_, j) => j === 0));
    // una prova di un'altra modalità non la segna
    const other = dailyPlan({ ...i, simulations: [{ ...simulations[0]!, mode: 'itinere' }] }, save, LATER).plan;
    expect(other.items.map(key)).toEqual(plan.items.map(key));
    expect(other.items[0]!.done).toBeFalsy();
  });

  test('cambiate le impostazioni si rifà, tenendo il fatto e contandone i minuti', () => {
    const { save } = first();
    const item = save.items.find((x) => x.type === 'code') as Extract<PlanItem, { type: 'code' }>;
    const changed = input({ settings: { ...settings, minutesPerDay: 30 }, attempts: [att({ exerciseId: item.exerciseId })] });
    const next = dailyPlan(changed, save, LATER);
    expect(next.plan.items[0]).toMatchObject({ exerciseId: item.exerciseId, done: true });
    expect(next.plan.items.filter((x) => x.type === 'code' && x.exerciseId === item.exerciseId)).toHaveLength(1);
    expect(next.plan.items.filter((x) => !x.done).reduce((n, x) => n + x.minutes, 0)).toBeLessThanOrEqual(30);
    expect(next.save.settings.minutesPerDay).toBe(30);
  });

  test('il giorno dopo si rifà', () => {
    const { save } = first();
    const next = dailyPlan(input(), save, '2026-12-24T09:00:00.000Z');
    expect(next.save.day).toBe('2026-12-24');
    expect(next.plan.items.some((x) => x.done)).toBe(false);
  });
});
