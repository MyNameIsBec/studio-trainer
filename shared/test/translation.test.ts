import { describe, expect, test } from 'vitest';
import { solveTranslation, translation } from '../src/index.ts';
import type { Difficulty, TranslationAnswer, TranslationInstance } from '../src/index.ts';

type Paging = Extract<TranslationInstance, { kind: 'paging' }>;
type Segmentation = Extract<TranslationInstance, { kind: 'segmentation' }>;
type SegPaging = Extract<TranslationInstance, { kind: 'segpaging' }>;

const table = (length: number, entries: Record<number, number>): (number | null)[] =>
  Array.from({ length }, (_, k) => entries[k] ?? null);
const example: Paging = { kind: 'paging', pageSize: 1024, addressBits: 16, pageTable: table(64, { 4: 7 }), address: 5000 };
const faulting: Paging = { ...example, pageTable: table(64, { 5: 7 }) };
const segments = [{ base: 0, limit: 100 }, { base: 2000, limit: 500 }];
const seg = (s: number, d: number): Segmentation => ({ kind: 'segmentation', segments, s, d });
const sp = (s: number, p: number, d: number): SegPaging =>
  ({ kind: 'segpaging', pageSize: 256, segments: [{ pageTable: [3, 9] }, { pageTable: [null, 4, 6] }], s, p, d });

const DIFFS: Difficulty[] = [1, 2, 3];
const SEEDS = Array.from({ length: 1500 }, (_, k) => k + 1);
const generated = DIFFS.map(d => SEEDS.map(seed => translation.generate(seed, d)));
const all = generated.flat();
const ofKind = <K extends TranslationInstance['kind']>(xs: TranslationInstance[], kind: K) =>
  xs.filter((i): i is Extract<TranslationInstance, { kind: K }> => i.kind === kind);

const bits = (x: number, width: number) => x.toString(2).padStart(width, '0');
const log2 = (x: number) => x.toString(2).length - 1;

/** Risolutore di controllo: lavora sulle stringhe binarie e sull'elenco degli indirizzi. */
function oracle(i: TranslationInstance): object {
  if (i.kind === 'segmentation') {
    const { base, limit } = i.segments[i.s]!;
    return { real: Array.from({ length: limit }, (_, k) => base + k)[i.d] ?? 'violazione' };
  }
  const o = log2(i.pageSize);
  if (i.kind === 'segpaging') {
    const entries = Object.entries(i.segments[i.s]!.pageTable);
    const found = entries.find(([k]) => Number(k) === i.p);
    if (!found) return { frame: null, real: 'violazione' };
    const frame = found[1];
    return { frame, real: frame === null ? 'page fault' : parseInt(frame.toString(2) + bits(i.d, o), 2) };
  }
  const v = bits(i.address, i.addressBits);
  const p = parseInt(v.slice(0, i.addressBits - o) || '0', 2);
  const tail = v.slice(i.addressBits - o);
  const frame = i.pageTable[p]!;
  return {
    offsetBits: tail.length, pageBits: i.addressBits - tail.length, p, d: parseInt(tail, 2),
    frame, real: frame === null ? 'page fault' : parseInt(frame.toString(2) + tail, 2),
  };
}

const solutionOf = (i: TranslationInstance) => {
  const { steps: _, ...rest } = solveTranslation(i);
  return rest;
};

// ---- esempi del brief ----

test('paginazione: 1024 B, 16 bit, v=5000', () => {
  expect(solveTranslation(example))
    .toMatchObject({ offsetBits: 10, pageBits: 6, p: 4, d: 904, frame: 7, real: 8072 });
});
test('paginazione: page fault', () => {
  expect(solveTranslation(faulting))
    .toMatchObject({ offsetBits: 10, pageBits: 6, p: 4, d: 904, frame: null, real: 'page fault' });
});
test('segmentazione: somma base + d, violazione oltre il limite', () => {
  expect(solveTranslation(seg(1, 120)).real).toBe(2120);
  expect(solveTranslation(seg(1, 600)).real).toBe('violazione');
});
test('segmentazione+paginazione: (0,1,10) con pagine da 256', () => {
  expect(solveTranslation({ kind: 'segpaging', pageSize: 256, segments: [{ pageTable: [3, 9] }], s: 0, p: 1, d: 10 }).real)
    .toBe(2314);
});

// ---- limiti ----

