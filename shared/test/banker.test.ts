import { beforeAll, describe, expect, test } from 'vitest';
import { banker, bankerFields, isSafeSequence, mulberry32, randInt, solveBanker } from '../src/index.ts';
import type { BankerAnswer, BankerInstance, BankerMulti, BankerSingle, Difficulty } from '../src/index.ts';

const proc = (id: string, max: number, loan: number) => ({ id, max, loan });
const SAFE: BankerSingle = { mode: 'single', t: 12, procs: [proc('P1', 4, 1), proc('P2', 6, 4), proc('P3', 8, 5)] };
const UNSAFE: BankerSingle = { mode: 'single', t: 12, procs: [proc('P1', 10, 8), proc('P2', 5, 2), proc('P3', 3, 1)] };
const M: BankerMulti = {
  mode: 'multi', available: [3, 3, 2],
  max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
  allocation: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
};
const texts = (i: BankerInstance) => solveBanker(i).steps.map(s => s.text).join('\n');

// ---- esempi del brief ----

test('10.6.1 safe, a=2, sequenza P2,P1,P3', () => {
  expect(solveBanker(SAFE)).toMatchObject({ available: 2, claims: [3, 2, 3], safe: true, sequence: ['P2', 'P1', 'P3'] });
  expect(solveBanker(SAFE)).not.toHaveProperty('requestGranted');
});
test('10.6.2 unsafe', () => {
  expect(solveBanker(UNSAFE)).toMatchObject({ available: 1, claims: [2, 3, 2], safe: false, sequence: null });
});
test('10.6.3 la richiesta di 1 da P3 va negata; i campi di stato restano quelli di partenza', () => {
  const s = solveBanker({ ...SAFE, request: { proc: 'P3', amount: 1 } });
  expect(s).toMatchObject({ available: 2, claims: [3, 2, 3], safe: true, sequence: ['P2', 'P1', 'P3'], requestGranted: false });
});
test('multi-risorsa: safe con sequenza P1,P3,P0,P2,P4', () => {
  expect(solveBanker(M)).toMatchObject({
    available: [3, 3, 2], safe: true, sequence: ['P1', 'P3', 'P0', 'P2', 'P4'],
    claims: [[7, 4, 3], [1, 2, 2], [6, 0, 0], [0, 1, 1], [4, 3, 1]],
  });
});
test('qualunque sequenza sicura è accettata', () => {
  expect(isSafeSequence(M, ['P1', 'P3', 'P4', 'P2', 'P0'])).toBe(true);
  expect(isSafeSequence(M, ['P0', 'P1', 'P2', 'P3', 'P4'])).toBe(false);
  const s = solveBanker(M);
  const answer: BankerAnswer = {
    available: s.available, claims: s.claims, safe: true, sequence: ['P1', 'P3', 'P4', 'P2', 'P0'],
  };
  expect(banker.grade(M, answer).every(f => f.ok)).toBe(true);
});
test('sequenza incompleta, ripetuta o con nomi ignoti: non sicura', () => {
  for (const seq of [[], ['P2', 'P1'], ['P2', 'P2', 'P1'], ['P2', 'P1', 'P3', 'P2'], ['P2', 'P1', 'P9']])
    expect(isSafeSequence(SAFE, seq)).toBe(false);
  expect(isSafeSequence(UNSAFE, ['P1', 'P2', 'P3'])).toBe(false);
});
test('richiesta multi: P1 chiede [1,0,2] → concessa', () => {
  expect(solveBanker({ ...M, request: { proc: 1, vector: [1, 0, 2] } }).requestGranted).toBe(true);
});

