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
    const at = save.items.findIndex((i) => i.type === 'theory' && i.review);
    const quiz = save.items[at] as Extract<PlanItem, { type: 'theory' }>;
    expect(quiz.ids).toHaveLength(5);
    const answered = (n: number) => quiz.ids.slice(0, n).map((id) => att({ kind: 'theory', exerciseId: id, chapter: 10, outcome: 'fail' }));
    expect(dailyPlan(input({ attempts: answered(2) }), save, LATER).plan.items[at]).toMatchObject({ count: 3, minutes: 3 });
    expect(dailyPlan(input({ attempts: answered(5) }), save, LATER).plan.items[at]).toMatchObject({ done: true, count: 5 });
  });

  test('in prova: le sbagliate escono dal quiz di oggi, che non le serve più; le giuste restano da fare', () => {
    const { save } = first();
    const at = save.items.findIndex((i) => i.type === 'theory' && i.review);
    const quiz = save.items[at] as Extract<PlanItem, { type: 'theory' }>;
    const exam = (ids: string[], outcome: 'pass' | 'fail') =>
      ids.map((id) => att({ kind: 'theory', exerciseId: id, chapter: 10, outcome, simulationId: 'sim-1' }));
    const item = (attempts: Attempt[]) => dailyPlan(input({ attempts }), save, LATER).plan.items[at]!;
    expect(item(exam(quiz.ids, 'fail'))).toMatchObject({ done: true });
    expect(item(exam(quiz.ids.slice(0, 2), 'fail'))).toMatchObject({ count: 3, minutes: 3 });
    expect(item(exam(quiz.ids, 'pass'))).toMatchObject({ count: 5 });
    expect(item(exam(quiz.ids, 'pass')).done).toBeFalsy();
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

describe('giro 2: l’elenco salvato e i contenuti che cambiano', () => {
  const keys = (items: PlanItem[]) => items.map(key);

  test('esercizio, lezione, domande e simulazione che non esistono più: le voci aperte escono, le fatte restano', () => {
    const { save } = first();
    const gone = input({ exercises: [], lessons: [], questions: [], boxes: new Map() });
    expect(dailyPlan(gone, save, LATER).plan.items.filter((i) => i.type !== 'numeric')).toEqual([]);
    const id = (save.items.find((i) => i.type === 'code') as { exerciseId: string }).exerciseId;
    const done = dailyPlan({ ...gone, attempts: [att({ exerciseId: id })] }, save, LATER).plan.items.filter((i) => i.type !== 'numeric');
    expect(done).toMatchObject([{ exerciseId: id, done: true }]);
  });

  test('se il contenuto torna, torna anche la voce', () => {
    const { plan, save } = first();
    const hidden = dailyPlan(input({ exercises: [] }), save, LATER);
    expect(keys(dailyPlan(input(), hidden.save, LATER).plan.items)).toEqual(keys(plan.items));
  });

  test('un quiz perde solo le domande che non ci sono più; senza `ids` esce', () => {
    const { save } = first();
    const quiz = save.items.find((i) => i.type === 'theory' && i.review) as Extract<PlanItem, { type: 'theory' }>;
    const fewer = questions.filter((q) => q.id !== quiz.ids[0]);
    const next = dailyPlan(input({ questions: fewer }), save, LATER).plan.items.find((i) => i.type === 'theory' && i.review);
    expect(next).toMatchObject({ count: quiz.ids.length - 1, minutes: quiz.ids.length - 1, ids: quiz.ids.slice(1) });
    const broken = { ...save, items: save.items.map((i) => (i === quiz ? { ...i, ids: undefined as unknown as string[] } : i)) };
    expect(dailyPlan(input(), broken, LATER).plan.items.some((i) => i.type === 'theory' && i.review)).toBe(false);
  });

  test('fallito oggi: non è più «nuovo», è segnato come provato e lo dice', () => {
    const { save } = first();
    const id = (save.items.find((i) => i.type === 'code') as { exerciseId: string }).exerciseId;
    const next = dailyPlan(input({ attempts: [att({ exerciseId: id, outcome: 'fail' })] }), save, LATER).plan;
    expect(next.items.find((i) => i.type === 'code' && i.exerciseId === id)).toMatchObject({ tried: true, reason: 'oggi non è ancora passato, riprovalo' });
    expect(next.items.filter((i) => i.tried)).toHaveLength(1);
  });

  test('composto con le note illeggibili: si ricompone quando tornano, tenendo il fatto', () => {
    const blind = input({ lessons: [], lessonProblems: ['Cartella delle note non trovata.'] });
    const { plan, save } = dailyPlan(blind, null, NOW);
    expect(plan.items.some((i) => i.type === 'lesson')).toBe(false);
    const id = (plan.items.find((i) => i.type === 'code') as { exerciseId: string }).exerciseId;
    // ancora illeggibili: resta quello
    expect(keys(dailyPlan(blind, save, LATER).plan.items)).toEqual(keys(plan.items));
    const back = dailyPlan(input({ attempts: [att({ exerciseId: id })] }), save, LATER).plan;
    expect(back.items.some((i) => i.type === 'lesson')).toBe(true);
    expect(back.items[0]).toMatchObject({ exerciseId: id, done: true });
    expect(back.items.filter((i) => i.type === 'code' && i.exerciseId === id)).toHaveLength(1);
  });
});

describe('giro 2: l’ordine dentro la giornata', () => {
  const step = (sezione: string) => ({ sezione, sezioni: [sezione], title: sezione, minutes: 6, status: 'da-fare' as const, optional: false, questions: 0, practice: 0 });
  const topic = Array.from({ length: 4 }, (_, i) => ({ id: `t${i}`, chapter: 10, sezione: `10.${i + 1}`, topic: 'deadlock' as const }));
  const other = Array.from({ length: 4 }, (_, i) => ({ id: `o${i}`, chapter: 1, sezione: '1.1' }));
  const full = () => input({
    settings: { ...settings, minutesPerDay: 240 },
    questions: [...topic, { id: 'r', chapter: 9, topic: 'primitive-me' as const }, ...other],
    boxes: new Map(['r', ...other.map((q) => q.id)].map((id) => [id, { box: 1 as const, lastReview: '2026-12-20T09:00:00.000Z' }])),
    lessons: [
      { chapter: 10, title: 'D', steps: topic.map((q) => step(q.sezione)) },
      { chapter: 12, title: 'B', steps: [step('12.1')] },
      { chapter: 1, title: 'U', steps: [step('1.1')] },
    ],
    exercises: [{ ...ex('altro'), study: ['12.1'] }, ex('nuovo'), ex('rifare'), ex('simulato'), ex('vecchio')],
    attempts: [
      att({ exerciseId: 'simulato', outcome: 'fail', at: '2026-12-22T10:00:00.000Z', simulationId: 'p' }),
      att({ exerciseId: 'rifare', outcome: 'fail', at: '2026-12-22T11:00:00.000Z' }),
      att({ exerciseId: 'vecchio', at: '2026-12-01T10:00:00.000Z' }),
    ],
  });

  test('prima ciò che pesa: errori in prova, ripasso d’esame, un assaggio degli argomenti, il primo nuovo, poi il resto', () => {
    const order = dailyPlan(full(), null, NOW).plan.items.map(key).filter((k) => !['scheduling', 'banker', 'placement', 'translation', 'paging'].includes(k));
    const at = (k: string) => { expect(order, k).toContain(k); return order.indexOf(k); };
    const sequence = ['simulato', 'T9r', 'L10.1', 'L10.2', 'L12.1', 'altro', 'rifare', 'L10.3', 'L10.4'];
    expect(order.slice(0, sequence.length)).toEqual(sequence);
    for (const late of ['nuovo', 'vecchio', 'T1r']) expect(at(late)).toBeGreaterThan(at('L10.4'));
    expect(at('L1.1')).toBeGreaterThan(Math.max(at('nuovo'), at('vecchio'), at('T1r')));
  });
});