test('segmentazione: d = limite − 1 è valido, d = limite è una violazione', () => {
  expect(solveTranslation(seg(1, 499)).real).toBe(2499);
  expect(solveTranslation(seg(1, 500)).real).toBe('violazione');
  expect(solveTranslation(seg(0, 0)).real).toBe(0);
  expect(solveTranslation(seg(2, 0)).real).toBe('violazione');
});
test('segmentazione+paginazione: page fault, pagina o segmento inesistente', () => {
  expect(solutionOf(sp(1, 0, 3))).toEqual({ frame: null, real: 'page fault' });
  expect(solutionOf(sp(1, 2, 3))).toEqual({ frame: 6, real: 1539 });
  expect(solutionOf(sp(1, 3, 3))).toEqual({ frame: null, real: 'violazione' });
  expect(solutionOf(sp(0, 2, 3))).toEqual({ frame: null, real: 'violazione' });
  expect(solutionOf(sp(2, 0, 3))).toEqual({ frame: null, real: 'violazione' });
});
test('input non validi', () => {
  const bad: TranslationInstance[] = [
    { ...example, pageSize: 1000 }, { ...example, address: 65536 }, { ...example, address: -1 },
    { ...example, address: 1.5 }, { ...example, pageTable: table(32, {}) }, { ...example, addressBits: 9 },
    seg(0, -1), seg(-1, 0), seg(0, NaN), sp(0, 0, 256), sp(0, -1, 0), { ...sp(0, 0, 0), pageSize: 300 },
    { kind: 'x' } as unknown as TranslationInstance,
  ];
  for (const i of bad) expect(() => solveTranslation(i), JSON.stringify(i)).toThrow(RangeError);
});

test('coincide con il risolutore di controllo su tutte le istanze', () => {
  for (const i of all) expect(solutionOf(i)).toEqual(oracle(i));
});

// ---- svolgimento ----

describe('passaggi', () => {
  const text = (i: TranslationInstance) => solveTranslation(i).steps.map(s => s.text).join('\n');

  test('paginazione: bit, divisione, binario, tabella, somma', () => {
    const t = text(example);
    expect(t).toContain('1024 = 2^10');
    expect(t).toContain('16 − 10 = 6');
    expect(t).toContain('5000 div 1024 = 4');
    expect(t).toContain('5000 mod 1024 = 904');
    expect(t).toContain('000100 | 1110001000');
    expect(t).toContain('7 × 1024 + 904 = 8072');
    expect(t).toContain('111 | 1110001000');
    const tables = solveTranslation(example).steps.flatMap(s => s.table ?? []);
    expect(tables).toContainEqual(['4', '7']);
    expect(tables.length).toBeLessThanOrEqual(4);
  });
  test('paginazione, page fault: niente indirizzo fisico', () => {
    const t = text(faulting);
    expect(t).toMatch(/page fault/i);
    expect(t).not.toContain('× 1024 + 904');
  });
  test('segmentazione: controllo prima della somma', () => {
    const steps = solveTranslation(seg(1, 120)).steps.map(s => s.text);
    const check = steps.findIndex(s => s.includes('120 < 500'));
    const sum = steps.findIndex(s => s.includes('2000 + 120 = 2120'));
    expect(check).toBeGreaterThanOrEqual(0);
    expect(sum).toBeGreaterThan(check);
  });
  test('violazione: nessuna somma, e d = limite spiegato', () => {
    const t = text(seg(1, 500));
    expect(t).toContain('500 ≥ 500');
    expect(t).toContain('da 0 a 499');
    expect(t).not.toContain('2000 + 500');
    expect(text(seg(2, 0))).toMatch(/non esiste/);
  });
  test('violazione: vale anche se base + d cade in un altro segmento dello stesso processo', () => {
    const inside: Segmentation = {
      kind: 'segmentation', segments: [{ base: 100, limit: 50 }, { base: 200, limit: 100 }], s: 0, d: 120,
    };
    const t = text(inside);
    expect(t).toContain('potrebbe cadere in un altro segmento o in memoria di altri');
    expect(t).not.toMatch(/memoria non sua/);
  });
  test('segmentazione+paginazione: tabelle di zero o una pagina', () => {
    const of = (pageTable: (number | null)[]) =>
      text({ kind: 'segpaging', pageSize: 256, segments: [{ pageTable }], s: 0, p: 0, d: 0 });
    expect(of([])).not.toContain('da 0 a -1');
    expect(of([])).toMatch(/non ha pagine/);
    expect(of([3])).toMatch(/una sola riga/);
  });
  test('segmentazione+paginazione: i tre esiti', () => {
    expect(text(sp(1, 2, 3))).toContain('6 × 256 + 3 = 1539');
    expect(text(sp(1, 0, 3))).toMatch(/page fault/i);
    const t = text(sp(1, 3, 3));
    expect(t).toContain('3 ≥ 3');
    expect(t).toMatch(/violazione/i);
  });
  test('il risultato compare nell\'ultimo passaggio', () => {
    for (const i of all) {
      const s = solveTranslation(i);
      expect(s.steps.at(-1)!.text).toContain(String(s.real));
    }
  });
});