test('istanze non valide: errore, mai una soluzione sbagliata', () => {
  const bad: BankerInstance[] = [
    { mode: 'single', t: 5, procs: [] },
    { mode: 'single', t: 5, procs: [proc('P1', 3, 4)] },
    { mode: 'single', t: 5, procs: [proc('P1', 6, 1)] },
    { mode: 'single', t: 5, procs: [proc('P1', 4, 3), proc('P2', 4, 3)] },
    { mode: 'single', t: 5, procs: [proc('P1', 2, 1), proc('P1', 2, 1)] },
    { mode: 'single', t: 5, procs: [proc('P1', 2.5, 1)] },
    { mode: 'single', t: 5, procs: [proc('P1', 2, -1)] },
    { ...SAFE, request: { proc: 'P9', amount: 1 } },
    { ...SAFE, request: { proc: 'P1', amount: -1 } },
    { ...M, request: { proc: 7, vector: [0, 0, 0] } },
    { ...M, request: { proc: 1, vector: [1, 0] } },
    { ...M, available: [3, 3] },
    { ...M, allocation: M.allocation.slice(1) },
  ];
  for (const i of bad) expect(() => solveBanker(i), JSON.stringify(i)).toThrow(RangeError);
});
test('richiesta su uno stato unsafe: istanza non valida, anche per convention', () => {
  const i: BankerInstance = { ...UNSAFE, request: { proc: 'P1', amount: 1 } };
  expect(() => solveBanker(i)).toThrow(/stato di partenza unsafe/);
  expect(() => banker.convention(i)).toThrow(/stato di partenza unsafe/);
  expect(() => banker.grade(i, {})).toThrow(RangeError);
});
test('sequenza con buchi: mai accettata', () => {
  const holes = [['P2', , 'P3'], [, 'P1', 'P3'], ['P2', 'P1', ,], new Array(3)] as string[][];
  for (const sequence of holes) {
    expect(isSafeSequence(SAFE, sequence)).toBe(false);
    for (const i of [SAFE, UNSAFE])
      expect(banker.grade(i, { sequence }).find(f => f.field === 'sequence')!.ok).toBe(false);
  }
});
test('BankerAnswer ammette sequence: null', () => {
  const answer: BankerAnswer = { sequence: null };
  expect(banker.grade(UNSAFE, answer).find(f => f.field === 'sequence')!.ok).toBe(true);
});
test('l\'istanza non viene modificata', () => {
  for (const i of [{ ...SAFE, request: { proc: 'P2', amount: 1 } }, { ...M, request: { proc: 1, vector: [1, 0, 2] } }]) {
    const copy = structuredClone(i);
    solveBanker(i);
    expect(i).toEqual(copy);
  }
});

// ---- oracolo indipendente: prova tutte le permutazioni, non usa nulla del risolutore ----

interface View { ids: string[]; free: number[]; held: number[][]; need: number[][] }

function view(i: BankerInstance): View {
  if (i.mode === 'multi') return {
    ids: i.max.map((_, k) => `P${k}`), free: i.available, held: i.allocation,
    need: i.max.map((row, k) => row.map((m, j) => m - i.allocation[k]![j]!)),
  };
  return {
    ids: i.procs.map(p => p.id), free: [i.procs.reduce((a, p) => a - p.loan, i.t)],
    held: i.procs.map(p => [p.loan]), need: i.procs.map(p => [p.max - p.loan]),
  };
}

/** In ordine lessicografico di indice. */
function permutations(xs: number[]): number[][] {
  if (xs.length === 0) return [[]];
  return xs.flatMap(x => permutations(xs.filter(y => y !== x)).map(rest => [x, ...rest]));
}

function works(v: View, order: number[]): boolean {
  const free = [...v.free];
  for (const k of order) {
    if (v.need[k]!.some((n, j) => n > free[j]!)) return false;
    v.held[k]!.forEach((h, j) => { free[j]! += h; });
  }
  return true;
}

const safeOrders = (v: View) => permutations(v.ids.map((_, k) => k)).filter(o => works(v, o));

