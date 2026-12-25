import { describe, expect, test } from 'vitest';
import type { TodayItem, TodayView } from '@so/shared';
import { parseSavedToday, todayPlan, type SavedToday } from '../../src/today/day.ts';
import type { SubjectInput } from '../../src/today/subject.ts';
import { at, attempt, day, due, exams, fisica, NOW, oral, paths, statistica, step } from './fixtures.ts';

type Over = { s?: Partial<SubjectInput>; f?: Partial<SubjectInput>; minutes?: number; now?: string };
const plan = ({ s, f, minutes = 120, now = NOW }: Over = {}, saved: SavedToday | null = null) => todayPlan([statistica(s), fisica(f)], minutes, saved, now);
const sum = (items: TodayItem[]) => items.reduce((n, i) => n + i.minutes, 0);
const minutesOf = (v: TodayView) => v.subjects.map((x) => sum(x.items));
const ids = (v: TodayView) => v.subjects.map((x) => x.items.map((i) => (i.type === 'lesson' ? i.sezione : i.type === 'code' ? i.exerciseId : i.type === 'numeric' ? i.module : i.type)));
/** Due tipi di esercizio R già provati. */
const TWO = ['e1', 'e2'].map((e) => attempt({ exerciseId: `2026-01-22-${e}`, at: at(-9) }));
const LATER = '2027-01-04T15:00:00.000Z';

