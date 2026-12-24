import { describe, expect, test } from 'vitest';
import type { Attempt, ChapterPath, ExerciseSummary, HelpEvent, PathStep, PlanItem, StudyPlan, StudySettings } from '@so/shared';
import { inOrder } from '../../src/progress/order.ts';
import { MONITOR_ORDER } from '../../src/study/monitor-order.ts';
import { buildPlan, masteryOf, romeDay, type PlanInput } from '../../src/progress/plan.ts';

const NOW = '2026-12-23T09:00:00.000Z';
const ago = (days: number, base = NOW): string => new Date(Date.parse(base) - days * 86_400_000).toISOString();
const att = (p: Partial<Attempt> = {}): Attempt => ({
  kind: 'script', exerciseId: 's1', chapter: 12, outcome: 'pass', durationMs: 0, at: ago(1), simulationId: null, ...p,
});
const help = (p: Partial<HelpEvent> = {}): HelpEvent => ({ kind: 'script', exerciseId: 's1', what: 'hint', at: ago(1), ...p });

describe('masteryOf', () => {
  test('nessun tentativo (o solo errori del computer) → nuovo', () => {
    expect(masteryOf([], [])).toBe('nuovo');
    expect(masteryOf([att({ outcome: 'error' })], [])).toBe('nuovo');
  });
  test('ultimo tentativo non superato → da-rifare', () => {
    expect(masteryOf([att({ at: ago(3) }), att({ outcome: 'fail', at: ago(1) })], [])).toBe('da-rifare');
    // un errore del computer dopo non cambia l'esito
    expect(masteryOf([att({ at: ago(3) }), att({ outcome: 'error', at: ago(1) })], [])).toBe('padroneggiato');
  });
  test('superato dopo la soluzione nelle 24 h → da-rifare', () => {
    expect(masteryOf([att({ at: NOW })], [help({ what: 'solution', at: ago(0.9) })])).toBe('da-rifare');
  });
  test('superato dopo un suggerimento nelle 24 h → con-aiuto', () => {
    expect(masteryOf([att({ at: NOW })], [help({ at: ago(0.9) })])).toBe('con-aiuto');
  });
  test('aiuto vecchio più di 24 h, o successivo al superamento → padroneggiato', () => {
    expect(masteryOf([att({ at: NOW })], [help({ what: 'solution', at: ago(1.1) })])).toBe('padroneggiato');
    expect(masteryOf([att({ at: ago(1) })], [help({ what: 'solution', at: NOW })])).toBe('padroneggiato');
  });
});

