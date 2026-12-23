import { describe, expect, test } from 'vitest';
import { examScheduling, mulberry32, randInt, scheduling, solveScheduling } from '../src/index.ts';
import type { Proc, ProcStats, SchedAlgo, SchedInstance } from '../src/index.ts';

const ALGOS: SchedAlgo[] = ['FIFO', 'RR', 'SPF', 'HRRN', 'SRT', 'MLFQ'];
const tl = (s: string) => s.split('').map(c => c === '-' ? null : 'P' + c);
/** procs([0, 5], [1, 3]) → P1(0,5), P2(1,3). */
const procs = (...xs: [number, number][]): Proc[] =>
  xs.map(([arrival, burst], k) => ({ id: `P${k + 1}`, arrival, burst }));
const E1 = procs([0, 5], [1, 3], [2, 1]);
const stats = (completion: number, turnaround: number, waiting: number, response: number): ProcStats =>
  ({ completion, turnaround, waiting, response });
const isContiguous = (timeline: (string | null)[], id: string) => {
  const first = timeline.indexOf(id), last = timeline.lastIndexOf(id);
  return timeline.slice(first, last + 1).every(x => x === id);
};

// ---- esempi risolti a mano (brief) ----

test('FIFO E1', () => {
  const s = solveScheduling({ algo: 'FIFO', procs: E1 });
  expect(s.timeline).toEqual(tl('111112223'));
  expect(s.perProc.P3).toEqual(stats(9, 7, 6, 6));
  expect(s.avg).toEqual({ turnaround: 6.33, waiting: 3.33, response: 3.33 });
});
test('RR q=2 E1: arrivo in t=2 entra prima del preempted', () => {
  const s = solveScheduling({ algo: 'RR', procs: E1, quantum: 2 });
  expect(s.timeline).toEqual(tl('112231121'));
  expect(s.perProc.P1).toEqual(stats(9, 9, 4, 0));
  expect(s.perProc.P2).toEqual(stats(8, 7, 4, 1));
  expect(s.perProc.P3).toEqual(stats(5, 3, 2, 2));
});
test('SPF E1', () => {
  expect(solveScheduling({ algo: 'SPF', procs: E1 }).timeline).toEqual(tl('111113222'));
});
test('SRT E1', () => {
  const s = solveScheduling({ algo: 'SRT', procs: E1 });
  expect(s.timeline).toEqual(tl('123221111'));
  expect(s.perProc.P1).toEqual(stats(9, 9, 4, 0));
});
test('HRRN diverso da SPF: P1(0,8) P2(1,4) P3(7,2)', () => {
  const ps = procs([0, 8], [1, 4], [7, 2]);
  expect(solveScheduling({ algo: 'HRRN', procs: ps }).timeline).toEqual(tl('11111111222233'));
  expect(solveScheduling({ algo: 'SPF', procs: ps }).timeline).toEqual(tl('11111111332222'));
});
test('MLFQ [1,2,4] E1', () => {
  const s = solveScheduling({ algo: 'MLFQ', procs: E1, mlfqQuanta: [1, 2, 4] });
  expect(s.timeline).toEqual(tl('123112211'));
  expect(s.perProc.P2).toEqual(stats(7, 6, 3, 0));
});
test('MLFQ: arrivo in livello alto interrompe senza declassare', () => {
  const s = solveScheduling({ algo: 'MLFQ', procs: procs([0, 6], [3, 1]), mlfqQuanta: [2, 4] });
  expect(s.timeline).toEqual(tl('1112111'));
  expect(s.perProc.P1!.completion).toBe(7);
});
test('CPU inattiva', () => {
  expect(solveScheduling({ algo: 'FIFO', procs: [{ id: 'P1', arrival: 2, burst: 1 }] }).timeline).toEqual([null, null, 'P1']);
});

// ---- altri esempi risolti a mano ----