describe('due materie, un totale', () => {
  test('senza date: metà ciascuna, dentro il totale', () => {
    const { view } = plan();
    expect(minutesOf(view)).toEqual([60, 60]);
    expect(view.rule).toContain('parti uguali');
  });
  test('minuti minimi e massimi: mai oltre il totale, mai vuoto', () => {
    for (const minutes of [15, 480]) for (const done of [false, true]) {
      const { view } = plan({ minutes, s: { lessons: paths(5, 10, done), boxes: due(60) }, f: { lessons: paths(8, 6, done) } });
      const total = minutesOf(view).reduce((a, b) => a + b);
      expect(total).toBeGreaterThan(0);
      // Un esercizio R da solo può superare una giornata più corta di lui.
      expect(total).toBeLessThanOrEqual(Math.max(minutes, 40));
    }
  });
  test('esercizio R più lungo della quota: quel giorno Statistica prende di più, Fisica il resto', () => {
    const done = { lessons: paths(5, 10, true) };
    const { view } = plan({ minutes: 60, s: done });
    expect(view.subjects[0]!.items.some((i) => i.type === 'code')).toBe(true);
    expect(minutesOf(view)[1]).toBeGreaterThan(0);
    expect(minutesOf(view)[1]).toBeLessThanOrEqual(20);
    expect(view.subjects[0]!.notices.join()).toContain('40 minuti');
  });
  test('ciò che una materia non sa usare passa all’altra', () => {
    const { view } = plan({ f: { lessons: paths(8, 6, true), calc: [], questions: [] } });
    expect(minutesOf(view)).toEqual([120, 0]);
  });
  test('vigilia: solo quella materia, e gli avanzi non passano all’altra', () => {
    const { view } = plan({ s: { examDate: day(1), boxes: due(10) }, f: { examDate: day(20) } });
    expect(minutesOf(view)).toEqual([10, 0]);
    expect(view.rule).toContain('domani');
  });
  test('esame passato: niente voci, tutto all’altra', () => {
    const { view } = plan({ s: { examDate: day(-1) } });
    expect(view.subjects[0]).toMatchObject({ daysLeft: -1, items: [] });
    expect(minutesOf(view)[1]).toBe(120);
  });
  test('vigilia con l’altro esame vicino: viene prima, poi il resto del tempo all’altra; nessuna prova da 180 minuti', () => {
    const { view } = plan({ s: { examDate: day(3), lessons: paths(5, 10, true) }, f: { examDate: day(1), boxes: due(60) } });
    expect(view.subjects.map((s) => s.id)).toEqual(['fisica', 'statistica']);
    expect(minutesOf(view)[0]).toBe(30);
    expect(minutesOf(view)[1]).toBeGreaterThan(60);
    expect(minutesOf(view)[1]).toBeLessThanOrEqual(90);
    expect(view.subjects[1]!.items.some((i) => i.type === 'rehearsal')).toBe(false);
  });
  test('alla vigilia e nel giorno dell’altro esame nessuna prova nuova, neanche con quattro ore; quella aperta sì', () => {
    const s = { lessons: paths(5, 10, true), examDate: day(4), attempts: TWO };
    const open = { id: 'p1', label: 'X', left: 100, exercises: [] };
    for (const d of [0, 1]) {
      const rehearsals = (over: object) => plan({ s: { ...s, ...over }, f: { examDate: day(d) }, minutes: 240 }).view.subjects[1]!.items.filter((i) => i.type === 'rehearsal');
      expect(rehearsals({})).toEqual([]);
      expect(rehearsals({ exams: exams({ open }) })).toHaveLength(1);
    }
  });
  test('una prova da 180 minuti sta da sola, e lo dice; consegnata, è fatta', () => {
    const s = { lessons: paths(5, 10, true), examDate: day(7), attempts: TWO };
    const f = { examDate: day(20) };
    const first = plan({ s, f });
    expect(first.view.subjects.map((x) => x.items.map((i) => i.type))).toEqual([['rehearsal'], []]);
    expect(first.view.rule).toContain('180 minuti, più dei 120');
    const [item] = plan({ s: { ...s, exams: exams({ lastDay: day(0) }) }, f, now: LATER }, first.save).view.subjects[0]!.items;
    expect(item).toMatchObject({ type: 'rehearsal', done: true });
  });
  test('prova cominciata, anche da un’altra pagina: la voce diventa «riprendila»; il giorno dopo si ripropone quella', () => {
    const s = { lessons: paths(5, 10, true), examDate: day(7), attempts: TWO };
    const first = plan({ s });
    const going = exams({ open: { id: 'p1', label: 'Appello X', left: 100, exercises: [] } });
    const view = (now: string) => plan({ s: { ...s, exams: going }, now }, first.save).view.subjects[0]!.items[0];
    for (const now of [LATER, '2027-01-05T09:00:00.000Z']) expect(view(now)).toMatchObject({ title: 'Riprendi la prova: Appello X', path: '/statistica/prove/p1', minutes: 100 });
  });
  test('domanda d’orale: fatta quando c’è l’esito, comunque sia andata e da qualunque pagina', () => {
    const f = { lessons: paths(8, 6, true), oral: oral({ lastDay: day(-1) }) };
    const first = plan({ f });
    const item = first.view.subjects[1]!.items.find((i) => i.type === 'oral')!;
    const attempts = [attempt({ kind: 'theory', exerciseId: `orale:${item.type === 'oral' && item.id}`, outcome: 'fail', at: at(0), simulationId: 'prova:x:y' })];
    const { view } = plan({ f: { ...f, attempts }, now: LATER }, first.save);
    expect(view.subjects[1]!.items.filter((i) => i.done)).toEqual([{ ...item, done: true }]);
    expect(view.subjects[1]!.doneMinutes).toBe(5);
  });
  test('prova d’orale a metà: «continua»; finita: fatta', () => {
    const f = { lessons: paths(8, 6, true), oral: oral(), examDate: day(6) };
    const first = plan({ f, s: { examDate: day(30) } });
    const at1 = (o: ReturnType<typeof oral>) => plan({ f: { ...f, oral: o }, s: { examDate: day(30) }, now: LATER }, first.save).view.subjects[1]!.items.find((i) => i.type === 'rehearsal');
    expect(at1(oral())).toMatchObject({ title: 'Prova d’orale', path: '/fisica/orale/prova' });
    expect(at1(oral({ halfway: true }))).toMatchObject({ title: 'Continua la prova d’orale' });
    expect(at1(oral({ lastDay: day(0) }))).toMatchObject({ done: true });
  });
});

