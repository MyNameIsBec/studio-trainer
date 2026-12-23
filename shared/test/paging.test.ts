import { beforeAll, describe, expect, test } from 'vitest';
import {
  conventionBelady, generateBelady, gradeBelady, mulberry32, paging, randInt, solveBelady, solvePaging,
} from '../src/index.ts';
import type { BeladyInstance, PageRef, PagingAlgo, PagingAnswer, PagingInstance, PagingRow } from '../src/index.ts';

const ALGOS: PagingAlgo[] = ['FIFO', 'LRU', 'LFU', 'NUR', 'SECOND_CHANCE', 'CLOCK', 'OPT'];
const R = (s: string): PageRef[] => s.split(' ').map(page => ({ page }));
const B = R('1 2 3 4 1 2 5 1 2 3 4 5');
const CLASSIC = B.map(r => r.page);
const evictions = (i: PagingInstance) => solvePaging(i).rows.map(r => r.evicted).filter(x => x !== null);
const stepTexts = (i: PagingInstance) => solvePaging(i).steps.map(s => s.text);

/** Contatore FIFO indipendente dal risolutore. */
function fifo(refs: string[], frames: number): number {
  const q: string[] = [];
  let faults = 0;
  for (const p of refs) {
    if (q.includes(p)) continue;
    faults++;
    q.push(p);
    if (q.length > frames) q.shift();
  }
  return faults;
}

// ---- esempi del brief ----

test('FIFO esempio delle note (7.5.2): A B C A D A, 3 frame', () => {
  const s = solvePaging({ algo: 'FIFO', frames: 3, refs: R('A B C A D A') });
  expect(s.rows.map(r => r.fault)).toEqual([true, true, true, false, true, true]);
  expect(s.rows.map(r => r.evicted)).toEqual([null, null, null, null, 'A', 'B']);
  expect(s.faults).toBe(5);
});
test('Belady FIFO: 9 con 3 frame, 10 con 4 (7.5.3)', () => {
  expect(solvePaging({ algo: 'FIFO', frames: 3, refs: B }).faults).toBe(9);
  expect(solvePaging({ algo: 'FIFO', frames: 4, refs: B }).faults).toBe(10);
});
test('LRU 3 frame su B: 10', () => {
  expect(solvePaging({ algo: 'LRU', frames: 3, refs: B }).faults).toBe(10);
});
test('OPT 3 frame su B: 7, espulsioni', () => {
  const s = solvePaging({ algo: 'OPT', frames: 3, refs: B });
  expect(s.faults).toBe(7);
  expect(evictions({ algo: 'OPT', frames: 3, refs: B })).toEqual(['3', '4', '1', '2']);
});
test('seconda chance e clock 3 frame su B: 9', () => {
  expect(solvePaging({ algo: 'SECOND_CHANCE', frames: 3, refs: B }).faults).toBe(9);
  expect(solvePaging({ algo: 'CLOCK', frames: 3, refs: B }).faults).toBe(9);
});
test('LFU A B C A D A: espelle B', () => {
  const s = solvePaging({ algo: 'LFU', frames: 3, refs: R('A B C A D A') });
  expect(s.rows[4]!.evicted).toBe('B');
  expect(s.faults).toBe(4);
});
const NUR_REFS: PageRef[] = [{ page: 'A' }, { page: 'B', write: true }, { page: 'C' }, { page: 'A' }, { page: 'D' }];
test('NUR con e senza reset', () => {
  expect(solvePaging({ algo: 'NUR', frames: 3, refs: NUR_REFS }).rows[4]!.evicted).toBe('A');
  expect(solvePaging({ algo: 'NUR', frames: 3, refs: NUR_REFS, nurResetEvery: 3 }).rows[4]!.evicted).toBe('C');
});
test('slot fissi', () => {
  expect(solvePaging({ algo: 'FIFO', frames: 3, refs: R('A B C D') }).rows[3]!.frames).toEqual(['D', 'B', 'C']);
  expect(solvePaging({ algo: 'FIFO', frames: 3, refs: R('A B') }).rows[1]!.frames).toEqual(['A', 'B', null]);
});