// Insieme classico P1(0,3) P2(2,6) P3(4,4) P4(6,5) P5(8,2).
const S = procs([0, 3], [2, 6], [4, 4], [6, 5], [8, 2]);
test.each([
  ['FIFO', '11122222233334444455'],
  ['SPF', '11122222255333344444'],
  // t=9: P3 (5+4)/4=2,25 batte P4 1,6 e P5 1,5; t=13: P5 (5+2)/2=3,5 batte P4 2,4
  ['HRRN', '11122222233335544444'],
  ['SRT', '11123333552222244444'],
] as const)('insieme classico: %s', (algo, expected) => {
  expect(solveScheduling({ algo, procs: S }).timeline).toEqual(tl(expected));
});
test('insieme classico: RR q=4 (in t=11 tocca a P4, poi P2)', () => {
  expect(solveScheduling({ algo: 'RR', procs: S, quantum: 4 }).timeline).toEqual(tl('11122223333444422554'));
});
test('RR q=1 E1', () => {
  const s = solveScheduling({ algo: 'RR', procs: E1, quantum: 1 });
  expect(s.timeline).toEqual(tl('121321211'));
  expect(s.perProc.P2).toEqual(stats(7, 6, 3, 0));
  expect(s.perProc.P3).toEqual(stats(4, 2, 1, 1));
});
test('SRT: a parità di residuo il processo in esecuzione non viene interrotto', () => {
  expect(solveScheduling({ algo: 'SRT', procs: procs([0, 4], [2, 2]) }).timeline).toEqual(tl('111122'));
});
test('SPF e HRRN: pareggi per arrivo, poi per id', () => {
  // t=5: P2 e P3 con burst 2; P3 è arrivato prima
  const ps = procs([0, 5], [2, 2], [1, 2]);
  expect(solveScheduling({ algo: 'SPF', procs: ps }).timeline).toEqual(tl('111113322'));
  const same = procs([0, 2], [1, 2], [1, 2]);
  expect(solveScheduling({ algo: 'HRRN', procs: same }).timeline).toEqual(tl('112233'));
  expect(solveScheduling({ algo: 'FIFO', procs: [same[0]!, same[2]!, same[1]!] }).timeline).toEqual(tl('112233'));
});
test('CPU inattiva a metà della timeline', () => {
  const ps = procs([0, 2], [4, 1]);
  for (const algo of ALGOS)
    expect(solveScheduling({ algo, procs: ps, quantum: 1, mlfqQuanta: [1, 2, 4] }).timeline).toEqual(tl('11--2'));
});
test('MLFQ: quanto esaurito insieme a un arrivo → si declassa comunque', () => {
  const s = solveScheduling({ algo: 'MLFQ', procs: procs([0, 6], [3, 2]), mlfqQuanta: [1, 2, 4] });
  expect(s.timeline).toEqual(tl('11122111'));
});
test('MLFQ: chi è interrotto va in fondo al proprio livello e riceve un quanto intero', () => {
  // t=3: arriva P3, P1 (a metà quanto in L2) si accoda dietro P2
  expect(solveScheduling({ algo: 'MLFQ', procs: procs([0, 5], [0, 4], [3, 1]), mlfqQuanta: [1, 3, 4] }).timeline)
    .toEqual(tl('1213222111'));
  // e al turno successivo ha un quanto intero (2), non il solo avanzo (1)
  expect(solveScheduling({ algo: 'MLFQ', procs: procs([0, 4], [0, 4], [3, 1]), mlfqQuanta: [1, 2, 4] }).timeline)
    .toEqual(tl('121322112'));
});
test('MLFQ: ultimo livello in Round Robin', () => {
  // L1 q=1, L2 (ultimo) q=2: dopo il primo giro P1 e P2 si alternano a blocchi di 2
  expect(solveScheduling({ algo: 'MLFQ', procs: procs([0, 6], [0, 6]), mlfqQuanta: [1, 2] }).timeline)
    .toEqual(tl('121122112212'));
});
test('MLFQ a tre livelli [2,4,8]', () => {
  const s = solveScheduling({ algo: 'MLFQ', procs: procs([0, 10], [2, 5]), mlfqQuanta: [2, 4, 8] });
  expect(s.timeline).toEqual(tl('112211112221111'));
  expect(s.perProc.P1).toEqual(stats(15, 15, 5, 0));
  expect(s.perProc.P2).toEqual(stats(11, 9, 4, 0));
});

// ---- input non validi ----