// ---- grade ----

describe('grade', () => {
  const answerOf = (i: TranslationInstance): TranslationAnswer => solutionOf(i);
  const fieldsOf: Record<TranslationInstance['kind'], string[]> = {
    paging: ['offsetBits', 'pageBits', 'p', 'd', 'frame', 'real'],
    segmentation: ['real'],
    segpaging: ['frame', 'real'],
  };
  const cases = [example, faulting, seg(1, 120), seg(1, 500), sp(1, 2, 3), sp(1, 0, 3), sp(1, 3, 3)];

  test('risposta esatta: stessi campi qualunque sia l\'esito', () => {
    for (const i of cases) {
      const r = translation.grade(i, answerOf(i));
      expect(r.map(f => f.field)).toEqual(fieldsOf[i.kind]);
      expect(r.every(f => f.ok)).toBe(true);
    }
  });
  test('risposte vuote o malformate: tutto errato, senza eccezioni', () => {
    const blank = { offsetBits: '', pageBits: '', p: '', d: '', frame: '', real: '' };
    const nan = { offsetBits: NaN, pageBits: NaN, p: NaN, d: NaN, frame: NaN, real: NaN };
    for (const i of cases)
      for (const a of [{}, null, undefined, 3, 'x', blank, nan, { real: null }]) {
        const r = translation.grade(i, a as unknown as TranslationAnswer);
        expect(r.map(f => f.field)).toEqual(fieldsOf[i.kind]);
        expect(r.filter(f => f.ok)).toEqual([]);
      }
  });
  test('i trattini lunghi valgono «-»', () => {
    for (const dash of ['–', ' − ']) {
      expect(translation.grade(faulting, { frame: dash as unknown as null }).find(f => f.field === 'frame'))
        .toEqual({ field: 'frame', expected: '-', actual: '-', ok: true });
    }
  });
  test('esiti scambiati e stringhe', () => {
    const real = (i: TranslationInstance, x: unknown) =>
      translation.grade(i, { real: x as number }).find(f => f.field === 'real')!;
    expect(real(seg(1, 500), 'Violazione ').ok).toBe(true);
    expect(real(seg(1, 500), 'page fault').ok).toBe(false);
    expect(real(seg(1, 500), 2500).ok).toBe(false);
    expect(real(faulting, 'violazione').ok).toBe(false);
    expect(real(seg(1, 120), '2120').ok).toBe(false);
    expect(translation.grade(faulting, { frame: 0 }).find(f => f.field === 'frame')!.ok).toBe(false);
    expect(translation.grade(faulting, { frame: null }).find(f => f.field === 'frame'))
      .toEqual({ field: 'frame', expected: '-', actual: '-', ok: true });
    expect(translation.grade(example, { frame: null }).find(f => f.field === 'frame')!.ok).toBe(false);
  });
});

test('convention: elenca tutti gli esiti possibili e dipende solo dal tipo', () => {
  const c = (i: TranslationInstance) => translation.convention(i).join(' ');
  expect(c(example)).toBe(c(faulting));
  expect(c(seg(1, 120))).toBe(c(seg(1, 500)));
  expect(c(sp(1, 2, 3))).toBe(c(sp(1, 3, 3)));
  expect(c(example)).toMatch(/page fault/);
  expect(c(example)).toMatch(/non elencate/);
  expect(c(seg(0, 0))).toMatch(/d ≥ limite.*violazione/);
  expect(c(seg(0, 0))).toContain('Indirizzo virtuale (s, d): segmento, spiazzamento');
  expect(c(sp(0, 0, 0))).toMatch(/page fault/);
  expect(c(sp(0, 0, 0))).toMatch(/violazione/);
});

// ---- generatore ----