// ---- contatori e spareggi ----

test('LFU: il contatore si azzera all\'espulsione', () => {
  // A usata 3 volte, poi espulsa mai; B entra, esce e rientra contando da 1
  expect(evictions({ algo: 'LFU', frames: 2, refs: R('A A A B C B C') })).toEqual(['B', 'C', 'B']);
});
test('pareggi: esce la pagina caricata da più tempo, anche se gli accessi successivi dicono altro', () => {
  // LFU: A e B con 2 usi; B è stata usata meno di recente ma A è caricata prima
  expect(evictions({ algo: 'LFU', frames: 2, refs: R('A B B A C') })).toEqual(['A']);
});

test('input non validi', () => {
  const refs = R('A');
  for (const frames of [0, 1.5, -1, NaN])
    expect(() => solvePaging({ algo: 'FIFO', frames, refs })).toThrow(RangeError);
  for (const nurResetEvery of [0, 2.5])
    expect(() => solvePaging({ algo: 'NUR', frames: 2, refs, nurResetEvery })).toThrow(RangeError);
  expect(() => solvePaging({ algo: 'FIFO', frames: 2, refs: [{ page: '' }] })).toThrow(RangeError);
});
test('l\'istanza non viene modificata', () => {
  const i: PagingInstance = { algo: 'NUR', frames: 2, refs: NUR_REFS, nurResetEvery: 2 };
  const copy = structuredClone(i);
  solvePaging(i);
  expect(i).toEqual(copy);
});

// ---- grade ----

describe('grade', () => {
  const i: PagingInstance = { algo: 'FIFO', frames: 3, refs: R('A B C A D A') };
  const s = solvePaging(i);
  const exact = (): PagingAnswer => ({
    rows: s.rows.map(r => ({ fault: r.fault, frames: [...r.frames] })), faults: s.faults,
  });
  const bad = (a: PagingAnswer) => paging.grade(i, a).filter(f => !f.ok).map(f => f.field);

  test('risposta esatta', () => {
    const r = paging.grade(i, exact());
    expect(r.every(f => f.ok)).toBe(true);
    expect(r).toHaveLength(6 * 4 + 1);
  });
  test('una cella sbagliata', () => {
    const a = exact();
    a.rows[2]!.frames![1] = 'Z';
    expect(bad(a)).toEqual(['rows[2].frames[1]']);
    expect(paging.grade(i, a).find(f => !f.ok)).toEqual({ field: 'rows[2].frames[1]', expected: 'B', actual: 'Z', ok: false });
  });
  test('fault e totale sbagliati', () => {
    const a = exact();
    a.rows[3]!.fault = true;
    a.faults = 4;
    expect(bad(a)).toEqual(['rows[3].fault', 'faults']);
  });
  test('slot vuoto: null o "-", mai campo vuoto; maiuscole e spazi ignorati', () => {
    const a = exact();
    a.rows[0]!.frames = [' a ', '-', null];
    expect(bad(a)).toEqual([]);
    a.rows[0]!.frames = ['A', '', null];
    expect(bad(a)).toEqual(['rows[0].frames[1]']);
    a.rows[0]!.frames = [null, null, null];
    expect(bad(a)).toEqual(['rows[0].frames[0]']);
  });
  test('righe o slot mancanti o in più non passano', () => {
    const a = exact();
    a.rows.pop();
    expect(bad(a)).toEqual(['rows[5].fault', 'rows[5].frames[0]', 'rows[5].frames[1]', 'rows[5].frames[2]']);
    const b = exact();
    b.rows.push({ fault: true });
    expect(bad(b)).toEqual(['rows[6]']);
    const c = exact();
    c.rows[1]!.frames = ['A', 'B'];
    expect(bad(c)).toEqual(['rows[1].frames[2]']);
    c.rows[1]!.frames = ['A', 'B', null, 'C'];
    expect(bad(c)).toEqual(['rows[1].frames[3]']);
  });
  test('vuoto, NaN o null sbagliato', () => {
    const a = exact();
    a.faults = NaN;
    a.rows[0]!.fault = '' as unknown as boolean;
    a.rows[3]!.fault = null as unknown as boolean;
    expect(bad(a)).toEqual(['rows[0].fault', 'rows[3].fault', 'faults']);
  });

  const all = paging.grade(i, s).map(f => f.field);
  const rowFields = (k: number) => all.filter(f => f.startsWith(`rows[${k}].`));
  const check = (answer: unknown, wrong: string[]) => {
    const r = paging.grade(i, answer as PagingAnswer);
    expect(r.map(f => f.field)).toEqual(all);
    expect(r.filter(f => !f.ok).map(f => f.field)).toEqual(wrong);
  };
  test.each([
    ['null', null], ['undefined', undefined], ['un numero', 7], ['una stringa', 'x'], ['vuota', {}],
  ])('risposta malformata (%s): tutti i campi, tutti errati', (_, answer) => {
    check(answer, all);
  });
  test.each([undefined, null, 'AAA', 6, { length: 6 }])('rows non è un array (%j): righe tutte errate', rows => {
    check({ rows, faults: s.faults }, all.filter(f => f !== 'faults'));
  });
  test.each([null, undefined, 5, 'A', [true]])('riga che non è un oggetto (%j)', row => {
    const a = exact();
    a.rows[2] = row as unknown as PagingAnswer['rows'][number];
    check(a, rowFields(2));
  });
  test('campi mancanti dentro una riga o nel totale: errati', () => {
    check({ rows: exact().rows.map(r => ({ fault: r.fault })) }, all.filter(f => !f.endsWith('.fault')));
    check({ rows: exact().rows }, ['faults']);
    for (const frames of [undefined, null, 'ABC']) {
      const a = exact();
      a.rows[1]!.frames = frames as unknown as string[];
      check(a, rowFields(1).filter(f => f.includes('frames')));
    }
  });
  test('oggetto in una cella: errata, senza eccezioni', () => {
    const hostile = Object.create(null) as string;
    const a = exact();
    a.rows[1]!.frames![0] = hostile;
    a.rows[1]!.fault = hostile as unknown as boolean;
    a.faults = hostile as unknown as number;
    check(a, ['rows[1].fault', 'rows[1].frames[0]', 'faults']);
    const extra = exact();
    extra.rows[1]!.frames!.push(hostile);
    expect(bad(extra)).toEqual(['rows[1].frames[3]']);
  });
});