test('quanto mancante o non valido: errore, mai una soluzione sbagliata', () => {
  expect(() => solveScheduling({ algo: 'RR', procs: E1 })).toThrow(RangeError);
  expect(() => solveScheduling({ algo: 'RR', procs: E1, quantum: 0 })).toThrow(RangeError);
  expect(() => solveScheduling({ algo: 'MLFQ', procs: E1 })).toThrow(RangeError);
  expect(() => solveScheduling({ algo: 'MLFQ', procs: E1, mlfqQuanta: [] })).toThrow(RangeError);
  expect(() => solveScheduling({ algo: 'FIFO', procs: procs([0, 0]) })).toThrow(RangeError);
  expect(() => solveScheduling({ algo: 'FIFO', procs: procs([0, 1.5]) })).toThrow(RangeError);
  expect(() => solveScheduling({ algo: 'FIFO', procs: procs([-1, 1]) })).toThrow(RangeError);
});
test('l\'istanza non viene modificata', () => {
  const ps = procs([3, 2], [0, 2]);
  const copy = structuredClone(ps);
  solveScheduling({ algo: 'SRT', procs: ps });
  expect(ps).toEqual(copy);
});

// ---- grade ----

describe('grade', () => {
  const i: SchedInstance = { algo: 'FIFO', procs: E1 };
  const s = solveScheduling(i);
  const bad = (a: Parameters<typeof scheduling.grade>[1]) => scheduling.grade(i, a).filter(f => !f.ok).map(f => f.field);

  test('campo per campo', () => {
    expect(bad({ ...s, timeline: tl('111112233') })).toEqual(['timeline[7]']);
  });
  test('risposta esatta: tutte le celle, i campi e le medie', () => {
    const r = scheduling.grade(i, s);
    expect(r.every(f => f.ok)).toBe(true);
    expect(r).toHaveLength(9 + 3 * 4 + 3);
    expect(r.find(f => f.field === 'P2.waiting')).toEqual({ field: 'P2.waiting', expected: '4', actual: '4', ok: true });
    expect(r.find(f => f.field === 'avg.turnaround')!.expected).toBe('6.33');
  });
  test('tolleranza 0,01 sulle medie', () => {
    const avg = (w: number) => bad({ ...s, avg: { ...s.avg, waiting: w } });
    expect(avg(3.34)).toEqual([]);
    expect(avg(3.32)).toEqual([]);
    expect(avg(10 / 3)).toEqual([]);
    expect(avg(3.35)).toEqual(['avg.waiting']);
  });
  test('timeline corta, vuota o più lunga non passa', () => {
    expect(bad({ timeline: [], perProc: {}, avg: {} })).toHaveLength(9 + 3 * 4 + 3);
    expect(bad({ ...s, timeline: s.timeline.slice(0, 8) })).toEqual(['timeline[8]']);
    expect(bad({ ...s, timeline: [...s.timeline, 'P1'] })).toEqual(['timeline[9]']);
    expect(bad({ ...s, timeline: [...s.timeline, null] })).toEqual([]);
  });
  test('campo vuoto, NaN, null o assente: sbagliato', () => {
    const blank = { completion: NaN, turnaround: '' as unknown as number, waiting: null as unknown as number };
    expect(bad({ ...s, perProc: { ...s.perProc, P1: blank } }))
      .toEqual(['P1.completion', 'P1.turnaround', 'P1.waiting', 'P1.response']);
    // il valore atteso è 0: un campo vuoto non deve valere 0
    const P1 = { ...s.perProc.P1!, response: null as unknown as number };
    expect(bad({ ...s, perProc: { ...s.perProc, P1 } })).toEqual(['P1.response']);
  });

  const all = scheduling.grade(i, s).map(f => f.field);
  const check = (answer: unknown, wrong: string[]) => {
    const r = scheduling.grade(i, answer as typeof s);
    expect(r.map(f => f.field)).toEqual(all);
    expect(r.filter(f => !f.ok).map(f => f.field)).toEqual(wrong);
  };
  test.each([
    ['null', null], ['undefined', undefined], ['un numero', 7], ['una stringa', 'x'], ['vuota', {}],
  ])('risposta malformata (%s): tutti i campi, tutti errati', (_, answer) => {
    check(answer, all);
  });
  test('parti malformate: errate, con lo stesso numero di campi', () => {
    const timeline = all.filter(f => f.startsWith('timeline'));
    for (const t of [undefined, null, '111112223', 9, { length: 9 }]) check({ ...s, timeline: t }, timeline);
    for (const perProc of [undefined, null, 'x']) check({ ...s, perProc }, all.filter(f => /^P\d\./.test(f)));
    for (const P2 of [null, 3, 'x']) check({ ...s, perProc: { ...s.perProc, P2 } }, all.filter(f => f.startsWith('P2.')));
    for (const avg of [undefined, null, 2]) check({ ...s, avg }, all.filter(f => f.startsWith('avg.')));
  });
  test('cella della timeline che non è testo né null: errata, anche dove la CPU è inattiva', () => {
    const idle: SchedInstance = { algo: 'FIFO', procs: procs([2, 1]) };
    const exact = solveScheduling(idle);
    const hostile = Object.create(null) as string;
    for (const cell of [hostile, {} as string, 3 as unknown as string, undefined as unknown as string]) {
      const r = scheduling.grade(idle, { ...exact, timeline: [cell, null, 'P1'] });
      expect(r.filter(f => !f.ok).map(f => [f.field, f.actual])).toEqual([['timeline[0]', '']]);
    }
    // buchi dell'array: non valgono «CPU inattiva»
    const r = scheduling.grade(idle, { ...exact, timeline: new Array<string>(3) });
    expect(r.filter(f => !f.ok)).toHaveLength(3);
  });
});

