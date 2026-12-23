import { describe, expect, test } from 'vitest';
import { placement, solvePlacement } from '../src/index.ts';
import type { Difficulty, Fit, PlacementAnswer, PlacementInstance } from '../src/index.ts';

const FITS: Fit[] = ['first', 'best', 'worst', 'next'];
const H = [100, 500, 200, 300, 600], Q = [212, 417, 112, 426];
const example = (strategy: Fit): PlacementInstance => ({ strategy, holes: H, requests: Q });
const DIFFS: Difficulty[] = [1, 2, 3];
const SEEDS = Array.from({ length: 600 }, (_, k) => k + 1);
const generated = DIFFS.map(d => SEEDS.map(seed => placement.generate(seed, d)));
const all = generated.flat();

/** Risolutore di controllo, scritto senza guardare quello vero: ordina i candidati. */
function oracle({ strategy, holes, requests }: PlacementInstance) {
  const free = [...holes];
  let pointer = 0;
  const assignments = requests.map(size => {
    const ids = free.map((_, k) => k);
    const order = strategy === 'next' ? [...ids.slice(pointer), ...ids.slice(0, pointer)]
      : strategy === 'best' ? [...ids].sort((a, b) => (free[a]! - size) - (free[b]! - size) || a - b)
      : strategy === 'worst' ? [...ids].sort((a, b) => free[b]! - free[a]! || a - b)
      : ids;
    const chosen = order.find(k => free[k]! >= size);
    if (chosen === undefined) return null;
    free[chosen] = free[chosen]! - size;
    pointer = chosen;
    return chosen;
  });
  return { assignments, holesAfter: free };
}

// ---- esempi del brief ----

test.each([
  ['first', [1, 4, 1, null]], ['best', [3, 1, 2, 4]], ['worst', [4, 1, 4, null]], ['next', [1, 4, 4, null]],
] as const)('%s-fit', (strategy, exp) => {
  expect(solvePlacement(example(strategy)).assignments).toEqual(exp);
});
test('holesAfter best-fit', () => {
  expect(solvePlacement(example('best')).holesAfter).toEqual([100, 83, 88, 88, 174]);
});

// ---- regole ----

test('best e worst: a parità vince l\'indice minore', () => {
  expect(solvePlacement({ strategy: 'best', holes: [500, 300, 300], requests: [200] }).assignments).toEqual([1]);
  expect(solvePlacement({ strategy: 'worst', holes: [300, 500, 500], requests: [200] }).assignments).toEqual([1]);
});
test('next-fit: riparte dal buco dell\'ultima allocazione (incluso) e fa il giro', () => {
  expect(solvePlacement({ strategy: 'next', holes: [100, 100, 300], requests: [200, 100, 100] }).assignments)
    .toEqual([2, 2, 0]);
});
test('next-fit: una richiesta che non entra non sposta il puntatore', () => {
  expect(solvePlacement({ strategy: 'next', holes: [100, 300, 200], requests: [250, 999, 50] }).assignments)
    .toEqual([1, null, 1]);
});
test('una partizione riempita resta al suo indice con dimensione 0', () => {
  const s = solvePlacement({ strategy: 'first', holes: [100, 200], requests: [100, 100] });
  expect(s.assignments).toEqual([0, 1]);
  expect(s.holesAfter).toEqual([0, 100]);
});
test('input non validi', () => {
  for (const bad of [
    { holes: [], requests: [1] }, { holes: [-1], requests: [1] }, { holes: [1.5], requests: [1] },
    { holes: [1], requests: [0] }, { holes: [1], requests: [NaN] },
  ]) expect(() => solvePlacement({ strategy: 'first', ...bad })).toThrow(RangeError);
  expect(() => solvePlacement({ strategy: 'x' as Fit, holes: [1], requests: [1] })).toThrow(RangeError);
});
test('l\'istanza non viene modificata', () => {
  const i = structuredClone(example('next'));
  solvePlacement(i);
  expect(i).toEqual(example('next'));
});