// ---- Belady ----

const hasAnomaly = (i: BeladyInstance) => fifo(i.refs, i.large) > fifo(i.refs, i.small);
const BELADY_SEEDS = Array.from({ length: 2000 }, (_, s) => s);
let beladyAll: BeladyInstance[] = [];
beforeAll(() => { beladyAll = BELADY_SEEDS.map(generateBelady); }, 60_000);

test('Belady: il seed decide se c\'è l\'anomalia, circa metà e metà', () => {
  expect(generateBelady(3)).toEqual(generateBelady(3));
  const all = beladyAll;
  const yes = all.filter(hasAnomaly).length / all.length;
  expect(yes).toBeGreaterThan(0.35);
  expect(yes).toBeLessThan(0.65);
  for (const i of all) {
    expect([i.small, i.large]).toEqual([3, 4]);
    expect(new Set(i.refs).size).toBe(5);
  }
  // non deve ripetersi sempre la stessa sequenza, né in un caso né nell'altro
  for (const kind of [true, false]) {
    const some = all.slice(0, 400).filter(i => hasAnomaly(i) === kind);
    expect(new Set(some.map(i => i.refs.join(''))).size).toBeGreaterThan(some.length * 0.9);
  }
});
test('Belady: la lunghezza non rivela la risposta', () => {
  const all = beladyAll;
  for (const length of [16, 17, 18]) {
    const same = all.filter(i => i.refs.length === length);
    expect(same.length / all.length).toBeGreaterThan(0.25);
    const yes = same.filter(hasAnomaly).length / same.length;
    expect(yes).toBeGreaterThan(0.35);
    expect(yes).toBeLessThan(0.65);
  }
  expect(all.every(i => i.refs.length >= 16 && i.refs.length <= 18)).toBe(true);
});
test('Belady senza anomalia: totali vicini, a volte uguali', () => {
  const gaps = beladyAll.filter(i => !hasAnomaly(i))
    .map(i => fifo(i.refs, i.small) - fifo(i.refs, i.large));
  expect([...new Set(gaps)].sort()).toEqual([0, 1, 2]);
});