// ---- modulo, convenzioni, passaggi ----

test('modulo: id, capitolo, solve', () => {
  expect(scheduling.id).toBe('scheduling');
  expect(scheduling.chapter).toBe(13);
  expect(scheduling.solve({ algo: 'FIFO', procs: E1 }).timeline).toEqual(tl('111112223'));
});
test('convention: regole implicite esplicitate', () => {
  const text = (algo: SchedAlgo) => scheduling.convention({ algo, procs: E1, quantum: 2, mlfqQuanta: [1, 2, 4] }).join('\n');
  for (const algo of ALGOS) expect(text(algo)).toMatch(/ordine di arrivo, poi per id/);
  expect(text('RR')).toMatch(/q = 2/);
  expect(text('RR')).toMatch(/prima del processo appena interrotto/);
  expect(text('SRT')).toMatch(/a parità di tempo residuo/i);
  expect(text('HRRN')).toMatch(/\(attesa \+ burst\) \/ burst/);
  expect(text('MLFQ')).toMatch(/L1.*q = 1/);
  expect(text('MLFQ')).toMatch(/in fondo al proprio livello/);
  expect(text('MLFQ')).toMatch(/quanto intero/);
  expect(text('MLFQ')).toMatch(/nessun aging/i);
  expect(text('MLFQ')).toMatch(/livelli superiori.*FIFO e Round Robin danno lo stesso risultato/);
});
test('steps: eventi con lo stato delle code', () => {
  const texts = (i: SchedInstance) => solveScheduling(i).steps.map(s => s.text).join('\n');
  const srt = texts({ algo: 'SRT', procs: E1 });
  expect(srt).toContain('t=1: arriva P2');
  expect(srt).toContain('t=1: P2 (residuo 3) interrompe P1 (residuo 4)');
  for (const p of E1) expect(srt.match(new RegExp(`${p.id} termina`, 'g'))).toHaveLength(1);
  const rr = texts({ algo: 'RR', procs: E1, quantum: 2 });
  expect(rr).toContain('t=2: quanto esaurito per P1');
  expect(rr).toContain('coda: [P2, P3, P1]');
  const hrrn = texts({ algo: 'HRRN', procs: procs([0, 8], [1, 4], [7, 2]) });
  expect(hrrn).toContain('P2 (7+4)/4 = 2.75');
  const mlfq = texts({ algo: 'MLFQ', procs: procs([0, 6], [3, 1]), mlfqQuanta: [2, 4] });
  expect(mlfq).toContain('P1 scende in L2');
  expect(mlfq).toContain('L2: [P1]');
  expect(texts({ algo: 'FIFO', procs: procs([2, 1]) })).toContain('t=0: nessun processo pronto');
  const table = solveScheduling({ algo: 'FIFO', procs: E1 }).steps.find(s => s.table)!.table!;
  expect(table[0]).toEqual(['Processo', 'Arrivo', 'Burst', 'Completamento', 'Turnaround', 'Attesa', 'Risposta']);
  expect(table[3]).toEqual(['P3', '2', '1', '9', '7', '6', '6']);
});

// ---- testo dei passaggi: il perché delle scelte ----