function requestOf(i: BankerInstance): { k: number; r: number[] } | null {
  if (!i.request) return null;
  return i.mode === 'multi'
    ? { k: i.request.proc, r: i.request.vector }
    : { k: i.procs.findIndex(p => p.id === i.request!.proc), r: [i.request.amount] };
}

type Outcome = 'granted' | 'claim' | 'available' | 'unsafe';

function oracleRequest(i: BankerInstance): Outcome | null {
  const q = requestOf(i);
  if (!q) return null;
  const v = view(i);
  if (q.r.some((x, j) => x > v.need[q.k]![j]!)) return 'claim';
  if (q.r.some((x, j) => x > v.free[j]!)) return 'available';
  const after: View = {
    ids: v.ids,
    free: v.free.map((f, j) => f - q.r[j]!),
    held: v.held.map((h, k) => k === q.k ? h.map((x, j) => x + q.r[j]!) : h),
    need: v.need.map((n, k) => k === q.k ? n.map((x, j) => x - q.r[j]!) : n),
  };
  return safeOrders(after).length > 0 ? 'granted' : 'unsafe';
}

function agrees(i: BankerInstance) {
  const v = view(i);
  const good = safeOrders(v);
  if (i.request && good.length === 0) {
    expect(() => solveBanker(i)).toThrow(RangeError);
    return;
  }
  const s = solveBanker(i);
  const flat = (x: number | number[] | number[][]) => [x].flat(2);
  expect(flat(s.available)).toEqual(v.free);
  expect(flat(s.claims)).toEqual(v.need.flat());
  expect(s.safe).toBe(good.length > 0);
  expect(s.sequence).toEqual(good.length ? good[0]!.map(k => v.ids[k]) : null);
  for (const order of permutations(v.ids.map((_, k) => k)))
    expect(isSafeSequence(i, order.map(k => v.ids[k]!))).toBe(works(v, order));
  const outcome = oracleRequest(i);
  expect(s.requestGranted).toBe(outcome === null ? undefined : outcome === 'granted');
}

/** Istanze casuali qualsiasi, senza il filtro del generatore. */
function raw(seed: number, mode: 'single' | 'multi', withRequest: boolean): BankerInstance {
  const rng = mulberry32(seed);
  const n = randInt(rng, 1, 5);
  if (mode === 'single') {
    const t = randInt(rng, 3, 14);
    let left = t;
    const procs = Array.from({ length: n }, (_, k) => {
      const loan = randInt(rng, 0, Math.min(left, 5));
      left -= loan;
      return proc(`P${k + 1}`, randInt(rng, loan, t), loan);
    });
    const request = { proc: `P${randInt(rng, 1, n)}`, amount: randInt(rng, 0, 4) };
    return { mode, t, procs, ...(withRequest ? { request } : {}) };
  }
  const m = 3;
  const vec = (max: number) => Array.from({ length: m }, () => randInt(rng, 0, max));
  const available = vec(4);
  const allocation = Array.from({ length: n }, () => vec(3));
  const total = available.map((a, j) => allocation.reduce((s, row) => s + row[j]!, a));
  const max = allocation.map(row => row.map((x, j) => randInt(rng, x, Math.min(total[j]!, x + 4))));
  const request = { proc: randInt(rng, 0, n - 1), vector: vec(2) };
  return { mode, available, max, allocation, ...(withRequest ? { request } : {}) };
}

describe('confronto con l\'oracolo', () => {
  for (const mode of ['single', 'multi'] as const) for (const withRequest of [false, true]) {
    test(`${mode}${withRequest ? ' con richiesta' : ''}: 500 istanze casuali`, () => {
      for (let seed = 0; seed < 500; seed++) agrees(raw(seed, mode, withRequest));
    });
  }
  test('istanze generate, tutte le difficoltà', () => {
    for (const d of [1, 2, 3] as const) for (let seed = 0; seed < 300; seed++) agrees(banker.generate(seed, d));
  });
});

// ---- generatore ----

