/** Due esami vicini fra loro, prove rimandate, prestiti: ciò che si vede solo su più giorni o a metà giornata. */
import { describe, expect, test } from 'vitest';
import type { TodayItem, TodayView } from '@so/shared';
import { parseSavedToday, todayPlan, type SavedToday } from '../../src/today/day.ts';
import type { SubjectInput } from '../../src/today/subject.ts';
import { at, attempt, calcExercises, day, due, exams, fisica, NOW, oral, paths, rExercises, statistica, step } from './fixtures.ts';
import { walk } from './student.ts';

const DONE5 = () => paths(5, 10, true);
const DONE8 = () => paths(8, 6, true);
const sum = (items: TodayItem[]): number => items.reduce((n, i) => n + i.minutes, 0);
const triedR = (when = -9) => rExercises.filter((e) => e.id < '2026-02').map((e) => attempt({ exerciseId: e.id, at: at(when) }));
const allR = (when = -9) => rExercises.filter((e) => e.id < '2026-06').map((e) => attempt({ exerciseId: e.id, at: at(when) }));
const plan = (s: Partial<SubjectInput>, f: Partial<SubjectInput>, minutes = 120, saved: SavedToday | null = null, now = NOW) => todayPlan([statistica(s), fisica(f)], minutes, saved, now);
const itemsOf = (v: TodayView, id: string): TodayItem[] => v.subjects.find((s) => s.id === id)!.items;
const isExam = (i: TodayItem): boolean => i.type === 'rehearsal';
const LATER = '2027-01-04T15:00:00.000Z';

describe('prova di Statistica con l’altro esame vicino', () => {
  test.each([[13, 8, 120], [13, 9, 60], [11, 3, 120], [12, 9, 120], [20, 15, 120]])('Statistica %i, Fisica %i, %i minuti: nessuna prova nei 5 giorni prima di Fisica; se la finestra lo permette, dopo', (s, f, minutes) => {
    const log = walk([statistica({ examDate: day(s), lessons: DONE5(), attempts: triedR() }), fisica({ examDate: day(f) })], { minutes, days: s });
    const on = log.filter((x) => x.stat.some(isExam)).map((x) => x.d);
    expect(on.filter((d) => f - d >= 0 && f - d <= 5)).toEqual([]);
    expect(on.length).toBeGreaterThan(0);
  });
  test('dopo Fisica la finestra è ancora aperta: la prima finale si fa lì', () => {
    const log = walk([statistica({ examDate: day(11), lessons: DONE5(), attempts: triedR() }), fisica({ examDate: day(3) })], { days: 11 });
    expect(log.filter((x) => x.stat.some(isExam)).map((x) => x.d)).toEqual([4, 7]);
  });
  test('senza data di Statistica: mai con Fisica entro 5 giorni', () => {
    const s = { lessons: DONE5(), attempts: [...allR(), ...calcExercises(3).map((e) => attempt({ kind: 'numeric', exerciseId: `calc:${e.id}`, at: at(-9) }))] };
    for (const [left, there] of [[4, false], [5, false], [6, true], [null, true]] as const) {
      expect(itemsOf(plan(s, { examDate: left === null ? null : day(left) }).view, 'statistica').some(isExam), String(left)).toBe(there);
    }
  });
  test('esami lo stesso giorno: le due prove restano', () => {
    const log = walk([statistica({ examDate: day(12), lessons: DONE5(), attempts: triedR() }), fisica({ examDate: day(12) })], { days: 12 });
    expect(log.filter((x) => x.stat.some(isExam))).toHaveLength(2);
  });
});

describe('esami oggi e domani', () => {
  const list = { boxes: due(100) };
  test.each([['fisica', 1, 0], ['statistica', 0, 1]] as const)('%s ha l’esame oggi: viene prima, l’altra usa il tempo che resta', (today, s, f) => {
    const { view } = plan({ examDate: day(s), ...list }, { examDate: day(f), ...list });
    expect(view.subjects.map((x) => x.id)[0]).toBe(today);
    expect(view.subjects.map((x) => sum(x.items))).toEqual([30, 90]);
    expect(view.rule).toMatch(/oggi, quello di .* domani: prima .* poi, dopo l’esame/);
    expect(view.rule).not.toContain('metà');
  });
  test('tutti e due domani: la frase dice i minuti veri', () => {
    const { view } = plan({ examDate: day(1), ...list }, { examDate: day(1), ...list });
    expect(view.subjects.map((x) => sum(x.items))).toEqual([30, 30]);
    expect(view.rule).toContain('al massimo 30 minuti ciascuno');
  });
  test('vigilia senza niente in scadenza: domande d’orale già viste, e i capitoli', () => {
    const boxes: SubjectInput['boxes'] = new Map([['orale:o1', { box: 3, lastReview: at(-1) }], ['orale:o2', { box: 2, lastReview: at(-1) }]]);
    const { view } = plan({ examDate: day(20) }, { examDate: day(1), oral: oral(), boxes });
    expect(view.subjects[0]).toMatchObject({ id: 'fisica', items: [{ type: 'oral', id: 'o2', review: true }, { type: 'oral', id: 'o1', review: true }] });
    expect(view.subjects[0]!.reread).toHaveLength(8);
  });
});