const stepTexts = (i: SchedInstance) => solveScheduling(i).steps.map(s => s.text);
const stepText = (i: SchedInstance) => stepTexts(i).join('\n');

test('steps SRT: un arrivo che non interrompe è spiegato', () => {
  const t = stepText({ algo: 'SRT', procs: procs([0, 4], [1, 6]) });
  expect(t).toContain('t=1: P1 (residuo 3) continua: nessun pronto ha residuo minore — CPU: P1');
  const tie = stepText({ algo: 'SRT', procs: procs([0, 4], [2, 2]) });
  expect(tie).toContain('P1 (residuo 2) continua: nessun pronto ha residuo minore (a parità non si interrompe)');
  // chi interrompe non "continua"
  expect(stepText({ algo: 'SRT', procs: procs([0, 5], [1, 1]) })).not.toContain('continua');
});
test.each(['SPF', 'HRRN', 'SRT'] as const)('steps %s: spareggio dichiarato', algo => {
  // SPF/SRT: stesso burst, P3 (arrivo 1) batte P2 (arrivo 2); HRRN: P2 e P3 arrivano insieme
  const early = algo === 'HRRN' ? procs([0, 5], [1, 2], [1, 2]) : procs([0, 3], [2, 5], [1, 5]);
  const t = stepText({ algo, procs: early });
  if (algo !== 'HRRN') expect(t).toMatch(/P3 va in esecuzione.*a parità, vince chi è arrivato prima/);
  else expect(t).toMatch(/P2 va in esecuzione.*a parità di arrivo, id minore/);
  expect(stepText({ algo, procs: procs([0, 3], [0, 3]) })).toMatch(/P1 va in esecuzione.*a parità di arrivo, id minore/);
  // HRRN: all'arrivo tutti i rapporti valgono 1, quindi il caso senza pareggi ha arrivi distinti
  expect(stepText({ algo, procs: procs([0, 1], [algo === 'HRRN' ? 1 : 0, 3]) })).not.toContain('a parità');
});
test('steps HRRN: rapporto uguale, vince chi è arrivato prima', () => {
  // a t=4: P2 (3+3)/3 = 2 e P3 (2+2)/2 = 2
  const t = stepText({ algo: 'HRRN', procs: procs([0, 4], [1, 3], [2, 2]) });
  expect(t).toMatch(/t=4: P2 va in esecuzione.*a parità, vince chi è arrivato prima/);
});
test('steps SRT: spareggio anche nell\'interruzione', () => {
  const t = stepText({ algo: 'SRT', procs: procs([0, 5], [1, 2], [1, 2]) });
  expect(t).toMatch(/P2 \(residuo 2\) interrompe P1.*a parità di arrivo, id minore/);
});
test.each(['FIFO', 'RR', 'MLFQ'] as const)('steps %s: arrivi simultanei, vince l\'id minore', algo => {
  const extra = { quantum: 2, mlfqQuanta: [1, 2] };
  const t = stepTexts({ algo, procs: procs([0, 3], [0, 3]), ...extra });
  expect(t.filter(x => x.includes('a parità di arrivo, id minore'))).toEqual([expect.stringContaining('P1 va in esecuzione')]);
  expect(stepText({ algo, procs: procs([0, 3], [1, 3]), ...extra })).not.toContain('a parità');
});
test('steps: processo in CPU accanto ai pronti', () => {
  const t = stepTexts({ algo: 'RR', procs: E1, quantum: 2 });
  expect(t).toContain('t=1: arriva P2 (burst 3) — CPU: P1  coda: [P2]');
  expect(t).toContain('t=2: quanto esaurito per P1 (residuo 3), torna in fondo alla coda — CPU: libera  coda: [P2, P3, P1]');
  for (const algo of ALGOS)
    for (const x of stepTexts({ algo, procs: E1, quantum: 2, mlfqQuanta: [1, 2] }).filter(x => x.startsWith('t=')))
      expect(x).toMatch(/ — CPU: (P\d|libera)  /);
});
test('steps SRT: pronti sempre in ordine di arrivo, anche dopo una preemption', () => {
  // P1 interrotto da P3 torna pronto accanto a P2: va elencato per primo
  const t = stepTexts({ algo: 'SRT', procs: procs([0, 6], [1, 8], [2, 1]) });
  expect(t).toContain('t=2: P3 (residuo 1) interrompe P1 (residuo 4) — CPU: P3  pronti: [P1, P2]');
});