test('solveBelady: totali, conclusione e perché, nei tre casi', () => {
  const run = (refs: string[]) => solveBelady({ refs, small: 3, large: 4 });
  const last = (s: ReturnType<typeof run>) => s.steps.at(-1)!.text;
  const yes = run(CLASSIC);
  expect([yes.faultsSmall, yes.faultsLarge, yes.anomaly]).toEqual([9, 10, true]);
  expect(last(yes)).toContain('con 3 frame 9 page fault, con 4 frame 10');
  expect(last(yes)).toContain('si hanno strettamente più fault: c\'è l\'anomalia di Belady');
  expect(last(yes)).toContain('FIFO non è un algoritmo a pila');
  const equal = run(['1', '2', '3', '4', '5', '1', '2', '3', '4', '5']);
  expect([equal.anomaly, equal.faultsSmall, equal.faultsLarge]).toEqual([false, 10, 10]);
  expect(last(equal)).toContain('si ha lo stesso numero di fault: non c\'è l\'anomalia');
  const fewer = run(['1', '2', '3', '4', '1']);
  expect([fewer.anomaly, fewer.faultsSmall, fewer.faultsLarge]).toEqual([false, 5, 4]);
  expect(last(fewer)).toContain('si hanno meno fault: non c\'è l\'anomalia');
  for (const s of [equal, fewer]) expect(last(s)).toContain('FIFO non è un algoritmo a pila');
  // il primo istante in cui la memoria piccola ha una pagina che la grande non ha
  expect(last(yes)).toContain('dopo il riferimento 7 con 3 frame c\'è la pagina 1, che con 4 frame manca');
});
test('solveBelady: una tabella per ciascun numero di frame', () => {
  const [small, large] = solveBelady({ refs: CLASSIC, small: 3, large: 4 }).steps;
  expect(small!.table![0]).toEqual(['Rif.', 'Pagina', 'Frame 0', 'Frame 1', 'Frame 2', 'Fault', 'Esce']);
  expect(large!.table![0]).toEqual(['Rif.', 'Pagina', 'Frame 0', 'Frame 1', 'Frame 2', 'Frame 3', 'Fault', 'Esce']);
  expect(small!.table![4]).toEqual(['4', '4', '4', '2', '3', 'sì', '1']);
  expect(small!.table).toHaveLength(CLASSIC.length + 1);
  expect(small!.text).toContain('9 page fault');
});
test('conventionBelady: stesse regole con o senza anomalia', () => {
  const text = (refs: string[]) => conventionBelady({ refs, small: 3, large: 4 }).join('\n');
  expect(text(CLASSIC)).toBe(text(['1', '2']));
  expect(text(CLASSIC)).toMatch(/strettamente/);
  expect(text(CLASSIC)).toMatch(/caricamenti iniziali/);
  expect(text(CLASSIC)).toMatch(/posto fisso/);
});
test('gradeBelady', () => {
  const i = { refs: CLASSIC, small: 3, large: 4 };
  const ok = (a: Parameters<typeof gradeBelady>[1]) => gradeBelady(i, a).map(f => [f.field, f.ok]);
  expect(ok({ faultsSmall: 9, faultsLarge: 10, anomaly: true }))
    .toEqual([['faultsSmall', true], ['faultsLarge', true], ['anomaly', true]]);
  expect(ok({ faultsSmall: 10, faultsLarge: NaN, anomaly: false }))
    .toEqual([['faultsSmall', false], ['faultsLarge', false], ['anomaly', false]]);
  expect(ok({ faultsSmall: 9, faultsLarge: 10, anomaly: '' as unknown as boolean })[2]).toEqual(['anomaly', false]);
  // malformata o incompleta: sempre tre campi, errati dove manca la risposta
  for (const a of [null, undefined, 'x', 7, {}, { faultsSmall: {}, faultsLarge: null, anomaly: 'sì' }])
    expect(ok(a as unknown as Parameters<typeof gradeBelady>[1]))
      .toEqual([['faultsSmall', false], ['faultsLarge', false], ['anomaly', false]]);
  // senza anomalia la risposta giusta è "no"
  const flat = { refs: ['1', '2'], small: 1, large: 2 };
  expect(gradeBelady(flat, { faultsSmall: 2, faultsLarge: 2, anomaly: false }).every(f => f.ok)).toBe(true);
});