describe('generate', () => {
  const SEEDS = 2000;
  const all = {} as Record<Difficulty, BankerInstance[]>;
  beforeAll(() => {
    for (const d of [1, 2, 3] as const) all[d] = Array.from({ length: SEEDS }, (_, s) => banker.generate(s, d));
  }, 120_000);

  const share = <T>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length / xs.length;
  const balanced = (x: number) => { expect(x).toBeGreaterThanOrEqual(0.35); expect(x).toBeLessThanOrEqual(0.65); };

  test('deterministico', () => {
    for (const d of [1, 2, 3] as const) expect(banker.generate(7, d)).toEqual(all[d][7]);
  });
  test('lo stesso seed non dà lo stesso esito a ogni difficoltà', () => {
    const outcome = (i: BankerInstance) => i.request ? `richiesta ${oracleRequest(i)}` : `safe ${solveBanker(i).safe}`;
    for (const [x, y] of [[1, 2], [1, 3], [2, 3]] as const) {
      // indipendenti: coincidono circa 1 volta su 4
      expect(share(all[x].map((i, s) => outcome(i) === outcome(all[y][s]!)), same => same)).toBeLessThan(0.45);
    }
  });
  test('istanze valide: loan ≤ max ≤ t, modo secondo la difficoltà', () => {
    // Un solo expect alla fine: decine di migliaia di chiamate superavano i 5 s sotto carico.
    const broken: string[] = [];
    for (const d of [1, 2, 3] as const) for (const [seed, i] of all[d].entries()) {
      const check = (ok: boolean, rule: string) => { if (!ok) broken.push(`difficoltà ${d}, seed ${seed}: ${rule}`); };
      check(i.mode === (d === 3 ? 'multi' : 'single'), 'modo');
      const v = view(i);
      const total = v.free.map((f, j) => v.held.reduce((s, h) => s + h[j]!, f));
      v.need.forEach((need, k) => need.forEach((n, j) => {
        check(n >= 0, 'claim negativo');
        check(v.held[k]![j]! >= 0, 'loan negativo');
        check(v.held[k]![j]! + n <= total[j]!, 'max oltre t');
      }));
      check(v.free.every(f => f >= 0), 'disponibili negativi');
      check(v.need.every(n => n.some(x => x > 0)), 'processo senza claim');
      if (i.mode === 'single') check(i.procs.every((p, k) => p.id === `P${k + 1}`), 'nomi dei processi');
      const q = requestOf(i);
      if (q) check(q.r.some(x => x > 0) && q.r.every(x => x >= 0), 'richiesta');
    }
    expect(broken).toEqual([]);
  });
  test.each([1, 2, 3] as const)('difficoltà %i: nessuna domanda con risposta quasi fissa', d => {
    const xs = all[d];
    const asked = xs.filter(i => i.request);
    expect(asked.length / SEEDS).toBeGreaterThan(0.2);
    expect(asked.length / SEEDS).toBeLessThan(0.4);
    // safe è chiesto solo senza richiesta
    balanced(share(xs.filter(i => !i.request), i => solveBanker(i).safe));
    // le richieste partono sempre da uno stato safe
    expect(asked.every(i => solveBanker(i).safe)).toBe(true);
    const outcomes = asked.map(oracleRequest);
    balanced(share(outcomes, o => o === 'granted'));
    const denied = outcomes.filter(o => o !== 'granted');
    expect(share(denied, o => o === 'unsafe')).toBeGreaterThan(0.55);
    expect(share(denied, o => o === 'claim')).toBeGreaterThan(0.08);
    expect(share(denied, o => o === 'available')).toBeGreaterThan(0.08);
    // «il claim sta nei disponibili» non deve essere l'unico modo di ottenere un sì
    const granted = asked.filter(i => oracleRequest(i) === 'granted');
    expect(share(granted, i => {
      const v = view(i);
      return v.need[requestOf(i)!.k]!.some((n, j) => n > v.free[j]!);
    })).toBeGreaterThan(0.3);
  });
  test.each([1, 2, 3] as const)('difficoltà %i: stati non banali', d => {
    const stuckAtOnce = (i: BankerInstance) => {
      const v = view(i);
      return v.need.every(n => n.some((x, j) => x > v.free[j]!));
    };
    const safe = all[d].filter(i => solveBanker(i).safe);
    // negli stati safe almeno un processo non può finire subito
    expect(safe.every(i => {
      const v = view(i);
      return v.need.some(n => n.some((x, j) => x > v.free[j]!));
    })).toBe(true);
    // fra gli unsafe, sia blocchi immediati sia blocchi dopo qualche completamento
    balanced(share(all[d].filter(i => !solveBanker(i).safe), i => !stuckAtOnce(i)));
  });
});