// ---- generatore e invarianti ----

test('generate deterministico e nei limiti; invarianti del risolutore su 200 seed', () => {
  expect(scheduling.generate(5, 2)).toEqual(scheduling.generate(5, 2));
  for (let seed = 0; seed < 200; seed++) for (const algo of ALGOS) {
    const i = { ...scheduling.generate(seed, 3), algo }, s = solveScheduling(i);
    for (const p of i.procs) expect(s.timeline.filter(x => x === p.id).length).toBe(p.burst);
    for (const p of i.procs) expect(s.timeline.slice(0, p.arrival)).not.toContain(p.id);
    if (['FIFO', 'SPF', 'HRRN'].includes(algo)) for (const p of i.procs) expect(isContiguous(s.timeline, p.id)).toBe(true);
  }
});
test('generate: limiti per difficoltà, quantum e mlfqQuanta sempre presenti', () => {
  const limits = [[1, 3, 5, 4], [2, 4, 8, 8], [3, 5, 10, 12]] as const;
  const algos = new Set<SchedAlgo>(), quanta = new Set<string>();
  for (const [d, n, maxBurst, maxArrival] of limits) for (let seed = 0; seed < 300; seed++) {
    const i = scheduling.generate(seed, d);
    algos.add(i.algo);
    quanta.add(String(i.mlfqQuanta));
    expect(i.procs.map(p => p.id)).toEqual(Array.from({ length: n }, (_, k) => `P${k + 1}`));
    expect(i.procs.map(p => p.arrival)).toEqual(i.procs.map(p => p.arrival).sort((a, b) => a - b));
    for (const p of i.procs) {
      expect(p.burst >= 1 && p.burst <= maxBurst && Number.isInteger(p.burst)).toBe(true);
      expect(p.arrival >= 0 && p.arrival <= maxArrival && Number.isInteger(p.arrival)).toBe(true);
    }
    expect([1, 2, 3, 4]).toContain(i.quantum);
  }
  expect([...algos].sort()).toEqual([...ALGOS].sort());
  expect([...quanta].sort()).toEqual(['1,2,4', '2,4,8']);
});

test.each([1, 2, 3] as const)('generate d=%i: primo arrivo a 0 in circa l\'80% dei casi', d => {
  let zero = 0;
  for (let seed = 0; seed < 2000; seed++) {
    const arrivals = scheduling.generate(seed, d).procs.map(p => p.arrival);
    if (arrivals[0] === 0) zero++;
  }
  expect(zero / 2000).toBeGreaterThan(0.76);
  expect(zero / 2000).toBeLessThan(0.84);
});

// ---- confronto con una simulazione indipendente ----

/**
 * Oracolo a forza bruta: nessuna coda. A ogni istante sceglie il processo pronto con la chiave
 * minima; le code di RR e MLFQ sono rappresentate da (livello, istante di accodamento, tipo).
 */
function bruteForce(i: SchedInstance) {
  const ps = i.procs.map(p => ({ ...p, left: p.burst, level: 0, since: p.arrival, preempted: 0 }));
  const levels = i.algo === 'MLFQ' ? i.mlfqQuanta! : i.algo === 'RR' ? [i.quantum!] : null;
  const lex = (a: (number | string)[], b: (number | string)[]) => {
    for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k]! < b[k]! ? -1 : 1;
    return 0;
  };
  const timeline: (string | null)[] = [];
  let cur: (typeof ps)[number] | undefined;
  let used = 0;
  for (let t = 0; ps.some(p => p.left > 0); t++) {
    const ready = ps.filter(p => p.arrival <= t && p.left > 0);
    if (cur && cur.left === 0) cur = undefined;
    if (cur && levels) {
      if (used === levels[cur.level]) {
        cur.level = Math.min(cur.level + 1, levels.length - 1);
        cur.since = t;
        cur.preempted = 1;
        cur = undefined;
      } else if (ready.some(p => p.level < cur!.level)) {
        cur.since = t;
        cur.preempted = 1;
        cur = undefined;
      }
    }
    if (!cur || i.algo === 'SRT') {
      const key = (p: (typeof ps)[number]): (number | string)[] => {
        const tie = [p.arrival, p.id];
        switch (i.algo) {
          case 'FIFO': return tie;
          case 'SPF': return [p.burst, ...tie];
          case 'SRT': return [p.left, ...tie];
          case 'HRRN': return [-(t - p.arrival + p.burst) / p.burst, ...tie];
          default: return [p.level, p.since, p.preempted, ...tie];
        }
      };
      const next = [...ready].sort((a, b) => lex(key(a), key(b)))[0];
      if (next !== cur) used = 0;
      cur = next;
    }
    timeline.push(cur?.id ?? null);
    if (cur) { cur.left--; used++; }
  }
  const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100;
  const perProc = Object.fromEntries(i.procs.map(p => {
    const completion = timeline.lastIndexOf(p.id) + 1;
    const waiting = timeline.slice(p.arrival, completion).filter(x => x !== p.id).length;
    return [p.id, stats(completion, completion - p.arrival, waiting, timeline.indexOf(p.id) - p.arrival)];
  }));
  const all = Object.values(perProc);
  return {
    timeline, perProc,
    avg: {
      turnaround: mean(all.map(x => x.turnaround)),
      waiting: mean(all.map(x => x.waiting)),
      response: mean(all.map(x => x.response)),
    },
  };
}