const ex = (kind: ExerciseSummary['kind'], id: string, p: Partial<ExerciseSummary> = {}): ExerciseSummary => ({
  id, kind, title: `Titolo ${id}`, chapter: kind === 'script' ? 12 : kind === 'program' ? 3 : 11,
  family: kind === 'script' ? 'bash' : kind === 'program' ? 'fork-pipe' : 'monitor', ...p,
});
const step = (sezione: string, p: Partial<PathStep> = {}): PathStep => ({
  sezione, sezioni: [sezione], title: `Tappa ${sezione}`, minutes: 3, status: 'da-fare', optional: false, questions: 0, practice: 0, ...p,
});
const path = (chapter: number, steps: PathStep[]): ChapterPath => ({ chapter, title: `C${chapter}`, steps });
const settings = (p: Partial<StudySettings> = {}): StudySettings => ({ examDate: null, mode: 'finale', minutesPerDay: 90, ...p });
const input = (p: Partial<PlanInput> = {}): PlanInput => ({
  settings: settings(), attempts: [], help: [], exercises: [], questions: [], boxes: new Map(), lessons: [], simulations: [],
  simulationAvailable: true, ...p,
});
const q = (chapter: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${chapter}-${i}`, chapter }));
const boxesDue = (ids: string[], box: 1 | 2 | 3 = 1) => new Map(ids.map((id) => [id, { box, lastReview: ago(5) }]));
const key = (i: PlanItem): string =>
  i.type === 'code' ? i.exerciseId : i.type === 'lesson' ? `L${i.sezione}` : i.type === 'theory' ? `T${i.set ?? i.chapter}` : i.type === 'numeric' ? i.module : 'SIM';
const keys = (p: StudyPlan): string[] => p.items.map(key);
const total = (p: StudyPlan): number => p.items.reduce((n, i) => n + i.minutes, 0);

describe('buildPlan: ordine e budget', () => {
  const full = () => input({
    questions: q(10, 40), boxes: boxesDue(q(10, 40).map((x) => x.id)),
    exercises: [ex('script', 'redo'), ex('script', 'old'), ex('script', 'new1'), ex('script', 'new2', { exam: 'Appello' })],
    attempts: [att({ exerciseId: 'redo', outcome: 'fail' }), att({ exerciseId: 'old', at: ago(8) })],
  });

  test('teoria dovuta (max 25%), poi da rifare, poi ripasso, poi nuovo con gli esami davanti', () => {
    const p = buildPlan(full(), NOW);
    expect(keys(p).slice(0, 2)).toEqual(['T10', 'redo']);
    const theory = p.items.filter((i) => i.type === 'theory' && i.review);
    expect(theory.reduce((n, i) => n + i.minutes, 0)).toBe(22);
    expect(theory).toMatchObject([{ chapter: 10, count: 22, review: true }]);
    expect(keys(p).indexOf('old')).toBeGreaterThan(keys(p).indexOf('redo'));
    expect(keys(p).indexOf('new2')).toBeGreaterThan(keys(p).indexOf('old'));
    expect(total(p)).toBeLessThanOrEqual(90 + 15);
    expect(p.items.every((i) => i.reason.length > 0)).toBe(true);
  });

  test('pochi minuti: almeno una voce, e il budget si sfora di una voce sola', () => {
    const p = buildPlan(input({ settings: settings({ minutesPerDay: 15 }), exercises: [ex('monitor', 'm1'), ex('monitor', 'm2')] }), NOW);
    expect(keys(p)).toEqual(['m1']);
  });

  test('il lavoro fatto oggi si toglie dal budget: finito il piano non se ne riapre un altro', () => {
    const exercises = [ex('script', 'a'), ex('script', 'b'), ex('script', 'c')];
    const s = settings({ minutesPerDay: 30 });
    const before = buildPlan(input({ settings: s, exercises }), NOW);
    expect(keys(before)).toEqual(['a', 'b']);
    const after = buildPlan(input({ settings: s, exercises, attempts: [att({ exerciseId: 'a', at: NOW }), att({ exerciseId: 'b', at: NOW })] }), NOW);
    expect(after.items).toEqual([]);
    expect(after.doneMinutes).toBe(30);
  });

  test('il ripasso non soffoca il materiale nuovo', () => {
    const old = Array.from({ length: 12 }, (_, i) => `o${i}`);
    const p = buildPlan(input({
      exercises: [...old.map((id) => ex('script', id)), ex('script', 'nuovo')],
      attempts: old.map((id) => att({ exerciseId: id, at: ago(9) })),
    }), NOW);
    expect(keys(p)).toContain('nuovo');
    expect(p.items.filter((i) => i.type === 'code' && i.exerciseId.startsWith('o')).length).toBeGreaterThan(0);
  });
});

describe('buildPlan: durante la giornata', () => {
  test('un «Correggi» fallito non consuma il budget: l’esercizio resta nel piano', () => {
    const p = buildPlan(input({
      settings: settings({ minutesPerDay: 30 }), exercises: [ex('monitor', 'm1'), ex('monitor', 'm2')],
      attempts: [att({ kind: 'monitor', exerciseId: 'm1', outcome: 'fail', at: NOW })],
    }), NOW);
    expect(p.doneMinutes).toBe(35);
    expect(keys(p)).toEqual(['m1']);
    expect(p.items[0]!.reason).toContain('riprovalo');
  });

  test('dopo un fallimento resta quell’esercizio, non se ne aggiunge un altro che sfora', () => {
    const p = buildPlan(input({
      settings: settings({ minutesPerDay: 30 }), exercises: [ex('script', 's1'), ex('monitor', 'm1')],
      attempts: [att({ outcome: 'fail', at: NOW })],
    }), NOW);
    expect(p.items.flatMap((i) => (i.type === 'code' ? [i.exerciseId] : []))).toEqual(['s1']);
  });

  test('le domande sbagliate oggi tornano da domani, non in cima al piano appena fatta la lezione', () => {
    const [today, yesterday] = q(10, 2);
    const p = buildPlan(input({
      questions: [today!, yesterday!],
      boxes: new Map([[today!.id, { box: 1, lastReview: NOW }], [yesterday!.id, { box: 1, lastReview: ago(1) }]]),
    }), NOW);
    expect(p.items.filter((i) => i.type === 'theory')).toMatchObject([{ review: true, count: 1 }]);
  });

  test('il primo nuovo può sforare una volta sola al giorno, non a ogni ricarica', () => {
    const exercises = [ex('script', 'old'), ex('monitor', 'm1'), ex('monitor', 'm2')];
    const attempts = [att({ exerciseId: 'old', at: ago(9) }), att({ exerciseId: 'old', at: NOW }), att({ kind: 'monitor', exerciseId: 'm1', at: NOW })];
    const p = buildPlan(input({ settings: settings({ minutesPerDay: 70 }), exercises, attempts }), NOW);
    expect(p.items.filter((i) => i.type === 'code')).toEqual([]);
  });

  test('quando il nuovo passa davanti, il numerico non riempie il tempo', () => {
    // ieri solo un ripasso: oggi il nuovo passa davanti
    const p = buildPlan(input({
      exercises: [ex('script', 'r'), ex('script', 'n')],
      attempts: [att({ exerciseId: 'r', outcome: 'fail', at: ago(3) }), att({ exerciseId: 'r', outcome: 'fail', at: ago(1) })],
    }), NOW);
    expect(keys(p).filter((k) => k !== 'n')).toEqual(['r']);
    expect(keys(p)[0]).toBe('n');
  });

  test('un esercizio fallito in simulazione torna con davanti le lezioni non lette', () => {
    const p = buildPlan(input({
      lessons: [path(12, [step('12.6')])], exercises: [ex('script', 's1', { study: ['12.6'] })],
      attempts: [att({ outcome: 'fail', simulationId: 'sim' })],
    }), NOW);
    expect(keys(p).slice(0, 2)).toEqual(['L12.6', 's1']);
  });
});

describe('buildPlan: lezioni, aree, contenuti', () => {
  const lessons = [path(12, [step('12.1'), step('12.5'), step('12.6')]), path(10, [step('10.1'), step('10.2')]), path(1, [step('1.1')])];

  test('le lezioni non fatte di un esercizio nuovo lo precedono, in ordine di percorso', () => {
    const p = buildPlan(input({ lessons, exercises: [ex('script', 's1', { study: ['12.6', '12.1', '99.9'] })] }), NOW);
    const k = keys(p);
    expect(k.indexOf('L12.1')).toBeGreaterThanOrEqual(0);
    expect(k.indexOf('L12.1')).toBeLessThan(k.indexOf('L12.6'));
    expect(k.indexOf('L12.6')).toBeLessThan(k.indexOf('s1'));
  });

  test('per la teoria i capitoli con argomenti d’esame vengono prima', () => {
    const p = buildPlan(input({ lessons }), NOW);
    expect(keys(p).filter((k) => k.startsWith('L'))[0]).toBe('L10.1');
    expect(keys(p).indexOf('L1.1')).toBeGreaterThan(keys(p).indexOf('L10.2'));
  });

  test('monitor nuovi nell’ordine esplicito, che siano d’esame o no; gli sconosciuti in coda', () => {
    const exercises = [ex('monitor', 'm99-ignoto'), ...MONITOR_ORDER.map((id, i) => ex('monitor', id, i < 7 ? {} : { exam: 'Appello' })).reverse()];
    const order = [...MONITOR_ORDER, 'm99-ignoto'];
    order.forEach((next, n) => {
      const attempts = order.slice(0, n).map((id) => att({ kind: 'monitor', exerciseId: id, at: ago(1) }));
      const p = buildPlan(input({ settings: settings({ minutesPerDay: 15 }), exercises, attempts }), NOW);
      expect(p.items.flatMap((i) => (i.type === 'code' && i.reason.startsWith('nuovo') ? [i.exerciseId] : []))[0]).toBe(next);
    });
  });

  const all = [ex('script', 's'), ex('program', 'fp'), ex('program', 'pt', { family: 'pthread', chapter: 4 }), ex('program', 'jv', { family: 'java-thread', chapter: 4 }), ex('monitor', 'm')];
  const codes = (mode: StudySettings['mode']) => buildPlan(input({ settings: settings({ mode, minutesPerDay: 480 }), exercises: all }), NOW)
    .items.flatMap((i) => (i.type === 'code' ? [i.exerciseId] : [])).sort();

  test('solo le aree della modalità', () => {
    expect(codes('itinere')).toEqual(['fp', 'pt']);
    expect(codes('finale')).toEqual(['fp', 'm', 'pt', 's']);
    expect(codes('completo')).toEqual(['fp', 'jv', 'm', 'pt', 's']);
    const areas = buildPlan(input({ settings: settings({ mode: 'itinere' }) }), NOW).readiness.map((r) => r.area);
    expect(areas).toEqual(['c', 'theory']);
  });

  test('nessun esercizio di un tipo senza contenuti, e nessuna simulazione non componibile', () => {
    const p = buildPlan(input({
      settings: settings({ examDate: '2027-01-02' }), exercises: [ex('script', 's')], simulationAvailable: false,
    }), NOW);
    expect(p.items.filter((i) => i.type === 'code' || i.type === 'simulation').map(key)).toEqual(['s']);
    expect(p.readiness.find((r) => r.area === 'monitor')).toEqual({ area: 'monitor', done: 0, total: 0 });
  });

  test('preparazione: esercizi padroneggiati e domande dalla scatola 3', () => {
    const questions = q(10, 3);
    const p = buildPlan(input({
      exercises: [ex('script', 's1'), ex('script', 's2')], attempts: [att({ at: ago(2) })], questions,
      boxes: new Map([[questions[0]!.id, { box: 3, lastReview: NOW }], [questions[1]!.id, { box: 2, lastReview: NOW }]]),
    }), NOW);
    expect(p.readiness.find((r) => r.area === 'script')).toEqual({ area: 'script', done: 1, total: 2 });
    expect(p.readiness.find((r) => r.area === 'theory')).toEqual({ area: 'theory', done: 1, total: 3 });
  });

  test('gli insiemi extra, senza lezioni, si presentano come domande nuove', () => {
    const questions = [{ id: 'x08-q001', chapter: 8, set: 'extra', sezione: 'extra', topic: 'inode' as const }];
    const p = buildPlan(input({ questions }), NOW);
    expect(p.items.filter((i) => i.type === 'theory')).toMatchObject([{ type: 'theory', set: 'extra', chapter: 8, review: false, count: 1 }]);
    expect(buildPlan(input({ questions, settings: settings({ mode: 'itinere' }) }), NOW).items.filter((i) => i.type === 'theory')).toEqual([]);
  });

  test('il numerico: al massimo uno, solo capitoli della modalità, dopo teoria dovuta e codice da rifare', () => {
    const base = { exercises: [ex('script', 'r')], attempts: [att({ exerciseId: 'r', outcome: 'fail' })], questions: q(10, 4), boxes: boxesDue(q(10, 4).map((x) => x.id)) };
    const p = buildPlan(input(base), NOW);
    const numeric = p.items.filter((i) => i.type === 'numeric');
    expect(numeric).toHaveLength(1);
    expect(numeric[0]!.minutes).toBe(15);
    expect(keys(p).slice(0, 2)).toEqual(['T10', 'r']);
    const it = buildPlan(input({ settings: settings({ mode: 'itinere' }) }), NOW);
    expect(it.items.filter((i) => i.type === 'numeric').map(key)).toEqual(['placement']);
  });
});

test('la teoria gira fra gli argomenti d’esame, partendo dalle tappe che li trattano', () => {
  const topic = (chapter: number, sezione: string, t: 'deadlock' | 'posix' | 'linking') => ({ id: `q${sezione}`, chapter, sezione, topic: t });
  const data = input({
    lessons: [path(2, [step('2.1'), step('2.12')]), path(4, [step('4.5')]), path(10, [step('10.1', { minutes: 4 }), step('10.3', { minutes: 4 })])],
    questions: [topic(2, '2.12', 'linking'), topic(4, '4.5', 'posix'), topic(10, '10.1', 'deadlock'), topic(10, '10.3', 'deadlock'),
      { id: 'x08-q001', chapter: 8, set: 'extra', sezione: 'extra', topic: 'inode' }],
  });
  const p = buildPlan(data, NOW);
  // un passo per argomento prima del secondo sullo stesso; il 2.1, senza argomenti, per ultimo
  expect(keys(p).filter((k) => k !== 'scheduling').slice(0, 4)).toEqual(['L10.1', 'L4.5', 'L2.12', 'Textra']);
  expect(keys(p).indexOf('L2.1')).toBeGreaterThan(keys(p).indexOf('L10.3'));
});

describe('buildPlan: ripasso distanziato', () => {
  const one = (attempts: Attempt[], h: HelpEvent[] = [], now = NOW) =>
    buildPlan(input({ exercises: [ex('script', 's1')], attempts, help: h }), now).items.flatMap((i) => (i.type === 'code' ? [i.exerciseId] : []));

  test('padroneggiato torna dopo 7 giorni, con-aiuto dopo 2', () => {
    expect(one([att({ at: ago(6) })])).toEqual([]);
    expect(one([att({ at: ago(7) })])).toEqual(['s1']);
    expect(one([att({ at: ago(1) })], [help({ at: ago(1.1) })])).toEqual([]);
    expect(one([att({ at: ago(2) })], [help({ at: ago(2.1) })])).toEqual(['s1']);
  });
  test('da rifare subito; dal giorno dopo se si è vista la soluzione', () => {
    expect(one([att({ outcome: 'fail', at: ago(0.01) })])).toEqual(['s1']);
    expect(one([att({ outcome: 'fail', at: ago(0.02) })], [help({ what: 'solution', at: ago(0.01) })])).toEqual([]);
    expect(one([att({ outcome: 'fail' })], [help({ what: 'solution', at: ago(1) })])).toEqual(['s1']);
  });
});

describe('buildPlan: avvicinandosi all’esame', () => {
  const material = (examDate: string, p: Partial<PlanInput> = {}) => input({
    settings: settings({ examDate }), questions: q(10, 8), boxes: boxesDue(q(10, 8).map((x) => x.id)),
    exercises: [ex('script', 'redo'), ex('script', 'done'), ex('script', 'fresh')],
    attempts: [att({ exerciseId: 'redo', outcome: 'fail' }), att({ exerciseId: 'done', at: ago(3) })],
    lessons: [path(10, [step('10.1')])], ...p,
  });
  const sim = (daysAgo: number) => [{ mode: 'finale' as const, durationMin: 120, submittedAt: ago(daysAgo) }];

  test('≤ 14 giorni: la simulazione è la prima voce, oltre alla teoria l’unica', () => {
    const p = buildPlan(material('2027-01-06'), NOW);
    expect(p.daysLeft).toBe(14);
    expect(keys(p)).toEqual(['SIM', 'T10']);
    expect(p.items[0]).toMatchObject({ type: 'simulation', mode: 'finale', minutes: 120 });
  });
  test('a 15 giorni, o con una consegnata da meno di 3 giorni, niente simulazione', () => {
    expect(keys(buildPlan(material('2027-01-07'), NOW))).not.toContain('SIM');
    expect(keys(buildPlan(material('2027-01-06', { simulations: sim(2) }), NOW))).not.toContain('SIM');
    expect(keys(buildPlan(material('2027-01-06', { simulations: sim(3) }), NOW))).toContain('SIM');
  });
  test('consegnata oggi: resta solo il ripasso di teoria, se è tutto il tempo che c’era', () => {
    const p = buildPlan(material('2027-01-06', { simulations: sim(0) }), NOW);
    expect(keys(p)).toEqual(['T10']);
    expect(p.doneMinutes).toBe(120);
  });
  test.each(['2026-12-24', '2026-12-23'])('vigilia e giorno dell’esame (%s): solo ripasso', (date) => {
    const p = buildPlan(material(date), NOW);
    expect(keys(p)).toEqual(['T10', 'redo', 'done']);
  });
  test('data passata: giorni negativi, nessuna simulazione', () => {
    const p = buildPlan(material('2026-12-20'), NOW);
    expect(p.daysLeft).toBe(-3);
    expect(keys(p)).not.toContain('SIM');
    expect(keys(p)).toContain('fresh');
  });
});

describe('giorni di calendario a Roma', () => {
  test('alle 23:30Z a Roma è già domani', () => {
    expect(romeDay('2026-12-23T23:30:00Z')).toBe('2026-12-24');
    expect(buildPlan(input({ settings: settings({ examDate: '2026-12-25' }) }), '2026-12-23T23:30:00Z').daysLeft).toBe(1);
  });
  test('cambio dell’ora legale: i giorni restano interi', () => {
    // la notte del 29 marzo 2026 dura 23 ore, quella del 25 ottobre 25
    expect(buildPlan(input({ settings: settings({ examDate: '2026-03-30' }) }), '2026-03-28T22:30:00Z').daysLeft).toBe(2);
    expect(buildPlan(input({ settings: settings({ examDate: '2026-10-26' }) }), '2026-10-24T22:30:00Z').daysLeft).toBe(1);
    expect(romeDay('2026-03-28T23:00:00Z')).toBe('2026-03-29');
    expect(romeDay('2026-10-24T22:00:00Z')).toBe('2026-10-25');
  });
});

test('deterministico, senza toccare l’input', () => {
  const make = () => input({
    exercises: [ex('script', 'a'), ex('monitor', 'm'), ex('program', 'p')], questions: q(9, 5),
    lessons: [path(9, [step('9.1')])],
  });
  const data = make();
  expect(buildPlan(data, NOW)).toEqual(buildPlan(data, NOW));
  expect(buildPlan(data, NOW)).toEqual(buildPlan(make(), NOW));
});

describe('giro 1 della revisione', () => {
  const sub = (days: number, mode: StudySettings['mode'] = 'finale', durationMin = 120) => ({ mode, durationMin, submittedAt: ago(days) });
  const material = (p: Partial<PlanInput> = {}, s: Partial<StudySettings> = {}) => input({
    settings: settings({ examDate: '2027-01-06', ...s }), questions: q(10, 40), boxes: boxesDue(q(10, 40).map((x) => x.id)),
    exercises: [ex('script', 's1'), ex('script', 's2'), ex('script', 's3'), ex('program', 'fp1')], ...p,
  });

  test('una simulazione consuma solo i suoi minuti, anche se corta o di un’altra modalità', () => {
    const p = buildPlan(material({ simulations: [sub(0, 'itinere', 45)] }), NOW);
    expect(p.doneMinutes).toBe(45);
    expect(keys(p)).toContain('T10');
    expect(p.items.some((i) => i.type === 'code')).toBe(true);
    expect(p.items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(45 + 15);
  });

  test('il giorno dopo la simulazione i suoi errori vengono prima del nuovo, anche oltre la quota dei ripassi', () => {
    const failed = ['s1', 's2', 's3'].map((id) => att({ exerciseId: id, outcome: 'fail', simulationId: 'prova-7' }));
    const p = buildPlan(material({ attempts: failed, simulations: [sub(1)], boxes: new Map(), exercises: [ex('script', 's1'), ex('script', 's2'), ex('script', 's3'), ex('script', 's9')] }, { minutesPerDay: 90 }), NOW);
    expect(keys(p).filter((k) => /^s\d/.test(k))).toEqual(['s1', 's2', 's3', 's9']);
    expect(p.items.find((i) => i.type === 'code')!.reason).toBe('da rifare: sbagliato in simulazione');
  });

  test('distanza fra le simulazioni: almeno 3 giorni, e tanti da non prendere più di metà del tempo', () => {
    const has = (minutesPerDay: number, daysAgo: number) => keys(buildPlan(material({ simulations: [sub(daysAgo)] }, { minutesPerDay }), NOW)).includes('SIM');
    expect([has(90, 2), has(90, 3)]).toEqual([false, true]);
    expect([has(60, 3), has(60, 4)]).toEqual([false, true]);
    expect([has(30, 7), has(30, 8)]).toEqual([false, true]);
  });

  test('solo un tentativo non passato resta in elenco da riprovare: non un superamento con la soluzione', () => {
    const p = buildPlan(input({ exercises: [ex('script', 's1')], attempts: [att({ at: ago(0.001) })], help: [help({ what: 'solution', at: ago(1.0001) })] }), NOW);
    expect(p.items.filter((i) => i.type === 'code')).toEqual([]);
  });

  test('finale: il C pesa 2 e i pthread vengono dopo fork e pipe', () => {
    const exercises = [ex('program', 'a-pt', { family: 'pthread', chapter: 4, exam: 'Appello' }), ex('program', 'z-fp')];
    const p = buildPlan(input({ exercises, settings: settings({ minutesPerDay: 480 }) }), NOW);
    expect(p.items.flatMap((i) => (i.type === 'code' ? [i.exerciseId] : []))).toEqual(['z-fp', 'a-pt']);
  });

  test('con meno di 60 minuti al giorno la teoria pesa 4, e passa davanti prima', () => {
    // teoria coperta per 7/10, script per 4/5: con peso 3 tocca agli script, con peso 4 alla teoria
    const lessons = [path(1, Array.from({ length: 10 }, (_, i) => step(`1.${i + 1}`, i < 7 ? { status: 'fatta', at: ago(2) } : {})))];
    const exercises = ['s1', 's2', 's3', 's4', 's5'].map((id) => ex('script', id));
    const attempts = ['s1', 's2', 's3', 's4'].map((id) => att({ exerciseId: id, at: ago(2) }));
    const first = (minutesPerDay: number) => keys(buildPlan(input({ lessons, exercises, attempts, settings: settings({ minutesPerDay }) }), NOW))
      .find((k) => k === 's5' || k.startsWith('L'));
    expect([first(59), first(60)]).toEqual(['L1.8', 's5']);
  });

  test('in itinere la giornata corta non toglie il passo al C', () => {
    const lessons = [path(1, Array.from({ length: 10 }, (_, i) => step(`1.${i + 1}`, i < 7 ? { status: 'fatta', at: ago(2) } : {})))];
    const exercises = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => ex('program', id));
    const attempts = ['p1', 'p2', 'p3', 'p4'].map((id) => att({ kind: 'program', exerciseId: id, at: ago(2) }));
    const order = (minutesPerDay: number) => keys(buildPlan(input({ lessons, exercises, attempts, settings: settings({ minutesPerDay, mode: 'itinere' }) }), NOW))
      .find((k) => k === 'p5' || k.startsWith('L'));
    expect(order(59)).toBe(order(60));
  });

  test('ripasso: prima i gruppi con domande d’argomento d’esame', () => {
    const questions = [...q(1, 10), ...q(10, 3).map((x) => ({ ...x, topic: 'deadlock' as const }))];
    const p = buildPlan(input({ questions, boxes: boxesDue(questions.map((x) => x.id)), settings: settings({ minutesPerDay: 30 }) }), NOW);
    expect(keys(p)[0]).toBe('T10');
  });

  test('finite le lezioni sugli argomenti, le loro domande mai viste vengono prima delle altre lezioni', () => {
    const questions = q(10, 20).map((x) => ({ ...x, sezione: '10.1', topic: 'deadlock' as const }));
    const p = buildPlan(input({ questions, lessons: [path(10, [step('10.1', { status: 'fatta', at: ago(2) })]), path(1, [step('1.1')])] }), NOW);
    expect(keys(p).indexOf('T10')).toBeGreaterThanOrEqual(0);
    expect(keys(p).indexOf('T10')).toBeLessThan(keys(p).indexOf('L1.1'));
  });

  test('si gira fra gli argomenti per numero di lezioni fatte, non per percentuale', () => {
    // deadlock: 2 lezioni fatte su 10; monitor... chi ne ha una sola su due passa davanti
    const topic = (chapter: number, sezione: string, t: string) => ({ id: `${sezione}-q`, chapter, sezione, topic: t as never });
    const many = Array.from({ length: 10 }, (_, i) => `10.${i + 1}`);
    const questions = [...many.map((s) => topic(10, s, 'deadlock')), topic(9, '9.1', 'primitive-me'), topic(9, '9.2', 'primitive-me')];
    const lessons = [path(10, many.map((s, i) => step(s, i < 2 ? { status: 'fatta', at: ago(2) } : {}))), path(9, [step('9.1', { status: 'fatta', at: ago(2) }), step('9.2')])];
    const p = buildPlan(input({ questions, lessons }), NOW);
    expect(keys(p).filter((k) => k.startsWith('L'))[0]).toBe('L9.2');
  });

  test('ultimi 5 giorni: nessuna lezione né esercizio nuovo che non sia materiale d’esame', () => {
    const questions = [{ id: 'd', chapter: 10, sezione: '10.1', topic: 'deadlock' as const }];
    const lessons = [path(10, [step('10.1')]), path(1, [step('1.1')])];
    const exercises = [ex('script', 'mai-uscito'), ex('script', 'uscito', { exam: 'Appello' })];
    const at = (examDate: string) => keys(buildPlan(input({ questions, lessons, exercises, settings: settings({ examDate }), simulationAvailable: false }), NOW));
    expect(at('2026-12-28')).toContain('uscito');
    expect(at('2026-12-28')).not.toContain('mai-uscito');
    expect(at('2026-12-28')).not.toContain('L1.1');
    expect(at('2026-12-29')).toEqual(expect.arrayContaining(['mai-uscito', 'L1.1']));
  });

  test('avvisi: perché non c’è la simulazione, e le note che non si leggono', () => {
    const p = buildPlan(material({ simulationAvailable: false, simulationMissing: ['8 monitor'], lessonProblems: ['La cartella delle note non si legge.'] }), NOW);
    expect(p.notices).toHaveLength(2);
    expect(p.notices[0]).toBe('La simulazione «Prova finale» non viene proposta: 8 monitor.');
    expect(p.day).toBe('2026-12-23');
    expect(buildPlan(material(), NOW).notices).toEqual([]);
  });

  test('vigilia senza niente in scadenza: gli argomenti d’esame da rileggere, con il link', () => {
    const questions = [{ id: 'd', chapter: 10, sezione: '10.1', topic: 'deadlock' as const }, { id: 'x', chapter: 4, topic: 'inode' as const, set: 'extra' }];
    const p = buildPlan(input({ questions, lessons: [path(10, [step('10.1', { status: 'fatta', at: ago(2) })])], settings: settings({ examDate: '2026-12-24' }) }), NOW);
    expect(p.items).toEqual([]);
    expect(p.reread.map((r) => r.link)).toEqual(expect.arrayContaining(['/studia/10/10.1?passo=leggi', '/teoria/extra/extra']));
    expect(buildPlan(input({ questions, settings: settings() }), NOW).reread).toEqual([]);
  });

  test('le lezioni che preparano un esercizio dicono quale', () => {
    const p = buildPlan(input({ lessons: [path(12, [step('12.1')])], exercises: [ex('script', 's1', { study: ['12.1'] })] }), NOW);
    expect(p.items.find((i) => i.type === 'lesson')).toMatchObject({ prepares: { kind: 'script', exerciseId: 's1' } });
  });

  test('una tappa entrata come teoria generale viene comunque prima dell’esercizio che la chiede', () => {
    // Uno script nuovo ieri: oggi comincia la teoria, e la tappa entra prima che tocchi allo script.
    const data = input({
      settings: settings({ minutesPerDay: 90 }), lessons: [path(1, [step('1.1')])], attempts: [att({ exerciseId: 'ieri' })],
      exercises: [ex('script', 'ieri'), ex('script', 's1', { study: ['1.1'] })],
    });
    const items = inOrder(buildPlan(data, NOW).items, data);
    expect(items.map(key).filter((k) => k !== 'scheduling')).toEqual(['L1.1', 's1']);
  });
});

describe('giro 2: pesi', () => {
  test('gli script pesano più dei monitor: passano davanti anche se un po’ più coperti', () => {
    const exercises = [ex('monitor', 'm0'), ex('monitor', 'm1'), ex('monitor', 'm2'), ex('script', 's0'), ex('script', 's1'), ex('script', 's2'), ex('script', 's3'), ex('script', 's4')];
    const attempts = [att({ exerciseId: 's0' }), att({ exerciseId: 's2' }), att({ kind: 'monitor', exerciseId: 'm0' })];
    for (const mode of ['finale', 'completo'] as const) {
      const p = buildPlan(input({ exercises, attempts, settings: settings({ mode, minutesPerDay: 480 }) }), NOW);
      expect(keys(p).filter((k) => /^[ms]\d/.test(k))[0], mode).toBe('s1');
    }
  });

  test('un numerico ogni dieci giorni, e non per riempire il tempo avanzato', () => {
    // ieri anche un esercizio nuovo: non è il giorno in cui il nuovo passa davanti a tutto
    const tried = (days: number) => [att({ exerciseId: 'ieri' }), att({ kind: 'numeric', exerciseId: 'paging:1', chapter: 7, at: ago(days) })];
    const has = (days: number) => buildPlan(input({ attempts: tried(days), exercises: [ex('script', 's1'), ex('script', 'ieri')] }), NOW).items.some((i) => i.type === 'numeric');
    expect([has(9), has(10)]).toEqual([false, true]);
  });
});
