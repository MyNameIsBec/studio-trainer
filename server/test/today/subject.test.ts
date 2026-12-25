import { describe, expect, test } from 'vitest';
import type { TodayItem } from '@so/shared';
import { composeSubject, neededMinutes, type SubjectInput, type Turns } from '../../src/today/subject.ts';
import { at, attempt, day, due, fisica, NOW, paths, rExercises, statistica, step } from './fixtures.ts';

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

  test('gli ultimi due appelli restano da parte finché ci sono altri mai provati', () => {
    const others = rExercises.filter((e) => e.id < '2026-06');
    const tried = (n: number) => others.slice(0, n).map((e) => attempt({ exerciseId: e.id, at: at(-3) }));
    for (let n = 0; n < others.length; n++) for (const id of rIds(compose(ready({ attempts: tried(n) }), 240).items)) expect(id < '2026-06', id).toBe(true);
    expect(rIds(compose(ready({ attempts: tried(others.length) }), 60).items)[0]).toMatch(/^2026-0[67]/);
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

  test('il lavoro già fatto oggi occupa i minuti; le domande di una tappa e dell’orale non contano due volte', () => {
    const lessons = paths(8, 6);
    lessons[0]!.steps[0] = step('1.1', { status: 'fatta', at: '2027-01-04T08:00:00.000Z' });
    const now = '2027-01-04T08:30:00.000Z';
    const attempts = [
      ...['q0', 'q8'].map((exerciseId) => attempt({ kind: 'theory', exerciseId, chapter: 1, at: now })),
      attempt({ kind: 'theory', exerciseId: 'orale:o01-x', chapter: 1, at: now, simulationId: 'giro' }),
      attempt({ kind: 'numeric', exerciseId: 'calc:k1', at: now, outcome: 'fail' }), attempt({ kind: 'numeric', exerciseId: 'calc:k1', at: now }),
    ];
    const r = compose(fisica({ lessons, attempts }));
    expect(r.spent).toBe(5 + 15);
    expect(sum(r.items)).toBeLessThanOrEqual(40);
  });
});

describe('prova intera e orale: fornitori facoltativi', () => {
  const rehearsal = { title: 'Prova intera', path: '/statistica/prove', minutes: 180, lastDay: null };
  test('con l’esame fra 2 e 14 giorni a percorso finito: prende la giornata, con un po’ di ripasso', () => {
    const { items } = compose(statistica({ lessons: allDone, examDate: day(10), rehearsal, boxes: due(40) }), 180);
    expect(items[0]).toMatchObject({ type: 'rehearsal', path: '/statistica/prove', minutes: 180 });
    expect(items.slice(1).every((i) => i.type === 'theory')).toBe(true);
  });
  test('mai alla vigilia, né a percorso appena cominciato, né appena fatta', () => {
    const has = (over: Partial<SubjectInput>) => compose(statistica({ lessons: allDone, examDate: day(10), rehearsal, ...over }), 180).items.some((i) => i.type === 'rehearsal');
    expect(has({})).toBe(true);
    expect(has({ examDate: day(1) })).toBe(false);
    expect(has({ lessons: paths(5, 10) })).toBe(false);
    expect(has({ rehearsal: { ...rehearsal, lastDay: day(-1) } })).toBe(false);
    expect(has({ rehearsal: undefined })).toBe(false);
  });
});