/** Istanze piccole e piene di pareggi, ordine dei processi mescolato, quanti arbitrari. */
function tieHeavy(seed: number): Omit<SchedInstance, 'algo'> {
  const r = mulberry32(seed);
  const n = randInt(r, 1, 6);
  const ps = Array.from({ length: n }, (_, k) => ({ id: `P${k + 1}`, arrival: randInt(r, 0, 6), burst: randInt(r, 1, 4) }));
  return {
    procs: ps.reverse(),
    quantum: randInt(r, 1, 3),
    mlfqQuanta: Array.from({ length: randInt(r, 1, 4) }, () => randInt(r, 1, 3)),
  };
}

test.each(ALGOS)('%s coincide con la simulazione a forza bruta', algo => {
  const instances = [];
  for (let seed = 0; seed < 1000; seed++) {
    for (const d of [1, 2, 3] as const) instances.push(scheduling.generate(seed, d));
    instances.push(tieHeavy(seed), tieHeavy(seed + 100_000));
  }
  for (const base of instances) {
    const i: SchedInstance = { ...base, algo };
    const { steps: _steps, ...got } = solveScheduling(i);
    const want = bruteForce(i);
    // confronto a stringa: un expect per istanza costerebbe secondi
    if (JSON.stringify(got.timeline) !== JSON.stringify(want.timeline)
      || i.procs.some(p => JSON.stringify(got.perProc[p.id]) !== JSON.stringify(want.perProc[p.id]))
      || JSON.stringify(got.avg) !== JSON.stringify(want.avg)) {
      expect({ i, got }).toEqual({ i, got: want });
    }
  }
});

test('esercizio della simulazione: da seed e algoritmo sempre la stessa istanza, di difficoltà 2 e mai ritoccata', () => {
  for (const algo of ALGOS) {
    for (const seed of [0, 1, 42, 2 ** 32 - 1]) {
      const i = examScheduling({ seed, algo });
      expect(i.algo).toBe(algo);
      expect(examScheduling({ seed, algo })).toEqual(i);
      expect(Array.from({ length: 200 }, (_, k) => scheduling.generate(seed + k, 2))).toContainEqual(i);
    }
  }
});

// Le simulazioni salvate contengono solo seed e algoritmo: se questo test fallisce, `generate` è cambiata e le prove
// e i report già salvati mostrerebbero un esercizio diverso da quello svolto. Non aggiornare i valori: salva l'istanza.
test('examScheduling: le istanze delle prove già salvate non cambiano', () => {
  const procs = (rows: [number, number][]): Proc[] => rows.map(([arrival, burst], i) => ({ id: `P${i + 1}`, arrival, burst }));
  expect(examScheduling({ seed: 42, algo: 'RR' }))
    .toEqual({ algo: 'RR', procs: procs([[0, 6], [0, 1], [2, 1], [4, 8]]), quantum: 2, mlfqQuanta: [2, 4, 8] });
  expect(examScheduling({ seed: 2147483648, algo: 'MLFQ' }))
    .toEqual({ algo: 'MLFQ', procs: procs([[0, 8], [4, 1], [5, 6], [6, 2]]), quantum: 4, mlfqQuanta: [2, 4, 8] });
});
