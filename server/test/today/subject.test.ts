import { describe, expect, test } from 'vitest';
import type { TodayItem } from '@so/shared';
import { composeSubject, neededMinutes, type SubjectInput, type Turns } from '../../src/today/subject.ts';
import { at, attempt, calcExercises, day, due, exams, fisica, NOW, oral, paths, rExercises, statistica, step } from './fixtures.ts';

const compose = (input: SubjectInput, minutes = 60, turns: Turns = {}) => composeSubject(input, { now: NOW, minutes, turns });
const sum = (items: TodayItem[]) => items.reduce((n, i) => n + i.minutes, 0);
const of = <T extends TodayItem['type']>(items: TodayItem[], type: T) => items.filter((i): i is Extract<TodayItem, { type: T }> => i.type === type);
const rIds = (items: TodayItem[]) => of(items, 'code').map((i) => i.exerciseId);
const allDone = paths(5, 10, true);

describe('percorso ancora da finire', () => {
  test('primo giorno: tappe nell’ordine del percorso, dentro i minuti', () => {
    const { items } = compose(statistica());
    expect(items.every((i) => i.type === 'lesson')).toBe(true);
    expect(of(items, 'lesson').slice(0, 3).map((i) => i.sezione)).toEqual(['1.1', '1.2', '1.3']);
    expect(sum(items)).toBe(60);
  });

  test('riprende da dove riprende «Continua»', () => {
    const lessons = paths(5, 10);
    lessons[2]!.steps[0] = step('3.1', { status: 'fatta', at: at(-1) });
    expect(of(compose(statistica({ lessons })).items, 'lesson')[0]!.sezione).toBe('3.2');
  });

  test('il ripasso viene prima e non supera la metà; almeno una tappa c’è sempre', () => {
    for (const minutes of [15, 30, 60, 120, 240]) {
      const { items } = compose(fisica({ boxes: due(150) }), minutes);
      expect(items[0]).toMatchObject({ type: 'theory', review: true });
      expect(sum(of(items, 'theory'))).toBeLessThanOrEqual(minutes / 2);
      expect(of(items, 'lesson').length).toBeGreaterThan(0);
      expect(sum(items)).toBeLessThanOrEqual(minutes);
    }
  });

  test('esercizi solo se le loro tappe sono fatte', () => {
    const lessons = paths(5, 10);
    lessons[1] = allDone[1]!;
    const { items } = compose(statistica({ lessons }));
    expect(rIds(items)).toEqual(['2026-01-22-e2']);
    expect(of(items, 'lesson').length).toBeGreaterThan(0);
    expect(items.at(-1)!.type).toBe('code');
  });

  test('un esercizio fallito ieri torna oggi, uno fallito oggi no', () => {
    const lessons = fisica().lessons;
    lessons[0] = paths(1, 6, true)[0]!;
    const failed = (when: number) => compose(fisica({ lessons, attempts: [attempt({ kind: 'numeric', exerciseId: 'calc:k0', chapter: 1, outcome: 'fail', at: at(when) })] })).items;
    expect(of(failed(-1), 'numeric')[0]).toMatchObject({ module: 'calc:k0', reason: expect.stringContaining('da rifare') });
    expect(of(compose(fisica({ lessons, attempts: [attempt({ kind: 'numeric', exerciseId: 'calc:k0', chapter: 1, outcome: 'fail', at: '2027-01-04T08:00:00.000Z' })] })).items, 'numeric').map((i) => i.module)).not.toContain('calc:k0');
  });
});