// ---- modulo, convenzioni, passaggi ----

test('modulo', () => {
  expect(paging.id).toBe('paging');
  expect(paging.chapter).toBe(7);
  expect(paging.solve({ algo: 'FIFO', frames: 3, refs: B }).faults).toBe(9);
});

test('convention: regole implicite esplicitate', () => {
  const text = (algo: PagingAlgo) => paging.convention({ algo, frames: 3, refs: B, nurResetEvery: 4 }).join('\n');
  for (const algo of ALGOS) {
    expect(text(algo)).toMatch(/posto fisso/);
    expect(text(algo)).toMatch(/dalla più recente/);
    expect(text(algo)).toMatch(/caricamenti iniziali/);
    expect(text(algo)).toMatch(/«-»/);
  }
  for (const algo of ['LFU', 'NUR', 'OPT'] as const) expect(text(algo)).toMatch(/caricata da più tempo/);
  expect(text('LFU')).toMatch(/riparte da 1|si azzera/);
  expect(text('SECOND_CHANCE')).toMatch(/R = 1 al caricamento e a ogni accesso/);
  expect(paging.convention({ algo: 'SECOND_CHANCE', frames: 3, refs: B })).toContain(
    'Un accesso senza fault mette R = 1 ma non cambia il posto in coda; la pagina caricata entra in fondo.');
  expect(text('CLOCK')).toMatch(/lancetta.*non si muove/i);
  expect(text('NUR')).toMatch(/\(0,0\).*\(0,1\).*\(1,0\).*\(1,1\)/);
  expect(text('NUR')).toMatch(/ogni 4 riferimenti/);
  expect(paging.convention({ algo: 'NUR', frames: 3, refs: B }).join('\n')).toMatch(/non vengono mai azzerati/);
});

test('steps: un passo per riferimento con lo stato dei frame', () => {
  for (const algo of ALGOS) {
    const s = solvePaging({ algo, frames: 3, refs: B, nurResetEvery: 4 });
    const tables = s.steps.filter(x => x.table);
    expect(tables).toHaveLength(B.length);
    tables.forEach((step, k) => {
      expect(step.text).toContain(`Riferimento ${k + 1}`);
      expect(step.table!.slice(1).map(row => row[1])).toEqual(s.rows[k]!.frames.map(f => f ?? '-'));
    });
    expect(s.steps.at(-1)!.text).toContain(`${s.faults} page fault`);
  }
});

test('steps: perché quella vittima e perché le altre restano', () => {
  const at = (algo: PagingAlgo, refs: string, k: number) => stepTexts({ algo, frames: 3, refs: R(refs) })[k]!;
  expect(at('FIFO', 'A B C A D A', 3)).toMatch(/A è già nel frame 0.*nessun page fault/);
  expect(at('FIFO', 'A B C A D A', 0)).toMatch(/frame libero/);
  expect(at('FIFO', 'A B C A D A', 4)).toMatch(/esce A.*caricata al rif\. 1.*B al rif\. 2.*C al rif\. 3/);
  expect(at('LRU', 'A B C A D A', 4)).toMatch(/esce B.*ultimo uso al rif\. 2.*C al rif\. 3.*A al rif\. 4/);
  const lfu = at('LFU', 'A B C A D A', 4);
  expect(lfu).toMatch(/esce B.*B: 1, C: 1, A: 2/);
  expect(lfu).toMatch(/Parità tra B e C.*caricata da più tempo/);
  expect(at('LFU', 'A B C A B D', 5)).toMatch(/esce C/);
  expect(at('LFU', 'A B C A B D', 5)).not.toContain('Parità');
  expect(at('OPT', '1 2 3 4 1 2 5 1 2 3 4 5', 3)).toMatch(/esce 3.*3 al rif\. 10.*2 al rif\. 6.*1 al rif\. 5/);
  expect(at('OPT', '1 2 3 4 1 2 5 1 2 3 4 5', 9)).toMatch(/Parità tra 1 e 2.*esce 1/);
});