describe('prova finale proposta e non fatta', () => {
  test('torna il giorno dopo; dopo due giorni di fila uno per il resto', () => {
    const log = walk([statistica({ examDate: day(10), lessons: DONE5(), attempts: triedR() }), fisica({ examDate: day(14) })], { days: 9, does: (_, i) => !isExam(i) });
    const left = log.filter((x) => x.stat.some(isExam)).map((x) => 10 - x.d);
    expect(left).toEqual([10, 9, 7, 6, 4, 3]);
  });
  test('un giorno saltato non la perde', () => {
    const log = walk([statistica({ examDate: day(8), lessons: DONE5(), attempts: triedR() }), fisica({ examDate: day(12) })], { days: 7, does: (d) => 8 - d !== 4 });
    const left = log.filter((x) => x.stat.some(isExam)).map((x) => 8 - x.d);
    expect(left).toEqual([8, 4, 3]);
  });
});

describe('prova cominciata a metà giornata', () => {
  test('dalla pagina Prove: compare in cima, i suoi esercizi spariscono finché è aperta', () => {
    const s = { lessons: DONE5(), examDate: day(20) };
    const first = plan(s, { examDate: day(27) });
    const code = itemsOf(first.view, 'statistica').find((i) => i.type === 'code')!;
    const id = code.type === 'code' ? code.exerciseId : '';
    const open = { id: 'p1', label: 'Appello X', left: 170, exercises: [id] };
    const during = plan({ ...s, exams: exams({ open, lastStart: day(0) }) }, { examDate: day(27) }, 120, first.save, LATER);
    expect(itemsOf(during.view, 'statistica')[0]).toMatchObject({ type: 'rehearsal', title: 'Riprendi la prova: Appello X', minutes: 170 });
    expect(itemsOf(during.view, 'statistica').some((i) => i.type === 'code')).toBe(false);
    // Consegnata: fatta, e la riga si rilegge.
    const after = plan({ ...s, exams: exams({ lastDay: day(0) }) }, { examDate: day(27) }, 120, parseSavedToday(JSON.stringify(during.save)), LATER);
    expect(itemsOf(after.view, 'statistica')[0]).toMatchObject({ title: 'Prova: Appello X', path: '/statistica/prove/p1', done: true });
    // Abbandonata: la voce sparisce e l'esercizio torna.
    const left = plan({ ...s, exams: exams({ lastStart: day(0) }) }, { examDate: day(27) }, 120, during.save, LATER);
    expect(itemsOf(left.view, 'statistica').some(isExam)).toBe(false);
    expect(itemsOf(left.view, 'statistica').some((i) => i.type === 'code')).toBe(true);
  });
  test('prova d’orale a metà: in cima; finita, fatta', () => {
    const first = plan({}, { oral: oral() });
    const during = plan({}, { oral: oral({ halfway: true }) }, 120, first.save, LATER);
    expect(itemsOf(during.view, 'fisica')[0]).toMatchObject({ title: 'Continua la prova d’orale' });
    expect(itemsOf(plan({}, { oral: oral({ lastDay: day(0) }) }, 120, during.save, LATER).view, 'fisica')[0]).toMatchObject({ type: 'rehearsal', done: true });
  });
  test('una prova di ieri consegnata oggi non vale tre ore di oggi', () => {
    const { view } = plan({ lessons: DONE5(), exams: exams({ lastDay: day(0), lastStart: day(-1) }) }, {});
    expect(view.subjects[0]!.doneMinutes).toBe(15);
  });
});