describe('esercizi in R', () => {
  const ready = (over: Partial<SubjectInput> = {}) => statistica({ lessons: allDone, ...over });

  test('gli ultimi due appelli restano da parte finché non si fanno come prova', () => {
    const others = rExercises.filter((e) => e.id < '2026-06');
    const tried = (n: number) => others.slice(0, n).map((e) => attempt({ exerciseId: e.id, at: at(-3) }));
    for (let n = 0; n < others.length; n++) for (const id of rIds(compose(ready({ attempts: tried(n) }), 240).items)) expect(id < '2026-06', id).toBe(true);
    const all = { attempts: tried(others.length), exams: exams({ mixed: false }) };
    expect(rIds(compose(ready(all), 60).items).filter((id) => id > '2026-06')).toEqual([]);
    expect(rIds(compose(ready({ ...all, exams: exams({ mixed: false, held: [] }) }), 60).items)[0]).toMatch(/^2026-0[67]/);
  });

  test('con una quota corta tocca comunque a R, a distanza di giorni', () => {
    expect(neededMinutes(ready(), { now: NOW, minutes: 8, turns: {} })).toMatchObject({ minutes: 40 });
    expect(rIds(compose(ready(), 40, {}).items)).toHaveLength(1);
    const turns: Turns = { r: { day: day(-1), again: false } };
    expect(neededMinutes(ready(), { now: NOW, minutes: 8, turns }).minutes).toBeLessThan(40);
    expect(neededMinutes(ready(), { now: NOW, minutes: 8, turns: { r: { day: day(-9), again: false } } }).minutes).toBe(40);
  });

  test('rifacimenti e nuovi si alternano: uno sempre fallito non blocca gli altri', () => {
    const attempts = [attempt({ outcome: 'fail', at: at(-2) })];
    expect(rIds(compose(ready({ attempts }), 60, { r: { day: day(-2), again: false } }).items)).toEqual(['2026-01-22-e2']);
    expect(rIds(compose(ready({ attempts }), 60, { r: { day: day(-2), again: true } }).items)).not.toContain('2026-01-22-e2');
  });

  test('risolto con la soluzione aperta: è da rifare', () => {
    const help = [{ kind: 'r' as const, exerciseId: '2026-01-22-e2', what: 'solution' as const, at: '2027-01-03T09:50:00.000Z' }];
    expect(of(compose(ready({ attempts: [attempt()], help })).items, 'code')[0]).toMatchObject({ exerciseId: '2026-01-22-e2', reason: expect.stringContaining('soluzione') });
  });
});

describe('vicino all’esame', () => {
  test('ultimi 5 giorni: niente tappe nuove se gli esercizi d’esame sono sbloccati', () => {
    const lessons = paths(5, 10, true);
    lessons[3] = paths(5, 10)[3]!;
    for (const left of [2, 5]) {
      const { items } = compose(statistica({ lessons, examDate: day(left), boxes: due(10) }), 90);
      expect(of(items, 'lesson')).toEqual([]);
      expect(rIds(items).length).toBeGreaterThan(0);
    }
  });

  test('ultimi 5 giorni da zero: solo le tappe che servono a un esercizio per tipo', () => {
    const { items, notices } = compose(statistica({ examDate: day(4) }), 60);
    expect(of(items, 'lesson').map((i) => i.sezione).sort()).toEqual(['1.2', '1.4', '2.2', '2.4', '3.2', '3.4', '5.2', '5.4']);
    expect(items[0]!.reason).toContain('serve per');
    expect(notices.join()).toMatch(/50 tappe.*250 minuti/);
  });

  test('ultimi giorni: prima un esercizio per ogni tipo mai provato, poi i rifacimenti', () => {
    const attempts = [attempt({ outcome: 'fail', at: at(-2) })];
    const { items } = compose(statistica({ lessons: allDone, examDate: day(3), attempts }), 80);
    expect(rIds(items).sort()).toEqual(['2026-01-22-e1', '2026-01-22-e3']);
  });

  test('ultimi giorni: il tempo che avanza sblocca altri esercizi d’esame', () => {
    const r = rExercises.map((e) => (e.id === '2026-02-05-e2' ? { ...e, study: ['2.7'] } : e));
    const lessons = (['1', '2', '5', '3'].reduce((all, c) => all.map((p) => (String(p.chapter) === c ? { ...p, steps: p.steps.map((s) => (/\.[24]$/.test(s.sezione) ? { ...s, status: 'fatta' as const, at: at(-2) } : s)) } : p)), paths(5, 10)));
    expect(of(compose(statistica({ r, lessons, examDate: day(3) }), 50).items, 'lesson').map((i) => i.sezione)).toEqual(['2.7']);
  });

  test('vigilia e giorno stesso: solo quiz di ripasso, breve, e i capitoli da rileggere', () => {
    for (const left of [0, 1]) {
      const { items, reread } = compose(statistica({ examDate: day(left), boxes: due(90) }), 120);
      expect(items.every((i) => i.type === 'theory' && i.review)).toBe(true);
      expect(sum(items)).toBeLessThanOrEqual(30);
      expect(reread).toHaveLength(5);
      expect(reread[0]!.link).toBe('/statistica/studia/1');
    }
  });

  test('il numero dell’avviso non salta da un giorno all’altro', () => {
    const numbers = [9, 8, 7, 6, 5, 4].map((d) => {
      const text = compose(statistica({ examDate: day(d) })).notices.join();
      return Number(/circa (\d+) minuti di tappe al giorno/.exec(text)?.[1]);
    });
    expect(numbers).toEqual([35, 40, 45, 50, 65, 85]);
  });

  test('avviso con i minuti che servirebbero solo se le tappe non ci stanno', () => {
    expect(compose(statistica({ examDate: day(40) })).notices).toEqual([]);
    expect(compose(statistica({ examDate: day(8) })).notices.join()).toMatch(/circa \d+ minuti di tappe al giorno/);
    expect(compose(statistica()).notices).toEqual([]);
  });
});