test('steps: nei pareggi chi resta è spiegato senza contraddizioni', () => {
  const at = (algo: PagingAlgo, refs: string, k: number) => stepTexts({ algo, frames: 3, refs: R(refs) })[k]!;
  // B e C non servono più: A serve ancora, C resta solo per lo spareggio
  const opt = at('OPT', 'A B C D A', 3);
  expect(opt).toContain('A resta perché serve prima.');
  expect(opt).toContain('Parità tra B e C: esce B, caricata da più tempo (rif. 2); C resta.');
  expect(at('OPT', 'A B C D', 3)).not.toContain('serve prima');
  const lfu = at('LFU', 'A B C A D A', 4);
  expect(lfu).toContain('A resta perché ha più usi.');
  expect(lfu).toContain('(rif. 2); C resta.');
  expect(at('LRU', 'A B C A D A', 4)).toContain('C e A restano perché sono state usate più di recente.');
  expect(at('FIFO', 'A B C A D A', 4)).toContain('B e C restano perché sono arrivate dopo');
});

test('steps seconda chance e clock: ogni bit azzerato, in ordine', () => {
  const sc = stepTexts({ algo: 'SECOND_CHANCE', frames: 3, refs: R('A B C D') })[3]!;
  expect(sc).toMatch(/A ha R = 1.*in fondo.*B ha R = 1.*C ha R = 1.*A ha R = 0.*esce A/);
  const clock = stepTexts({ algo: 'CLOCK', frames: 3, refs: R('A B C D') })[3]!;
  expect(clock).toMatch(/frame 0 \(A\): R = 1.*frame 1 \(B\): R = 1.*frame 2 \(C\): R = 1.*frame 0 \(A\): R = 0.*esce A/);
});

test.each(['SECOND_CHANCE', 'CLOCK'] as const)('steps %s: perché le altre pagine restano', algo => {
  const t = stepTexts({ algo, frames: 3, refs: R('A B C D B E') });
  // giro completo: tutte avevano R = 1
  expect(t[3]).toContain('Tutte avevano R = 1: dopo un giro completo si torna alla prima esaminata, A, che ora ha R = 0.');
  expect(t[3]).toContain('B e C restano perché il loro turno viene dopo.');
  expect(t[3]).not.toContain('seconda possibilità e restano');
  // scansione parziale: B risparmiata, D mai esaminata
  expect(t[5]).toContain('B resta perché aveva R = 1 e ha avuto la seconda possibilità.');
  expect(t[5]).toContain('D resta perché la scansione si ferma prima di arrivarci.');
  expect(t[5]).not.toContain('giro completo');
});

test.each(['SECOND_CHANCE', 'CLOCK'] as const)('steps %s: dopo un giro completo non esce per forza la più vecchia', algo => {
  // all'ultimo fault tutte hanno R = 1 ed esce D, anche se B è stata caricata prima
  const s = solvePaging({ algo, frames: 3, refs: R('A B C D B E D B F') });
  expect(s.rows.at(-1)!.evicted).toBe('D');
  const last = s.steps.at(-2)!.text;
  expect(last).toContain('si torna alla prima esaminata, D, che ora ha R = 0.');
  expect(last).not.toContain('come in FIFO');
});

test('steps NUR: classi, reset e scrittura su disco', () => {
  const t = stepTexts({ algo: 'NUR', frames: 3, refs: NUR_REFS, nurResetEvery: 3 });
  expect(t[2]).toMatch(/azzero tutti i bit R/);
  expect(t[1]).not.toMatch(/azzero/);
  expect(t[4]).toMatch(/C \(0,0\).*B \(0,1\).*A \(1,0\)/);
  expect(t[4]).toMatch(/esce C/);
  const dirty = stepTexts({ algo: 'NUR', frames: 1, refs: [{ page: 'A', write: true }, { page: 'B' }] });
  expect(dirty[1]).toMatch(/scritta su disco/);
});