describe('avviso sulle tappe', () => {
  const number = (text: string) => Number(/in tutto, a (\d+)/.exec(text)?.[1]);
  const NO_NUMBER = /difficilmente/;
  test.each([[8, 11], [12, 16], [15, 20], [20, 27], [10, 10], [9, null]] as const)('esami a %s e %s: il numero è realistico, e scritto nei minuti toglie l’avviso', (s, f) => {
    for (const minutes of [30, 60, 90, 120, 180, 300]) {
      const at_ = (m: number) => new Map(plan({ examDate: day(s) }, { examDate: f === null ? null : day(f) }, m).view.subjects.map((x) => [x.id, x.notices.filter((n) => /Rest[ao]/.test(n)).join()]));
      const found = [...at_(minutes)].filter(([, n]) => n !== '');
      const numbered = found.filter(([, n]) => !Number.isNaN(number(n)));
      expect(found.filter((x) => !numbered.includes(x)).every(([, n]) => NO_NUMBER.test(n)), `${minutes}`).toBe(true);
      const numbers = new Set(numbered.map(([, n]) => number(n)));
      expect(numbers.size, `${minutes}`).toBeLessThanOrEqual(1);
      for (const n of numbers) {
        expect(n).toBeGreaterThan(minutes);
        expect(n).toBeLessThanOrEqual(Math.min(300, 2 * minutes));
        for (const [id] of numbered) expect(at_(n).get(id)).toBe('');
      }
    }
  });
  test('un numero realistico c’è, uno troppo grande no', () => {
    const text = (m: number) => plan({ examDate: day(15) }, { examDate: day(20) }, m).view.subjects[0]!.notices.join();
    expect(number(text(90))).toBeLessThanOrEqual(180);
    expect(text(30)).toMatch(NO_NUMBER);
    expect(text(30)).not.toMatch(/in tutto, a/);
  });
  test('la frase dice che cosa sceglie il piano: esercizi d’esame per Statistica, di calcolo per Fisica, altrimenti l’ordine', () => {
    const { subjects } = plan({ examDate: day(8) }, { examDate: day(8) }, 30).view;
    expect(subjects.map((s) => s.notices.join())).toEqual([expect.stringMatching(/difficilmente.*esercizi d’esame\.$/), expect.stringMatching(/difficilmente.*esercizi di calcolo\.$/)]);
    expect(plan({ examDate: day(8), r: [], calc: [] }, {}, 30).view.subjects[0]!.notices.join()).toMatch(/difficilmente.*in ordine\.$/);
  });
  test.each([[8, 11], [12, 16], [15, 20], [20, 27]])('esami a %i e %i: seguendo il piano, tolto il numero non torna', (s, f) => {
    for (const minutes of [30, 60, 90, 120]) {
      const log = walk([statistica({ examDate: day(s) }), fisica({ examDate: day(f) })], { minutes, days: f });
      for (const id of ['statistica', 'fisica']) {
        const said = log.map((x) => x.about[id]!);
        const without = said.findIndex((n) => NO_NUMBER.test(n));
        if (without >= 0) expect(said.slice(without).filter((n) => !Number.isNaN(number(n))), `${id} ${minutes}`).toEqual([]);
      }
    }
  });
  test('cambiati i minuti o una data, il numero può tornare', () => {
    const { save, view } = plan({ examDate: day(15) }, { examDate: day(20) }, 30);
    expect(view.subjects[0]!.notices.join()).toMatch(NO_NUMBER);
    expect(number(plan({ examDate: day(15) }, { examDate: day(20) }, 90, save).view.subjects[0]!.notices.join())).toBeGreaterThan(90);
    const marked = { ...save, minutesPerDay: 90 };
    const text = (s: number, now?: string) => plan({ examDate: day(s) }, { examDate: day(20) }, 90, marked, now).view.subjects[0]!.notices.join();
    expect(text(15, at(1))).toMatch(NO_NUMBER);
    expect(number(text(16, at(1)))).toBeGreaterThan(90);
  });
  test('le tappe di oggi le coprono tutte: nessun avviso', () => {
    const lessons = DONE5();
    lessons[1]!.steps[3] = step('2.4');
    expect(plan({ examDate: day(4), lessons }, { examDate: day(20) }).view.subjects[0]!.notices.filter((n) => /Resta/.test(n))).toEqual([]);
  });
});