describe('percorso finito e casi limite', () => {
  test('tutto fatto e niente in scadenza: elenco vuoto, non un errore', () => {
    const nothing = fisica({ lessons: paths(8, 6, true), calc: [], questions: [] });
    expect(compose(nothing)).toMatchObject({ items: [], spent: 0 });
  });

  test('percorso finito: ripasso e pratica riempiono i minuti', () => {
    const { items } = compose(fisica({ lessons: paths(8, 6, true), boxes: due(20) }));
    expect(of(items, 'numeric').length).toBeGreaterThanOrEqual(2);
    expect(sum(items)).toBeGreaterThan(45);
    expect(sum(items)).toBeLessThanOrEqual(60);
  });

  test('senza note: niente tappe, gli esercizi restano', () => {
    const { items, notices } = compose(statistica({ lessons: [], lessonProblems: ['Note non trovate.'] }));
    expect(rIds(items)).toHaveLength(1);
    expect(notices).toEqual(['Note non trovate.']);
  });

  test('il lavoro già fatto oggi occupa i minuti; le domande di una tappa non contano due volte, quelle d’orale sì, una volta', () => {
    const lessons = paths(8, 6);
    lessons[0]!.steps[0] = step('1.1', { status: 'fatta', at: '2027-01-04T08:00:00.000Z' });
    const now = '2027-01-04T08:30:00.000Z';
    const attempts = [
      ...['q0', 'q8'].map((exerciseId) => attempt({ kind: 'theory', exerciseId, chapter: 1, at: now })),
      attempt({ kind: 'theory', exerciseId: 'orale:o01-x', chapter: 1, at: now, simulationId: 'giro' }),
      attempt({ kind: 'numeric', exerciseId: 'calc:k1', at: now, outcome: 'fail' }), attempt({ kind: 'numeric', exerciseId: 'calc:k1', at: now }),
    ];
    const r = compose(fisica({ lessons, attempts }));
    expect(r.spent).toBe(5 + 5 + 15);
    expect(sum(r.items)).toBeLessThanOrEqual(35);
  });
});