// ---- grade ----

describe('grade', () => {
  const exact = (i: BankerInstance): BankerAnswer => {
    const { steps: _, sequence, ...s } = solveBanker(i);
    return { ...structuredClone(s), sequence: sequence ? [...sequence] : [] };
  };
  const bad = (i: BankerInstance, a: unknown) =>
    banker.grade(i, a as BankerAnswer).filter(f => !f.ok).map(f => f.field);
  const fields = (i: BankerInstance) => banker.grade(i, exact(i)).map(f => f.field);
  const REQ: BankerSingle = { ...SAFE, request: { proc: 'P3', amount: 1 } };
  const MREQ: BankerMulti = { ...M, request: { proc: 1, vector: [1, 0, 2] } };

  test('risposta esatta, campo per campo', () => {
    expect(fields(SAFE)).toEqual(['available', 'claims[0]', 'claims[1]', 'claims[2]', 'safe', 'sequence']);
    expect(fields(REQ)).toEqual(['available', 'claims[0]', 'claims[1]', 'claims[2]', 'sequence', 'requestGranted']);
    expect(fields(M)).toHaveLength(3 + 15 + 2);
    expect(fields(M).slice(0, 4)).toEqual(['available[0]', 'available[1]', 'available[2]', 'claims[0][0]']);
    for (const i of [SAFE, UNSAFE, REQ, M, MREQ]) expect(bad(i, exact(i))).toEqual([]);
  });
  test('expected e actual leggibili', () => {
    const r = banker.grade(SAFE, { ...exact(SAFE), sequence: ['P1', 'P2', 'P3'] });
    expect(r.find(f => !f.ok)).toEqual({ field: 'sequence', expected: 'P2, P1, P3', actual: 'P1, P2, P3', ok: false });
    expect(banker.grade(UNSAFE, exact(UNSAFE)).find(f => f.field === 'sequence'))
      .toEqual({ field: 'sequence', expected: 'vuota', actual: 'vuota', ok: true });
  });
  test('un valore sbagliato segna solo il suo campo', () => {
    expect(bad(SAFE, { ...exact(SAFE), available: 3 })).toEqual(['available']);
    expect(bad(SAFE, { ...exact(SAFE), claims: [3, 2, 4] })).toEqual(['claims[2]']);
    expect(bad(SAFE, { ...exact(SAFE), safe: false })).toEqual(['safe']);
    expect(bad(REQ, { ...exact(REQ), requestGranted: true })).toEqual(['requestGranted']);
  });
  test('con richiesta safe non è chiesto: nessun campo, qualunque valore è ignorato', () => {
    for (const i of [REQ, MREQ]) {
      expect(fields(i)).not.toContain('safe');
      const { safe: _, ...without } = exact(i);
      for (const a of [without, { ...without, safe: true }, { ...without, safe: false }, { ...without, safe: 'x' }]) {
        expect(bad(i, a)).toEqual([]);
        expect(banker.grade(i, a as BankerAnswer).map(f => f.field)).toEqual(fields(i));
      }
      expect(solveBanker(i).safe).toBe(true);
    }
  });
  test('bankerFields: i campi chiesti, gli stessi che grade corregge', () => {
    expect(bankerFields(SAFE)).toEqual(['available', 'claims', 'safe', 'sequence']);
    expect(bankerFields(M)).toEqual(['available', 'claims', 'safe', 'sequence']);
    expect(bankerFields(REQ)).toEqual(['available', 'claims', 'sequence', 'requestGranted']);
    for (const i of [SAFE, UNSAFE, REQ, M, MREQ])
      expect([...new Set(fields(i).map(f => f.replace(/\[.*/, '')))]).toEqual(bankerFields(i));
  });
  test('sequenza: nomi senza badare a spazi e maiuscole; ogni altra sicura vale', () => {
    expect(bad(SAFE, { ...exact(SAFE), sequence: [' p2', 'P3 ', 'p1'] })).toEqual([]);
  });
  test('stato safe: sequenza mancante, incompleta, ripetuta, ignota o malformata è errata', () => {
    for (const sequence of [undefined, null, [], '', 'P2, P1, P3', ['P2', 'P1'], ['P2', 'P2', 'P1'],
      ['P2', 'P1', 'P4'], ['P2', 'P1', 'P3', ''], ['P2', 1, 'P3'], [null, null, null]])
      expect(bad(SAFE, { ...exact(SAFE), sequence }), JSON.stringify(sequence)).toEqual(['sequence']);
  });
  test('stato unsafe: la sequenza giusta è vuota (null o [])', () => {
    for (const sequence of [null, []]) expect(bad(UNSAFE, { ...exact(UNSAFE), sequence })).toEqual([]);
    for (const sequence of [undefined, '', [''], ['P1', 'P2', 'P3'], {}])
      expect(bad(UNSAFE, { ...exact(UNSAFE), sequence })).toEqual(['sequence']);
  });
  test('modulo in bianco o malformato: non lancia, stessi campi, tutto errato tranne la sequenza vuota', () => {
    for (const i of [SAFE, UNSAFE, REQ, M, MREQ]) {
      for (const a of [undefined, null, 'x', 7, [], {}, { available: '', claims: '', safe: '', requestGranted: '' },
        { available: NaN, claims: [NaN], safe: 'sì', sequence: 5, requestGranted: 0 }]) {
        const r = banker.grade(i, a as unknown as BankerAnswer);
        expect(r.map(f => f.field)).toEqual(fields(i));
        expect(r.filter(f => f.ok)).toEqual([]);
      }
      const blank = banker.grade(i, { available: NaN, claims: [], sequence: [] });
      expect(blank.filter(f => f.ok).map(f => f.field)).toEqual(solveBanker(i).safe ? [] : ['sequence']);
    }
  });
  test('celle in più o forma sbagliata', () => {
    expect(bad(SAFE, { ...exact(SAFE), claims: [3, 2, 3, 0] })).toEqual(['claims[3]']);
    expect(bad(SAFE, { ...exact(SAFE), available: [2] })).toEqual(['available']);
    expect(bad(M, { ...exact(M), available: [3, 3, 2, 0] })).toEqual(['available[3]']);
    expect(bad(M, { ...exact(M), available: 3 })).toEqual(['available[0]', 'available[1]', 'available[2]']);
    const claims = structuredClone(solveBanker(M).claims) as number[][];
    claims[1]!.push(0);
    claims.push([0, 0, 0]);
    expect(bad(M, { ...exact(M), claims })).toEqual(['claims[1][3]', 'claims[5]']);
  });
});

// ---- testi ----

test('modulo: id e capitolo', () => {
  expect(banker.id).toBe('banker');
  expect(banker.chapter).toBe(10);
  expect(banker.solve(SAFE)).toEqual(solveBanker(SAFE));
});

describe('steps', () => {
  test('stato safe: chi può, chi no e perché, cosa rientra', () => {
    const t = texts(SAFE);
    expect(t).toContain('a = t − Σloan = 12 − (1 + 4 + 5) = 2');
    expect(t).toContain('P2 (claim 2 ≤ 2)');
    expect(t).toContain('P1 (claim 3 > 2)');
    expect(t).toContain('al netto rientra il suo prestito (loan = 4): a = 2 + 4 = 6');
    expect(t).toContain('safe');
    expect(t).toContain('P2, P1, P3');
  });
  test('stato unsafe: chi resta bloccato, perché nessun ordine aiuta, unsafe non è deadlock', () => {
    const t = texts(UNSAFE);
    expect(t).toContain('P1 (claim 2 > 1)');
    expect(t).toContain('P2 (claim 3 > 1)');
    expect(t).toContain('P3 (claim 2 > 1)');
    expect(t).toContain('qualunque ordine');
    expect(t).toContain('unsafe non significa deadlock');
    expect(t).toContain('nel caso peggiore (tutti chiedono l\'intero claim)');
    expect(t).toContain('non possono finire');
    expect(t).not.toContain('blocca');
  });
  test('richiesta che porta a unsafe: tre controlli e stato simulato', () => {
    const i: BankerSingle = { ...SAFE, request: { proc: 'P3', amount: 1 } };
    const t = texts(i);
    expect(t).toContain('Controllo 1');
    expect(t).toContain('1 ≤ claim 3');
    expect(t).toContain('Controllo 2');
    expect(t).toContain('1 ≤ a = 2');
    expect(t).toContain('Controllo 3');
    expect(t).toContain('negata');
    expect(solveBanker(i).steps.map(s => s.table)).toContainEqual([
      ['Processo', 'max', 'loan', 'claim'],
      ['P1', '4', '1', '3'], ['P2', '6', '4', '2'], ['P3', '8', '6', '2'],
    ]);
  });
  test('richiesta oltre il claim o oltre i disponibili: ci si ferma, senza simulare', () => {
    const over = texts({ ...SAFE, request: { proc: 'P2', amount: 3 } });
    expect(over).toContain('3 > claim 2');
    expect(over).not.toContain('Controllo 2');
    const wait = texts({ ...SAFE, request: { proc: 'P1', amount: 3 } });
    expect(wait).toContain('3 > a = 2');
    expect(wait).toContain('attendere');
    expect(wait).not.toContain('Controllo 3');
  });
  test('multi: vettori, componenti mancanti, richiesta concessa', () => {
    const t = texts({ ...M, request: { proc: 1, vector: [1, 0, 2] } });
    expect(t).toContain('P0 (claim (7, 4, 3) > (3, 3, 2) in A, B, C)');
    expect(t).toContain('(3, 3, 2) + (2, 0, 0) = (5, 3, 2)');
    expect(t).toContain('concessa');
  });
});

// ---- i numeri scritti nei passaggi, contro una simulazione indipendente ----

const VALUE = String.raw`(\d+|\(\d+(?:, \d+)*\))`;
const numbers = (text: string) => text.replace(/[()]/g, '').split(', ').map(Number);
const RELEASE = new RegExp(
  `Disponibili a = ${VALUE}\\. Possono finire ora: .*(?:Tocca a |prendo )(P\\d+)[.,].*`
  + `restituisce max = ${VALUE}\\..*\\(loan = ${VALUE}\\): a = ${VALUE} \\+ ${VALUE} = ${VALUE}\\.$`);
const FINAL = new RegExp(`(?:Con a = ${VALUE},|di nuovo disponibili: a = ${VALUE}\\.)`);

/** Controlla i rilasci di una verifica di sicurezza; restituisce quanti sono. */
function checkRun(v: View, texts: string[]): number {
  const free = [...v.free];
  const left = v.ids.map((_, k) => k);
  let releases = 0;
  for (;;) {
    const k = left.find(x => v.need[x]!.every((n, j) => n <= free[j]!));
    const text = texts.shift()!;
    if (k === undefined) {
      const end = FINAL.exec(text);
      expect(end, text).not.toBeNull();
      expect(numbers((end![1] ?? end![2])!)).toEqual(free);
      return releases;
    }
    const m = RELEASE.exec(text);
    expect(m, text).not.toBeNull();
    const [, before, id, max, loan, sumLeft, sumLoan, after] = m!;
    expect(id).toBe(v.ids[k]);
    expect(numbers(before!)).toEqual(free);
    expect(numbers(sumLeft!)).toEqual(free);
    expect(numbers(loan!)).toEqual(v.held[k]);
    expect(numbers(sumLoan!)).toEqual(v.held[k]);
    expect(numbers(max!)).toEqual(v.held[k]!.map((h, j) => h + v.need[k]![j]!));
    v.held[k]!.forEach((h, j) => { free[j]! += h; });
    expect(numbers(after!)).toEqual(free);
    left.splice(left.indexOf(k), 1);
    releases++;
  }
}

test('i numeri dei passaggi coincidono con una simulazione indipendente', () => {
  let releases = 0;
  let simulated = 0;
  for (const d of [1, 2, 3] as const) for (let seed = 0; seed < 700; seed++) {
    const i = banker.generate(seed, d);
    const v = view(i);
    const all = solveBanker(i).steps.map(s => s.text);
    const isRun = (t: string) => RELEASE.test(t) || FINAL.test(t);
    releases += checkRun(v, all.filter(t => !t.startsWith('Stato simulato.') && isRun(t)));

    const after = all.filter(t => t.startsWith('Stato simulato.'));
    if (after.length === 0) continue;
    simulated++;
    const { k, r } = requestOf(i)!;
    const next: View = {
      ids: v.ids,
      free: v.free.map((f, j) => f - r[j]!),
      held: v.held.map((h, x) => x === k ? h.map((y, j) => y + r[j]!) : h),
      need: v.need.map((n, x) => x === k ? n.map((y, j) => y - r[j]!) : n),
    };
    const shown = new RegExp(`Fingo di concedere: a = ${VALUE} − ${VALUE} = ${VALUE},`).exec(
      all.find(t => t.startsWith('Controllo 3'))!)!;
    expect(shown.slice(1).map(numbers)).toEqual([v.free, r, next.free]);
    releases += checkRun(next, after);
  }
  expect(releases).toBeGreaterThan(3000);
  expect(simulated).toBeGreaterThan(300);
});

test('convention: regole esplicite, dipende solo da modo e presenza della richiesta', () => {
  const single = banker.convention(SAFE).join(' ');
  expect(single).toContain('claim = max − loan');
  expect(single).toContain('a = t − Σloan');
  expect(single).toContain('qualunque sequenza sicura');
  expect(single).toContain('vuota');
  expect(single).not.toContain('richiesta si concede');
  expect(banker.convention(M).join(' ')).toContain('A, B, C');
  expect(single).not.toContain('Lo stato mostrato è safe');
  const withRequest = banker.convention({ ...SAFE, request: { proc: 'P3', amount: 1 } }).join(' ');
  expect(withRequest).toContain('PRIMA della richiesta');
  expect(withRequest).toContain('Lo stato mostrato è safe');
  expect(withRequest).toContain('qualunque sequenza sicura');
  expect(withRequest).not.toContain('vuota');
  expect(withRequest).not.toContain('safe/unsafe');
  for (const d of [1, 2, 3] as const) {
    const seen = new Map<boolean, Set<string>>();
    for (let seed = 0; seed < 100; seed++) {
      const i = banker.generate(seed, d);
      const key = i.request !== undefined;
      seen.set(key, (seen.get(key) ?? new Set()).add(JSON.stringify(banker.convention(i))));
    }
    expect([...seen.values()].map(s => s.size)).toEqual([1, 1]);
  }
});