// ---- generatore ----

test('generate: dimensioni per difficoltà, scritture solo NUR, esercizio non banale', () => {
  expect(paging.generate(7, 2)).toEqual(paging.generate(7, 2));
  const sizes = { 1: { frames: [3], len: 10, pages: 5 }, 2: { frames: [3, 4], len: 14, pages: 6 }, 3: { frames: [4], len: 18, pages: 7 } };
  const algos = new Set<PagingAlgo>();
  for (const d of [1, 2, 3] as const) for (let seed = 0; seed < 300; seed++) {
    const i = paging.generate(seed, d);
    const { frames, len, pages } = sizes[d];
    algos.add(i.algo);
    expect(frames).toContain(i.frames);
    expect(i.refs).toHaveLength(len);
    for (const r of i.refs) expect('ABCDEFG'.slice(0, pages)).toContain(r.page);
    expect([3, 4, 5]).toContain(i.nurResetEvery);
    if (i.algo === 'NUR') expect(i.refs.some(r => r.write)).toBe(true);
    else expect(i.refs.some(r => 'write' in r)).toBe(false);
    for (const algo of ALGOS) {
      const s = solvePaging({ ...i, algo });
      expect(s.rows.some(r => !r.fault)).toBe(true);
      expect(s.rows.some(r => r.evicted !== null)).toBe(true);
    }
  }
  expect([...algos].sort()).toEqual([...ALGOS].sort());
});

// ---- oracolo a forza bruta ----

/**
 * Nessuna struttura mantenuta (code, contatori, bit): a ogni fault i criteri sono ricavati
 * rileggendo la storia dei riferimenti. Seconda chance usa istanti di accodamento, clock una
 * lista ruotata la cui testa è la lancetta.
 */
function bruteForce(i: PagingInstance): PagingRow[] {
  const pages = i.refs.map(r => r.page);
  const slots: (string | null)[] = Array.from({ length: i.frames }, () => null);
  const loaded = new Map<string, number>();
  const queuedAt = new Map<string, number>(); // seconda chance
  const cleared = new Map<string, number>(); // ultimo azzeramento del bit R (seconda chance e clock)
  let ring = slots.map((_, k) => k); // clock
  let stamp = 0;
  const bit = (p: string) => {
    const last = pages.slice(0, stamp).lastIndexOf(p);
    return (cleared.get(p) ?? -1) < last * 1000 + 999;
  };
  const rows: PagingRow[] = [];

  pages.forEach((page, t) => {
    stamp = t;
    if (slots.includes(page)) { rows.push({ ref: page, fault: false, evicted: null, frames: [...slots] }); return; }
    let target = slots.indexOf(null);
    let evicted: string | null = null;
    if (target < 0) {
      const resident = slots as string[];
      const oldest = (a: string, b: string) => loaded.get(a)! - loaded.get(b)!;
      const by = (key: (p: string) => number) => [...resident].sort((a, b) => key(a) - key(b) || oldest(a, b))[0]!;
      const uses = (p: string) => pages.slice(loaded.get(p)!, t).filter(x => x === p).length;
      const next = (p: string) => { const n = pages.indexOf(p, t + 1); return n < 0 ? 1e9 : n; };
      const nurClass = (p: string) => {
        const k = i.nurResetEvery;
        const reset = k ? Math.floor(t / k) * k : 0;
        const r = pages.slice(Math.max(reset, loaded.get(p)!), t).includes(p) ? 1 : 0;
        const m = i.refs.slice(loaded.get(p)!, t).some(x => x.page === p && x.write) ? 1 : 0;
        return 2 * r + m;
      };
      let victim: string;
      switch (i.algo) {
        case 'FIFO': victim = by(() => 0); break;
        case 'LRU': victim = by(p => pages.slice(0, t).lastIndexOf(p)); break;
        case 'LFU': victim = by(uses); break;
        case 'OPT': victim = by(p => -next(p)); break;
        case 'NUR': victim = by(nurClass); break;
        case 'SECOND_CHANCE':
          for (let n = 0; ; n++) {
            const head = [...resident].sort((a, b) => queuedAt.get(a)! - queuedAt.get(b)!)[0]!;
            if (!bit(head)) { victim = head; break; }
            cleared.set(head, t * 1000 + 999);
            queuedAt.set(head, t + n / 1000);
          }
          break;
        case 'CLOCK':
          while (bit(slots[ring[0]!]!)) {
            cleared.set(slots[ring[0]!]!, t * 1000 + 999);
            ring = [...ring.slice(1), ring[0]!];
          }
          victim = slots[ring[0]!]!;
          break;
      }
      target = slots.indexOf(victim);
      evicted = victim;
      if (i.algo === 'CLOCK') ring = [...ring.slice(1), ring[0]!];
    }
    slots[target] = page;
    loaded.set(page, t);
    queuedAt.set(page, t + 0.5);
    cleared.delete(page);
    rows.push({ ref: page, fault: true, evicted, frames: [...slots] });
  });
  return rows;
}