describe('generate', () => {
  const share = <T>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length / xs.length;
  const between = (x: number, lo = 0.35, hi = 0.65) => {
    expect(x).toBeGreaterThanOrEqual(lo);
    expect(x).toBeLessThanOrEqual(hi);
  };
  const valid = (i: TranslationInstance) => typeof solveTranslation(i).real === 'number';

  test('deterministico, con modulo completo', () => {
    expect(translation.generate(7, 2)).toEqual(translation.generate(7, 2));
    expect(translation.id).toBe('translation');
    expect(translation.chapter).toBe(6);
    expect(translation.solve).toBe(solveTranslation);
  });
  test('tutti i tipi a ogni difficoltà; indirizzo valido nel 35–65% per tipo', () => {
    for (const xs of generated)
      for (const kind of ['paging', 'segmentation', 'segpaging'] as const) {
        const of = ofKind(xs, kind);
        expect(of.length).toBeGreaterThan(SEEDS.length / 5);
        between(share<TranslationInstance>(of, valid));
      }
  });
  test('parametri di paginazione entro i limiti', () => {
    const sizes = new Set<number>(), widths = new Set<number>();
    for (const i of ofKind(all, 'paging')) {
      sizes.add(i.pageSize);
      widths.add(i.addressBits);
      expect([256, 512, 1024, 2048, 4096]).toContain(i.pageSize);
      expect(i.addressBits).toBeGreaterThanOrEqual(12);
      expect(i.addressBits).toBeLessThanOrEqual(20);
      expect(i.pageTable.length).toBe(2 ** i.addressBits / i.pageSize);
      expect(i.pageTable.length).toBeLessThanOrEqual(256);
    }
    expect(sizes.size).toBe(5);
    expect([...widths].sort((a, b) => a - b)).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });
  test('tabella delle pagine mostrabile: poche residenti, quante non dipende dall\'esito', () => {
    for (const i of ofKind(all, 'paging')) {
      const resident = i.pageTable.flatMap((f, p) => f === null ? [] : [{ p, f }]);
      expect(resident).toHaveLength(i.pageTable.length === 8 ? 4 : 6);
      expect(new Set(resident.map(r => r.f)).size).toBe(resident.length);
      const p = Math.floor(i.address / i.pageSize);
      // una vicina di p è sempre residente, che p lo sia o no
      expect(resident.some(r => Math.abs(r.p - p) === 1)).toBe(true);
      expect(resident.find(r => r.p === p)?.f).not.toBe(p);
    }
  });
  test('segmentazione: segmenti disgiunti e d sotto, uguale e sopra il limite', () => {
    const xs = ofKind(all, 'segmentation');
    for (const i of xs) {
      expect(i.segments.length).toBeGreaterThanOrEqual(3);
      expect(i.segments.length).toBeLessThanOrEqual(5);
      const sorted = [...i.segments].sort((a, b) => a.base - b.base);
      expect(sorted[0]!.base).toBeGreaterThan(0);
      sorted.slice(1).forEach((s, k) => expect(s.base).toBeGreaterThanOrEqual(sorted[k]!.base + sorted[k]!.limit));
      expect(i.s).toBeLessThan(i.segments.length);
      expect(i.d).toBeGreaterThanOrEqual(0);
    }
    const gap = (i: Segmentation) => i.d - i.segments[i.s]!.limit;
    between(share(xs, i => gap(i) === -1), 0.1, 0.3);
    between(share(xs, i => gap(i) === 0), 0.1, 0.3);
    between(share(xs, i => gap(i) > 0 && gap(i) <= 10), 0.05, 0.25);
    between(share(xs, i => gap(i) > 10), 0.05, 0.3);
    // spesso una violazione starebbe dentro un altro segmento: bisogna guardare la riga giusta
    between(share(xs.filter(i => gap(i) >= 0), i => i.segments.some(s => i.d < s.limit)), 0.3, 1);
  });
  test('segmentazione+paginazione: validi, page fault e violazioni (anche p = numero di pagine)', () => {
    for (const xs of generated) {
      const of = ofKind(xs, 'segpaging');
      between(share(of, i => solveTranslation(i).real === 'page fault'), 0.15, 0.35);
      between(share(of, i => solveTranslation(i).real === 'violazione'), 0.15, 0.35);
    }
    const xs = ofKind(all, 'segpaging');
    expect(xs.some(i => i.p === i.segments[i.s]!.pageTable.length)).toBe(true);
    expect(xs.some(i => i.p === i.segments[i.s]!.pageTable.length - 1)).toBe(true);
    for (const i of xs) {
      expect(i.d).toBeLessThan(i.pageSize);
      expect(i.s).toBeLessThan(i.segments.length);
      const frames = i.segments.flatMap(s => s.pageTable).filter(f => f !== null);
      expect(new Set(frames).size).toBe(frames.length);
      for (const s of i.segments) expect(s.pageTable.length).toBeLessThanOrEqual(8);
    }
  });
});