describe('prova intera di Statistica', () => {
  const others = rExercises.filter((e) => e.id < '2026-06').map((e) => e.id);
  const tried = (ids: string[]) => ids.map((exerciseId) => attempt({ exerciseId, at: at(-9) }));
  const calcDone = calcExercises(3).map((e) => attempt({ kind: 'numeric', exerciseId: `calc:${e.id}`, at: at(-9) }));
  const exam = (over: Partial<SubjectInput>, turns: Turns = {}) => compose(statistica({ lessons: allDone, ...over }), 180, turns).items.find((i) => i.type === 'rehearsal');

  test('con la data: una circa 7-10 giorni prima e una circa 3-4, mai alla vigilia né appena fatta', () => {
    const days = (over: Partial<SubjectInput>) => [16, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].filter((d) => exam({ ...over, examDate: day(d) }));
    const two = { attempts: tried(others.slice(0, 2)) };
    // Prima di aver provato ogni tipo, la prima aspetta fino a 7 giorni; con meno di due tipi provati, niente.
    expect(days({})).toEqual([]);
    expect(days({ attempts: tried(others.slice(0, 2)) })).toEqual([7, 6, 4, 3, 2]);
    expect(days({ attempts: tried(others.slice(0, 4)) })).toEqual([10, 9, 8, 7, 6, 4, 3, 2]);
    expect(exam({ examDate: day(9), attempts: tried(others.slice(0, 4)) })).toMatchObject({ title: 'Prova intera: Appello 2026-06-25', path: '/statistica/prove', minutes: 180 });
    expect(exam({ ...two, examDate: day(3), exams: exams({ held: [{ key: '2026-07-06', label: 'Appello 2026-07-06' }], lastDay: day(-4) }) })?.title).toContain('2026-07-06');
    expect(exam({ examDate: day(7), exams: exams({ lastDay: day(-2) }) })).toBeUndefined();
    expect(exam({ examDate: day(6) }, { rehearsal: { day: day(-1), again: false } })).toBeUndefined();
  });

  test('finite quelle da parte, una mista; se non si può comporre, niente', () => {
    const two = { attempts: tried(others.slice(0, 2)) };
    expect(exam({ ...two, examDate: day(4), exams: exams({ held: [] }) })?.title).toBe('Prova mista');
    expect(exam({ ...two, examDate: day(4), exams: exams({ held: [], mixed: false }) })).toBeUndefined();
  });

  test('senza data le due finali aspettano percorso ed esercizi finiti', () => {
    expect(exam({ attempts: [...tried(others), ...calcDone] })?.title).toContain('2026-06-25');
    expect(exam({ attempts: [...tried(others), ...calcDone], lessons: paths(5, 10) })?.title ?? '').not.toContain('2026-06-25');
    expect(exam({ attempts: tried(others.slice(0, 4)) })).toBeUndefined();
  });

  test('di un tipo si è provato quasi tutto e gli altri almeno una volta: prova mista, non di continuo', () => {
    const attempts = tried([...others.filter((id) => id.endsWith('e2')).slice(0, 2), ...others.slice(0, 4)]);
    expect(exam({ attempts })?.title).toBe('Prova mista');
    expect(exam({ attempts, examDate: day(20) })?.title).toBe('Prova mista');
    expect(exam({ attempts, exams: exams({ lastDay: day(-8) }) })).toBeUndefined();
  });

  test('prova in corso: si riprende quella, a qualunque distanza dall’esame; scaduta, si consegna in poco tempo', () => {
    const open = { id: 'p1', label: 'Prova mista', left: 90, exercises: [] };
    expect(exam({ examDate: day(12), exams: exams({ open }) })).toMatchObject({ title: 'Riprendi la prova: Prova mista', path: '/statistica/prove/p1', minutes: 90 });
    expect(exam({ exams: exams({ open: { ...open, left: 0 } }) })).toMatchObject({ minutes: 15, reason: expect.stringContaining('consegnala') });
    expect(exam({ examDate: day(1), exams: exams({ open }) })).toBeUndefined();
  });
});