test('coincide con il risolutore di controllo su tutte le istanze, con ogni strategia', () => {
  for (const i of all)
    for (const strategy of FITS) {
      const { assignments, holesAfter } = solvePlacement({ ...i, strategy });
      expect({ assignments, holesAfter }).toEqual(oracle({ ...i, strategy }));
    }
});

// ---- svolgimento ----

describe('passaggi', () => {
  const texts = (i: PlacementInstance) => solvePlacement(i).steps.map(s => s.text);

  test('una per richiesta più il riepilogo, con buco scelto e avanzo', () => {
    const t = texts(example('best'));
    expect(t).toHaveLength(Q.length + 1);
    expect(t[0]).toMatch(/212/);
    expect(t[0]).toMatch(/1 \(500\), 3 \(300\), 4 \(600\)/);
    expect(t[0]).toMatch(/buco 3/);
    expect(t[0]).toMatch(/300 − 212 = 88/);
  });
  test('next-fit dice da dove parte la ricerca, anche dopo un fallimento', () => {
    const t = texts({ strategy: 'next', holes: [100, 300, 200], requests: [250, 999, 50] });
    expect(t[0]).toMatch(/parte dal buco 0/);
    expect(t[1]).toMatch(/parte dal buco 1/);
    expect(t[1]).toMatch(/non si sposta/);
    expect(t[2]).toMatch(/parte dal buco 1/);
    expect(t[0]).toContain('il buco 0, esaminato prima, non basta');
  });
  test('richiesta che non entra ma con spazio totale sufficiente: frammentazione esterna', () => {
    expect(texts(example('first'))[3]).toMatch(/nessun buco.*frammentazione esterna/i);
    expect(texts({ strategy: 'first', holes: [10], requests: [20] })[0]).not.toMatch(/frammentazione/i);
  });
  test('parità dichiarata', () => {
    expect(texts({ strategy: 'best', holes: [500, 300, 300], requests: [200] })[0]).toMatch(/parità.*indice minore/i);
    expect(texts({ strategy: 'worst', holes: [500, 500], requests: [200] })[0]).toMatch(/parità.*indice minore/i);
    expect(texts(example('best'))[0]).not.toMatch(/parità/i);
  });
  test('next-fit: l\'ultimo buco usato può essere pieno, e allora non si dice che ha spazio', () => {
    const full = texts({ strategy: 'next', holes: [100, 300], requests: [100, 50] })[1]!;
    expect(full).toContain('ora ha dimensione 0, quindi si passa oltre');
    expect(full).not.toMatch(/ancora spazio/);
    const notFull = texts({ strategy: 'next', holes: [300, 100], requests: [100, 50] })[1]!;
    expect(notFull).toContain('ora ha dimensione 200');
    expect(notFull).not.toMatch(/si passa oltre/);
  });
  test('next-fit: il giro è dichiarato solo quando avviene', () => {
    const t = texts({ strategy: 'next', holes: [300, 500], requests: [400, 50] });
    expect(t[0]).not.toMatch(/riprende dal buco 0/);
    expect(t[1]).not.toMatch(/riprende dal buco 0/);
    expect(texts({ strategy: 'next', holes: [300, 500], requests: [500, 200] })[1]).toMatch(/riprende dal buco 0/);
  });
  test('worst-fit: se il buco si riempie non si parla di avanzo utile', () => {
    const zero = texts({ strategy: 'worst', holes: [200, 100], requests: [200] })[0]!;
    expect(zero).toContain('200 − 200 = 0');
    expect(zero).not.toMatch(/utilizzabile|più grande possibile|avanzo maggiore/);
    expect(texts({ strategy: 'worst', holes: [300], requests: [200] })[0]).toMatch(/l\'avanzo è il più grande possibile/);
  });
  test('first-fit: nessun riferimento a buchi «più avanti» che possono non esserci', () => {
    expect(texts({ strategy: 'first', holes: [100, 300], requests: [200] })[0]).not.toMatch(/più avanti/);
  });
  test('le tabelle riportano i buchi di quel momento', () => {
    const s = solvePlacement(example('best'));
    expect(s.steps[1]!.table!.slice(1).map(r => r[1])).toEqual(['100', '500', '200', '88', '600']);
    expect(s.steps.at(-1)!.table!.slice(1).map(r => r[2])).toEqual(s.holesAfter.map(String));
  });
});

// ---- grade ----

describe('grade', () => {
  const i = example('first');
  const exact = (): PlacementAnswer => {
    const { assignments, holesAfter } = solvePlacement(i);
    return { assignments: [...assignments], holesAfter: [...holesAfter] };
  };
  const bad = (a: PlacementAnswer) => placement.grade(i, a).filter(f => !f.ok).map(f => f.field);
  const fields = [
    ...Q.map((_, k) => `assignments[${k}]`), ...H.map((_, k) => `holesAfter[${k}]`),
  ];

  test('risposta esatta: tutti i campi', () => {
    const r = placement.grade(i, exact());
    expect(r.map(f => f.field)).toEqual(fields);
    expect(r.every(f => f.ok)).toBe(true);
    expect(r[3]).toEqual({ field: 'assignments[3]', expected: '-', actual: '-', ok: true });
  });
  test('risposte vuote o malformate: tutto errato, senza eccezioni', () => {
    for (const a of [
      {}, null, undefined, 3, 'x', { assignments: 'x', holesAfter: {} },
      { assignments: ['', '', '', ''], holesAfter: ['', '', '', '', ''] },
      { assignments: [NaN, NaN, NaN, NaN], holesAfter: [NaN, NaN, NaN, NaN, NaN] },
      { assignments: [undefined, undefined, undefined, undefined] },
    ]) {
      const r = placement.grade(i, a as PlacementAnswer);
      expect(r.map(f => f.field)).toEqual(fields);
      expect(r.filter(f => f.ok)).toEqual([]);
    }
  });
  test('un valore sbagliato, null al posto di un buco, "0" come stringa', () => {
    const a = exact();
    a.assignments![0] = null;
    a.holesAfter![2] = '200' as unknown as number;
    expect(bad(a)).toEqual(['assignments[0]', 'holesAfter[2]']);
  });
  test('«-» vale come null; dove serve un buco è errato', () => {
    const a = exact();
    a.assignments![3] = ' - ' as unknown as null;
    expect(bad(a)).toEqual([]);
    a.assignments![0] = '-' as unknown as null;
    expect(placement.grade(i, a).find(f => !f.ok))
      .toEqual({ field: 'assignments[0]', expected: '1', actual: '-', ok: false });
  });
  test('un elemento in più non convertibile in stringa non fa lanciare', () => {
    const a = exact();
    a.holesAfter!.push({ toString: null, valueOf: null } as unknown as number);
    expect(bad(a)).toEqual(['holesAfter[5]']);
  });
  test('actual riporta ciò che è stato scritto; i trattini lunghi valgono «-»', () => {
    for (const dash of ['–', ' − ']) {
      const a = exact();
      a.assignments![3] = dash as unknown as null;
      expect(bad(a)).toEqual([]);
      expect(placement.grade(i, a)[3]!.actual).toBe('-');
    }
    const a = exact();
    a.assignments![0] = ' due ' as unknown as number;
    a.holesAfter![0] = '100' as unknown as number;
    a.holesAfter![1] = null as unknown as number;
    expect(placement.grade(i, a).filter(f => !f.ok).map(f => f.actual)).toEqual(['due', '100', '-']);
  });
  test('elementi in più non passano', () => {
    const a = exact();
    a.assignments!.push(0);
    a.holesAfter!.push(0);
    expect(bad(a)).toEqual(['assignments[4]', 'holesAfter[5]']);
  });
});

test('convention: dichiara le regole e non dipende dall\'esito', () => {
  for (const strategy of FITS) {
    const c = placement.convention(example(strategy)).join(' ');
    expect(c).toMatch(/da 0/);
    expect(c).toMatch(/«-»/);
    expect(c).toBe(placement.convention({ strategy, holes: [999], requests: [1] }).join(' '));
  }
  expect(placement.convention(example('next')).join(' ')).toMatch(/ultima allocazione \(incluso\)/);
  expect(placement.convention(example('best')).join(' ')).toMatch(/indice minore/);
});

// ---- generatore ----

describe('generate', () => {
  const results = (i: PlacementInstance) => FITS.map(strategy => JSON.stringify(oracle({ ...i, strategy }).assignments));
  const rate = (xs: PlacementInstance[], f: (i: PlacementInstance) => boolean) => xs.filter(f).length / xs.length;
  const someUnfit = (i: PlacementInstance) => oracle(i).assignments.includes(null);
  const between = (x: number) => {
    expect(x).toBeGreaterThanOrEqual(0.35);
    expect(x).toBeLessThanOrEqual(0.65);
  };

  test('deterministico, con modulo completo', () => {
    expect(placement.generate(7, 2)).toEqual(placement.generate(7, 2));
    expect(placement.id).toBe('placement');
    expect(placement.chapter).toBe(5);
    expect(placement.solve).toBe(solvePlacement);
  });
  test('4–6 buchi e 3–5 richieste intere positive', () => {
    for (const i of all) {
      expect(FITS).toContain(i.strategy);
      expect(i.holes.length).toBeGreaterThanOrEqual(4);
      expect(i.holes.length).toBeLessThanOrEqual(6);
      expect(i.requests.length).toBeGreaterThanOrEqual(3);
      expect(i.requests.length).toBeLessThanOrEqual(5);
      for (const x of [...i.holes, ...i.requests]) expect(Number.isInteger(x) && x > 0).toBe(true);
    }
  });
  test('la strategia estratta dà un risultato diverso dalle altre tre; almeno tre risultati distinti', () => {
    for (const i of all) {
      const r = results(i);
      const own = r[FITS.indexOf(i.strategy)];
      expect(r.filter(x => x === own)).toHaveLength(1);
      expect(new Set(r).size).toBeGreaterThanOrEqual(3);
    }
    expect(rate(all, i => new Set(results(i)).size === 4)).toBeGreaterThan(0.5);
  });
  test('almeno due richieste entrano', () => {
    for (const i of all) expect(oracle(i).assignments.filter(a => a !== null).length).toBeGreaterThanOrEqual(2);
  });
  test('qualche richiesta non entra nel 35–65% dei casi, per difficoltà e per strategia', () => {
    for (const xs of generated) {
      between(rate(xs, someUnfit));
      for (const strategy of FITS) between(rate(xs.filter(i => i.strategy === strategy), someUnfit));
    }
  });
  test('next-fit: la ricerca fa il giro in circa il 40% dei casi, a ogni difficoltà', () => {
    // il giro: un'allocazione in un buco che precede quello dell'allocazione prima
    const wraps = (i: PlacementInstance) => {
      let last = 0;
      return oracle(i).assignments.some(k => {
        if (k === null) return false;
        const back = k < last;
        last = k;
        return back;
      });
    };
    for (const xs of generated) {
      const next = xs.filter(i => i.strategy === 'next');
      const share = rate(next, wraps);
      expect(share).toBeGreaterThanOrEqual(0.33);
      expect(share).toBeLessThanOrEqual(0.47);
      // con e senza giro, entrambi gli esiti
      for (const x of [next.filter(wraps), next.filter(i => !wraps(i))]) between(rate(x, someUnfit));
    }
  });
  test('casi limite presenti: rifiuto prima dell\'ultima richiesta, buco riempito, parità', () => {
    expect(all.some(i => oracle(i).assignments.slice(0, -1).includes(null))).toBe(true);
    expect(all.some(i => oracle(i).holesAfter.includes(0))).toBe(true);
    for (const strategy of ['best', 'worst'] as const)
      expect(all.some(i => i.strategy === strategy
        && solvePlacement(i).steps.some(s => /parità/i.test(s.text)))).toBe(true);
  });
});