describe('prestiti di minuti', () => {
  test('chi oggi ha già superato la sua quota non chiede altro', () => {
    const lessons = DONE8();
    lessons.forEach((p) => p.steps.forEach((x, i) => { if (i < 3) x.at = NOW; }));
    const { view } = plan({}, { lessons });
    expect(view.subjects[1]!.doneMinutes).toBeGreaterThan(100);
    expect(sum(itemsOf(view, 'fisica'))).toBe(0);
    expect(sum(itemsOf(view, 'statistica'))).toBe(60);
  });
  test.each([[20, 27], [null, null], [27, 20]] as const)('30 minuti, esami a %s e %s: su una settimana ognuna ha la sua parte', (s, f) => {
    const log = walk([statistica({ examDate: s === null ? null : day(s) }), fisica({ examDate: f === null ? null : day(f) })], { minutes: 30, days: 14 });
    for (let from = 0; from + 7 <= 14; from++) {
      const week = log.slice(from, from + 7);
      for (const id of ['stat', 'fis'] as const) expect(week.reduce((n, x) => n + sum(x[id]), 0), `${id} dal giorno ${from}`).toBeGreaterThanOrEqual(50);
    }
  });
});

test.each([[20, 27], [27, 20], [null, null]] as const)('restituzione dei minuti, esami a %s e %s: la regola dice chi recupera, ed è vero', (s, f) => {
  const log = walk([statistica({ examDate: s === null ? null : day(s) }), fisica({ examDate: f === null ? null : day(f) })], { minutes: 30, days: 14 });
  const usual = log[0]!.rule!;
  const back = log.filter((x) => x.rule !== usual && !/da sola/.test(x.rule ?? ''));
  expect(back.length).toBeGreaterThan(0);
  for (const x of back) {
    const [, to, from] = /^Oggi (.+) recupera i minuti che nei giorni scorsi sono andati a (.+)\.$/.exec(x.rule!)!;
    expect(new Set([to, from])).toEqual(new Set(['Statistica', 'Fisica II']));
    expect(sum(to === 'Statistica' ? x.stat : x.fis)).toBeGreaterThan(sum(to === 'Statistica' ? x.fis : x.stat));
  }
});

describe('giorno della prova intera', () => {
  test('anche con 300 minuti: da sola, al massimo con il ripasso in scadenza dell’altra, e lo dice', () => {
    const s = { lessons: DONE5(), examDate: day(7), attempts: triedR() };
    const quiet = plan(s, { examDate: day(20) }, 300).view;
    expect(quiet.subjects.map((x) => x.items.length)).toEqual([1, 0]);
    expect(quiet.rule).toContain('sta da sola');
    expect(quiet.rule).not.toContain('Fisica');
    const review = plan(s, { examDate: day(20), boxes: due(12) }, 300).view;
    expect(review.subjects[0]!.items).toHaveLength(1);
    expect(itemsOf(review, 'fisica').every((i) => i.type === 'theory' && i.review)).toBe(true);
    expect(review.rule).toContain('ripasso in scadenza di Fisica II');
  });
});

test('ultimi giorni, percorso ed esercizi finiti: si ripetono gli R superati, dal più vecchio', () => {
  const attempts = rExercises.map((e, i) => attempt({ exerciseId: e.id, at: at(-30 + i) }));
  const over = { lessons: DONE5(), attempts, calc: [], questions: [], examDate: day(5), exams: exams({ held: [], mixed: false }) };
  const { view } = plan(over, { examDate: day(-1) });
  expect(itemsOf(view, 'statistica').map((i) => i.type === 'code' && i.exerciseId)).toEqual(['2026-01-22-e1', '2026-01-22-e2', '2026-01-22-e3']);
});

test('note illeggibili: niente prove, niente esercizi di quella nota; quiz e avviso restano', () => {
  const lessons = DONE5();
  lessons[2] = { chapter: 3, title: 'C3', steps: [], problem: 'Nota 3 non leggibile.' };
  const one = plan({ lessons, lessonProblems: ['Nota 3 non leggibile.'], examDate: day(7), attempts: triedR(-3) }, {}, 480).view;
  const list = itemsOf(one, 'statistica');
  expect(list.some(isExam)).toBe(false);
  expect(list.some((i) => i.type === 'code')).toBe(true);
  // Il tipo E4 usa il capitolo 3, e così un calcolo su tre.
  expect(list.filter((i) => (i.type === 'code' && i.exerciseId.endsWith('e4')) || (i.type === 'numeric' && ['calc:k2', 'calc:k5', 'calc:k8'].includes(i.module)))).toEqual([]);
  expect(one.subjects[0]!.notices).toContain('Nota 3 non leggibile.');
  const none = plan({ lessons: [], lessonProblems: ['Note non trovate.'], attempts: allR() }, { lessons: [], lessonProblems: ['Note non trovate.'], oral: oral() }).view;
  for (const s of none.subjects) expect(s.items.every((i) => i.type === 'theory')).toBe(true);
});