test('gli esercizi della prova aperta non si propongono da soli, neanche a tempo scaduto', () => {
  const inExam = rExercises.filter((e) => e.id.startsWith('2026-06-25')).map((e) => e.id);
  const attempts = rExercises.filter((e) => e.id < '2026-06').map((e) => attempt({ exerciseId: e.id, at: at(-1) }));
  const held = [{ key: '2026-07-06', label: 'Appello 2026-07-06' }];
  const open = { id: 'p1', label: 'Appello 2026-06-25', left: 0, exercises: inExam };
  const items = (o: typeof open | null) => rIds(compose(statistica({ lessons: allDone, attempts, exams: exams({ held, mixed: false, open: o }) }), 120).items);
  expect(items(null).some((id) => inExam.includes(id))).toBe(true);
  expect(items(open).filter((id) => inExam.includes(id))).toEqual([]);
});

describe('orale di Fisica', () => {
  const boxes = (n: number): SubjectInput['boxes'] => new Map(Array.from({ length: n }, (_, i) => [`orale:o${i}`, { box: 1 as const, lastReview: at(-3) }]));
  const finished = paths(8, 6, true);

  test('le domande da ripetere sono ripasso, accanto ai quiz e dentro lo stesso limite', () => {
    const { items } = compose(fisica({ oral: oral(), boxes: new Map([...boxes(6), ...due(40)]) }));
    const review = items.filter((i) => (i.type === 'theory' || i.type === 'oral') && i.review);
    expect(new Set(review.map((i) => i.type))).toEqual(new Set(['theory', 'oral']));
    expect(sum(review)).toBeLessThanOrEqual(20);
  });

  test('una domanda nuova solo se le sue tappe sono fatte, dalla più recente', () => {
    expect(of(compose(fisica({ oral: oral() })).items, 'oral')).toEqual([]);
    const lessons = paths(8, 6);
    lessons[0]!.steps[0] = step('1.1', { status: 'fatta', at: at(-5) });
    lessons[1]!.steps[1] = step('2.2', { status: 'fatta', at: at(-1) });
    expect(of(compose(fisica({ oral: oral(), lessons })).items, 'oral')).toMatchObject([{ id: 'o3', review: false, minutes: 5 }]);
  });

  test('negli ultimi giorni e a percorso finito calcolo e orale lasciano posto al ripasso in scadenza', () => {
    for (const examDate of [day(3), null]) for (const lastDay of [null, day(-1)]) {
      const { items } = compose(fisica({ lessons: finished, oral: oral({ lastDay }), boxes: due(40), examDate }), 120);
      expect(sum(items.filter((i) => i.type === 'theory' && i.review)), `${examDate} ${lastDay}`).toBeGreaterThanOrEqual(20);
      expect(of(items, 'numeric').length).toBeGreaterThan(1);
    }
  });

  test('prova intera: ogni tanto, più spesso negli ultimi giorni, mai alla vigilia', () => {
    const has = (over: Partial<SubjectInput>) => compose(fisica({ lessons: finished, oral: oral(), ...over })).items.some((i) => i.type === 'rehearsal');
    expect([20, 14, 3, 2, 1, 0].map((d) => has({ examDate: day(d) }))).toEqual([false, true, true, true, false, false]);
    const last = (n: number) => oral({ lastDay: day(-n) });
    expect([2, 4].map((n) => has({ examDate: day(10), oral: last(n) }))).toEqual([false, true]);
    expect([1, 2].map((n) => has({ examDate: day(4), oral: last(n) }))).toEqual([false, true]);
    expect([6, 7].map((n) => has({ oral: last(n) }))).toEqual([false, true]);
    expect(has({ lessons: paths(8, 6) })).toBe(false);
    // Nell'ultima settimana anche a percorso non finito, ma con almeno un terzo delle tappe fatte.
    const part = (n: number) => [...paths(8, 6, true).slice(0, n), ...paths(8, 6).slice(n)];
    expect([2, 3].map((n) => has({ lessons: part(n), examDate: day(6) }))).toEqual([false, true]);
  });
});