describe('l’elenco del giorno è stabile', () => {
  test('una voce fatta resta al suo posto, segnata; le altre non cambiano', () => {
    const first = plan();
    const lessons = paths(8, 6);
    lessons[0]!.steps[0] = step('1.1', { status: 'fatta', at: '2027-01-04T10:00:00.000Z' });
    const { view } = plan({ f: { lessons }, now: LATER }, first.save);
    expect(ids(view)).toEqual(ids(first.view));
    expect(view.subjects[1]!.items.filter((i) => i.done)).toHaveLength(1);
    expect(view.subjects[1]!.doneMinutes).toBe(5);
  });
  test('un calcolo sbagliato resta da riprovare, passato è fatto; l’id conta per intero', () => {
    const f = { lessons: paths(8, 6, true) };
    const first = plan({ f });
    const calc = first.view.subjects[1]!.items.filter((i) => i.type === 'numeric');
    expect(calc.length).toBeGreaterThan(1);
    const tried = (outcome: 'pass' | 'fail') => plan({ f: { ...f, attempts: [attempt({ kind: 'numeric', exerciseId: calc[0]!.module, outcome, at: at(0) })] }, now: LATER }, first.save).view.subjects[1]!.items;
    expect(tried('fail').filter((i) => i.tried)).toHaveLength(1);
    expect(tried('pass').filter((i) => i.done).map((i) => i.type === 'numeric' && i.module)).toEqual([calc[0]!.module]);
  });
  test('cambiano minuti o date: si rifà, tenendo ciò che è fatto', () => {
    const first = plan();
    const lessons = paths(5, 10);
    lessons[0]!.steps[0] = step('1.1', { status: 'fatta', at: '2027-01-04T10:00:00.000Z' });
    for (const over of [{ minutes: 60 }, { f: { examDate: day(5) } }] as Over[]) {
      const { view } = plan({ s: { lessons }, now: LATER, ...over }, first.save);
      expect(view.subjects[0]!.items[0]).toMatchObject({ sezione: '1.1', done: true });
      expect(minutesOf(view).reduce((a, b) => a + b)).toBeLessThanOrEqual(over.minutes ?? 120);
      expect(view.subjects[0]!.items.filter((i) => i.type === 'lesson' && i.sezione === '1.1')).toHaveLength(1);
    }
  });
  test('rifare l’elenco lo stesso giorno non fa perdere il turno di R', () => {
    const s = { lessons: paths(5, 10, true) };
    const first = plan({ s, minutes: 30 });
    expect(first.view.subjects[0]!.items.some((i) => i.type === 'code')).toBe(true);
    expect(plan({ s, minutes: 45 }, first.save).view.subjects[0]!.items.some((i) => i.type === 'code')).toBe(true);
  });
  test('il giorno cambia a mezzanotte di Roma', () => {
    const first = plan({ now: '2027-01-04T22:59:00.000Z' });
    expect(first.view.day).toBe('2027-01-04');
    expect(plan({ now: '2027-01-04T23:01:00.000Z' }, first.save).view.day).toBe('2027-01-05');
  });
  test('note illeggibili: esercizi e quiz restano; quando tornano, tornano anche le tappe', () => {
    const broken = { lessons: [], lessonProblems: ['Note non trovate.'] };
    const first = plan({ s: broken });
    expect(first.view.subjects[0]!.notices).toContain('Note non trovate.');
    expect(plan({}, first.save).view.subjects[0]!.items.some((i) => i.type === 'lesson')).toBe(true);
  });
  test('un esercizio sparito non resta da fare', () => {
    const s = { lessons: paths(5, 10, true) };
    const first = plan({ s });
    expect(plan({ s: { ...s, r: [], calc: [] } }, first.save).view.subjects[0]!.items.some((i) => i.type === 'code')).toBe(false);
  });
});

test('riga salvata: si rilegge com’era; se è guasta si rifà', () => {
  const { save } = plan();
  expect(parseSavedToday(JSON.stringify(save))).toEqual(save);
  for (const bad of [null, '{"day":', '{}', '[]', JSON.stringify({ ...save, subjects: { statistica: { items: [{ type: 'boh' }] } } })]) expect(parseSavedToday(bad)).toBeNull();
});