/** Istanze piccole, poche pagine, tanti pareggi e scritture, reset anche a ogni riferimento. */
function tieHeavy(seed: number): Omit<PagingInstance, 'algo'> {
  const r = mulberry32(seed);
  const pages = randInt(r, 1, 7);
  const refs = Array.from({ length: randInt(r, 1, 30) }, () =>
    ({ page: String(randInt(r, 1, pages)), write: r() < 0.4 }));
  const k = randInt(r, 0, 6);
  return { frames: randInt(r, 1, 5), refs, ...(k ? { nurResetEvery: k } : {}) };
}

const ORACLE_BASES: Omit<PagingInstance, 'algo'>[] = [];
beforeAll(() => {
  for (let seed = 0; seed < 1000; seed++) {
    for (const d of [1, 2, 3] as const) ORACLE_BASES.push(paging.generate(seed, d));
    ORACLE_BASES.push(tieHeavy(seed), tieHeavy(seed + 100_000), tieHeavy(seed + 200_000));
  }
}, 60_000);

test.each(ALGOS)('%s coincide con la simulazione a forza bruta', algo => {
  for (const base of ORACLE_BASES) {
    const i: PagingInstance = { ...base, algo };
    const got = solvePaging(i);
    const want = bruteForce(i);
    // confronto a stringa: un expect per istanza costerebbe secondi
    if (JSON.stringify(got.rows) !== JSON.stringify(want) || got.faults !== want.filter(r => r.fault).length)
      expect({ i, rows: got.rows }).toEqual({ i, rows: want });
  }
});

test('seconda chance e clock danno le stesse righe', () => {
  for (let seed = 0; seed < 3000; seed++) {
    const i = tieHeavy(seed);
    const a = solvePaging({ ...i, algo: 'SECOND_CHANCE' }).rows;
    expect(JSON.stringify(solvePaging({ ...i, algo: 'CLOCK' }).rows)).toBe(JSON.stringify(a));
  }
});

test('OPT fa davvero il minimo numero di fault (ricerca esaustiva)', () => {
  const minFaults = (pages: string[], frames: number) => {
    const memo = new Map<string, number>();
    const go = (t: number, mem: string[]): number => {
      if (t === pages.length) return 0;
      const key = `${t}|${[...mem].sort().join(',')}`;
      let best = memo.get(key);
      if (best !== undefined) return best;
      const p = pages[t]!;
      if (mem.includes(p)) best = go(t + 1, mem);
      else if (mem.length < frames) best = 1 + go(t + 1, [...mem, p]);
      else best = 1 + Math.min(...mem.map(v => go(t + 1, mem.map(x => x === v ? p : x))));
      memo.set(key, best);
      return best;
    };
    return go(0, []);
  };
  for (let seed = 0; seed < 600; seed++) {
    const i = tieHeavy(seed);
    expect(solvePaging({ ...i, algo: 'OPT' }).faults).toBe(minFaults(i.refs.map(r => r.page), i.frames));
  }
});
