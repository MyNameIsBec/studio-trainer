import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkPart, DEFAULT_TOL, expectedText, readUnit, type CalcExercise, type CalcInstance } from '@so/shared';
import { FISICA } from '../../src/calc/fisica/index.ts';
import { distinct, instanceFrom, num, qty } from '../../src/calc/fisica/lib.ts';
import { createCalcModule } from '../../src/calc/module.ts';
import { loadConfig } from '../../src/config.ts';
import { chains, data, evaluate } from './tex.ts';

/** I risultati scritti nelle note (`nota`) o, dove la nota sbaglia, ricalcolati a mano (vedi content/fisica/ERRATA.md). */
const EXPECTED: Record<string, Record<string, number>> = {
  'nube-temporalesca': { F: -3.6e6 },
  // la nota scrive 133 a destra, 22,5 a sinistra, 111 a sinistra: q1 e q2 si respingono, non si attraggono
  'tre-cariche-allineate': { F1: 43.1 - 89.9, F2: 89.9 + 67.4, F3: -(43.1 + 67.4) },
  'campo-bilancia-peso': { Ea: -5.58e-11, Eb: 1.02e-7 },
  'protone-accelerato': { a: 6.13e10, t: 1.96e-5, d: 11.7, K: 7.52 },
  'piastre-parallele': { E: 1.13e5, F: 1.8e-14, W: 4.38e-17 },
  // -3,85e-7 J: la nota aggiunge «= -385 µJ», ma sono nJ
  'potenziale-due-cariche': { V: 103, U: -385 },
  'sfera-e-guscio': { Ea: 0, Eb: 7.99e7, Ec: 0, Ed: 7.34e6 },
  'anello-carico': { Ea: 6.64e6, Eb: 2.41e7, Ec: 6.39e6, Ed: 6.64e5 },
  'flusso-superficie-piana': { perp: 1.98e6, par: 0 },
  'carica-in-un-cubo': { faccia: 3.2e6, totale: 1.92e7 },
  'piano-carico': { E: 5.08e5 },
  'filamento-e-cilindro': { E: 5.14e4, flusso: 645 },
  'sfera-isolante': { Ea: 0, Eb: 3.65e5, Ec: 1.46e6, Ed: 6.49e5 },
  'energia-condensatore': { U1: 216, U2: 54 },
  'inserimento-dielettrico': { kappa: 3.4 },
  // sorgenti magnetiche
  'campo-filo-rettilineo': { B: 1.6 },
  'campo-elettrone-in-orbita': { B: 12.5 },
  'campo-nullo-due-fili': { y: -42, F: -3.47e-2, E: -1.73e4 },
  'forza-tra-fili': { I2: -8, F: 4e-4 },
  'toroide-tokamak': { Bint: 3.6, Best: 1.94 },
  'corrente-nel-solenoide': { I: 31.8 },
  'flusso-del-solenoide': { disco: 7.4, corona: 2.27 },
  'anello-carico-rotante': { B: 143 },
  // induzione; dove la nota dà una formula nel tempo, l'ampiezza e il valore a un istante calcolato a mano
  'spira-campo-variabile': { fem: 2.26 },
  'bobina-nel-solenoide': { fem0: -64, fem1: -30.2 },
  // v × B punta a ovest, poi a nord: la nota scrive «est» e poi «alto e basso»
  'fem-ali-aereo': { prima: 1.18, dopo: 1.18 },
  'sbarra-su-binari': { v: 0.729 },
  'generatore-omopolare': { omega: 347, giri: 3.32e3 },
  'alternatore-spira-quadrata': { flusso: 8, fem: 3.02, I: 3.02, P: 9.1, tau: 2.41e-2 },
  'inversione-del-campo': { I: 8.8 },
  'pickup-chitarra': { max: 7.22, ora: -5.72 },
  // induttanza e onde
  'fem-autoindotta': { max: 7.54, ora: -6.37 },
  'induttanza-solenoide': { B: 0.188, Phi: 0.0333, L: 0.375 },
  'energia-induttore-rl': { Umax: 18, U: 7.19 },
  'induttanza-mutua': { M: 80 },
  'circuito-lc': { V: 20 },
  'corrente-di-spostamento': { max: 4.52, ora: 3.82 },
  'laser-industriale': { B: 2.33, I: 650, P: 510 },
  'pressione-di-radiazione': { p: 53.1 },
};

/** Ordini di grandezza (nell'unità della parte) che restano credibili per ogni esercizio. */
const PLAUSIBLE: Record<string, [min: number, max: number]> = {
  'nube-temporalesca': [1e4, 1e8], 'tre-cariche-allineate': [0.1, 5e3], 'campo-bilancia-peso': [1e-13, 1e6],
  'protone-accelerato': [1e-6, 1e12], 'piastre-parallele': [1e-19, 1e6], 'potenziale-due-cariche': [1, 1e4],
  'sfera-e-guscio': [1e5, 1e9], 'anello-carico': [1e4, 1e9], 'flusso-superficie-piana': [1e4, 1e7], 'carica-in-un-cubo': [1e5, 1e9],
  'piano-carico': [1e4, 1e7], 'filamento-e-cilindro': [50, 1e7], 'sfera-isolante': [1e4, 1e8], 'energia-condensatore': [1, 1e5],
  'inserimento-dielettrico': [1.8, 8],
  'campo-filo-rettilineo': [0.1, 400], 'campo-elettrone-in-orbita': [0.1, 500], 'campo-nullo-due-fili': [1e-6, 1e6],
  'forza-tra-fili': [1e-5, 60], 'toroide-tokamak': [0.05, 12], 'corrente-nel-solenoide': [10, 5e3],
  'flusso-del-solenoide': [1e-3, 200], 'anello-carico-rotante': [1, 1e5],
  'spira-campo-variabile': [0.01, 300], 'bobina-nel-solenoide': [1e-3, 1e4], 'fem-ali-aereo': [1, 1e3], 'sbarra-su-binari': [0.1, 15],
  'generatore-omopolare': [30, 1.45e4], 'alternatore-spira-quadrata': [1e-6, 2e3], 'inversione-del-campo': [5e-4, 20], 'pickup-chitarra': [0.01, 1e3],
  'fem-autoindotta': [0.05, 300], 'induttanza-solenoide': [5e-4, 10], 'energia-induttore-rl': [0.01, 1100], 'induttanza-mutua': [1, 500],
  'circuito-lc': [1, 400], 'corrente-di-spostamento': [0.03, 20], 'laser-industriale': [0.3, 2e4], 'pressione-di-radiazione': [0.05, 3e4],
};

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

test('39 esercizi, ognuno con il suo risultato atteso', () => {
  expect(FISICA).toHaveLength(39);
  expect(FISICA.map((e) => e.id).sort()).toEqual(Object.keys(EXPECTED).sort());
  expect(() => createCalcModule(FISICA)).not.toThrow();
});

describe.each(FISICA.map((e) => [e.id, e] as const))('%s', (id, exercise) => {
  test('seme 0: i risultati della nota, o quelli ricalcolati', () => {
    const { parts } = exercise.instance(0);
    expect(parts.map((p) => p.id)).toEqual(Object.keys(EXPECTED[id]!));
    for (const p of parts) {
      const expected = EXPECTED[id]![p.id]!;
      expect(Math.abs(p.value - expected), `${p.id}: ${p.value} e ${expected}`).toBeLessThanOrEqual(0.02 * Math.abs(expected));
    }
  });

  test('200 semi: valori sensati, errori tipici distinguibili, istanza serializzabile', () => {
    const [min, max] = PLAUSIBLE[id]!;
    for (const seed of [0, ...SEEDS]) {
      const instance = exercise.instance(seed);
      expect(exercise.instance(seed)).toEqual(instance);
      expect(JSON.parse(JSON.stringify(instance))).toEqual(instance);
      for (const p of instance.parts) {
        const where = `seme ${seed}, ${p.id}`;
        const tol = p.tol ?? DEFAULT_TOL;
        expect(Number.isFinite(p.value), where).toBe(true);
        expect(readUnit(p.unit), where).toHaveLength(1);
        const wrong = p.wrong ?? [];
        if (p.value === 0) expect(wrong.some((w) => w.value !== 0), `${where}: a zero serve una scala`).toBe(true);
        else {
          expect(Math.abs(p.value), where).toBeGreaterThanOrEqual(min);
          expect(Math.abs(p.value), where).toBeLessThanOrEqual(max);
        }
        const scale = p.value === 0 ? Math.max(...wrong.map((w) => Math.abs(w.value))) : Math.abs(p.value);
        for (const w of wrong) {
          expect(Number.isFinite(w.value), where).toBe(true);
          expect(Math.abs(w.value - p.value), `${where}: ${w.message}`).toBeGreaterThan(2 * tol * scale);
        }
        // il valore atteso, scritto come lo mostra l'app, è una risposta giusta
        expect(checkPart(p, expectedText(p)).state, where).toBe('giusta');
        // in notazione scientifica: «123.456» si potrebbe leggere centoventitremila
        for (const w of wrong) expect(checkPart(p, `${w.value.toExponential(6)} ${p.unit}`).state, where).toBe('sbagliata');
      }
    }
  });

  test('chi rifà i conti con i numeri mostrati nei passaggi è accettato', () => {
    // gli ultimi quattro davano somme quasi nulle nelle tre cariche
    for (const seed of [0, ...Array.from({ length: 1000 }, (_, i) => i + 1), 1668, 2436, 4730, 12966]) {
      const { steps, parts } = exercise.instance(seed);
      const all = steps.flatMap(chains);
      for (const p of parts.filter((x) => x.value !== 0)) {
        const sign = Math.sign(p.value);
        const [target] = readUnit(p.unit);
        const mine = all.filter((c) => {
          const [u] = readUnit(c.unit);
          return u && u.dim.every((d, i) => d === target!.dim[i])
            && Math.abs(Math.abs(c.result) * u.factor / target!.factor / Math.abs(p.value) - 1) < 0.006;
        });
        const sums = mine.flatMap((c) => c.sums.map((x) => `${(sign * Math.abs(x.value)).toExponential(8)} ${x.unit}`));
        expect(sums.length, `seme ${seed}, ${p.id}: nessun passaggio mostra il conto`).toBeGreaterThan(0);
        for (const x of sums) expect(checkPart(p, x).state, `seme ${seed}, ${p.id}: ${x}, atteso ${p.value}`).toBe('giusta');
      }
    }
  });

  test('semi diversi, dati diversi', () => {
    const texts = new Set(SEEDS.map((s) => exercise.instance(s).text));
    expect(texts.size).toBeGreaterThan(100);
  });

  test('nel testo e nei passaggi non resta niente di non risolto', () => {
    for (const seed of [0, ...SEEDS.slice(0, 40)]) {
      const { text, steps, parts } = exercise.instance(seed);
      for (const s of [text, ...steps, ...parts.map((p) => p.label)]) expect(s, `seme ${seed}`).not.toMatch(/NaN|undefined|Infinity|\$\{|\d\.\d/);
    }
  });

  test('la vista non contiene legge giusta, passaggi, valori o errori tipici', () => {
    const module = createCalcModule([exercise]);
    for (const seed of [0, 1, 2]) {
      const instance = exercise.instance(seed);
      const view = module.view(id, seed)!;
      const json = JSON.stringify(view);
      expect(Object.keys(view).sort()).toEqual(['chapter', 'id', 'law', 'parts', ...(exercise.richiamo ? ['richiamo'] : []), 'seed', 'study', 'text', 'title']);
      expect(Object.keys(view.law!).sort()).toEqual(['options', 'question']);
      for (const p of view.parts) expect(Object.keys(p).sort()).toEqual(['id', 'label', 'needsUnit']);
      const hidden = [...exercise.law!.why, ...instance.steps, ...instance.parts.flatMap((p) => (p.wrong ?? []).map((w) => w.message))];
      for (const s of hidden) expect(json).not.toContain(JSON.stringify(s).slice(1, -1));
      for (const p of instance.parts) if (p.value !== 0) expect(json).not.toContain(num(p.value).replaceAll('\\', '\\\\'));
    }
  });
});

test('dove il campo è nullo, il valore di un altro punto non passa per zero', () => {
  const [inside] = FISICA.find((e) => e.id === 'sfera-e-guscio')!.instance(0).parts;
  expect(checkPart(inside!, '7,34e6 N/C').state).toBe('sbagliata');
  expect(checkPart(inside!, '0').state).toBe('giusta');
});

const VAULT = path.join(loadConfig({}).vaultDir, 'Fisica II');
test.skipIf(!fs.existsSync(VAULT))('le sezioni citate esistono nella teoria, e la nota di partenza anche', () => {
  const dir = VAULT;
  const files = fs.readdirSync(dir);
  const theory = (chapter: string) => fs.readFileSync(path.join(dir, files.find((f) => f.startsWith(`${chapter.padStart(2, '0')} - `))!), 'utf8');
  for (const e of FISICA) {
    expect(e.study.length, e.id).toBeGreaterThan(0);
    expect(e.study[0]!.split('.')[0], e.id).toBe(String(e.chapter));
    for (const ref of e.study) {
      const [chapter, section] = ref.split('.') as [string, string];
      expect(theory(chapter), `${e.id}: ${ref}`).toMatch(new RegExp(`^## ${section}\\. `, 'm'));
    }
    const note = fs.readFileSync(path.join(dir, `${e.source.note}.md`), 'utf8');
    expect(note, e.id).toMatch(new RegExp(`^## ${e.source.section} `, 'm'));
  }
});

describe('attrezzi', () => {
  test('numeri e unità in LaTeX', () => {
    expect([0, 40, 3.6e6, -5.58e-11, 0.03, 999.9].map((v) => num(v)))
      .toEqual(['0', '40{,}0', '3{,}60\\times 10^{6}', '-5{,}58\\times 10^{-11}', '0{,}0300', '1{,}00\\times 10^{3}']);
    expect(qty(2, 'N·m²/C')).toBe('2{,}00\\,\\mathrm{N\\cdot m^2/C}');
  });

  const instance = (wrong: number): CalcInstance => ({ text: '', steps: [], parts: [{ id: 'x', label: '', value: 100, unit: '', wrong: [{ value: wrong, message: '' }] }] });
  test('si ripesca finché un errore tipico è vicino al valore giusto', () => {
    const make = instanceFrom({ original: 0, draw: (r) => r.pick([103, 150]), solve: instance });
    for (let seed = 1; seed < 50; seed++) expect(make(seed).parts[0]!.wrong![0]!.value).toBe(150);
  });
  test('vincoli impossibili: errore, non un ciclo infinito', () => {
    const make: CalcExercise['instance'] = instanceFrom({ original: 0, draw: () => 101, solve: instance });
    expect(() => make(1)).toThrow(/seme 1/);
  });
  test('distinct toglie solo gli errori indistinguibili', () => {
    expect(distinct(100, [{ value: 101, message: 'a' }, { value: 120, message: 'b' }]).map((w) => w.message)).toEqual(['b']);
  });
});

const byId = (id: string) => FISICA.find((e) => e.id === id)!;
/** Il messaggio per la risposta `value`, scritta con tre cifre nell'unità della parte. */
const said = (instance: CalcInstance, part: string, value: number): string => {
  const p = instance.parts.find((x) => x.id === part)!;
  return checkPart(p, `${value.toExponential(4)} ${p.unit}`).message;
};
/** Il primo seme la cui istanza soddisfa la condizione. */
const seedWhere = (id: string, ok: (i: CalcInstance) => boolean): CalcInstance => {
  for (let seed = 1; seed < 20000; seed++) {
    const i = byId(id).instance(seed);
    if (ok(i)) return i;
  }
  throw new Error(`${id}: nessun seme adatto`);
};

test('anello visto da lontano: il campo di una carica puntiforme è accettato', () => {
  for (let seed = 0; seed <= 2000; seed++) {
    const i = byId('anello-carico').instance(seed);
    const q = data(i)[1]!;
    const far = i.parts[3]!;
    const x = evaluate(/x = (.+?)\\,/.exec(far.label)![1]!)!;
    expect(checkPart(far, `${(8.99e9 * q * 1e-6 / (x * 1e-2) ** 2).toExponential(6)} N/C`).state, `seme ${seed}, x = ${x}`).toBe('giusta');
  }
});

describe('errori che portano allo stesso valore: il messaggio li nomina tutti', () => {
  test('condensatore, tensione dimezzata', () => {
    const m = said(byId('energia-condensatore').instance(0), 'U2', 108);
    expect(m).toMatch(/fattore ½/);
    expect(m).toMatch(/non è proporzionale alla tensione/);
  });
  test('sfera isolante, r = 2R', () => {
    const i = seedWhere('sfera-isolante', ({ parts }) => Math.abs(parts[2]!.value / parts[3]!.value - 4) < 1e-9);
    const m = said(i, 'Ed', i.parts[2]!.value);
    expect(m).toMatch(/dal centro, non dalla superficie/);
    expect(m).toMatch(/campo sulla superficie/);
  });
  test('nube, distanza di 1 km', () => {
    const i = seedWhere('nube-temporalesca', (x) => data(x)[2] === 1);
    const m = said(i, 'F', i.parts[0]!.value * 1e3);
    expect(m).toMatch(/non per il suo quadrato/);
    expect(m).toMatch(/elevata al quadrato insieme/);
  });
  test('due cariche a mezzo metro', () => {
    const i = seedWhere('potenziale-due-cariche', (x) => data(x)[2] === 50);
    const m = said(i, 'U', i.parts[1]!.value * 2);
    expect(m).toMatch(/Fattore 2/);
    expect(m).toMatch(/quadrato della distanza/);
  });
  test('guscio con carica opposta al totale: segno, o solo il guscio', () => {
    const m = said(byId('sfera-e-guscio').instance(0), 'Ed', -7.339e6);
    expect(m).toMatch(/segno|verso/);
    expect(m).toMatch(/anche quella della sfera interna/);
  });
});

test('sfera e guscio: il campo con il verso sbagliato si riconosce', () => {
  const i = seedWhere('sfera-e-guscio', () => true);
  for (const id of ['Eb', 'Ed']) {
    const p = i.parts.find((x) => x.id === id)!;
    expect(p.wrong!.some((w) => w.value === -p.value), id).toBe(true);
    expect(said(i, id, -p.value)).toMatch(/verso/);
  }
});

test('tre cariche a distanze uguali: nessuna è «la vicina» di quella in mezzo', () => {
  const i = seedWhere('tre-cariche-allineate', (x) => data(x)[3] === data(x)[4]);
  const messages = i.parts[1]!.wrong!.map((w) => w.message).join(' ');
  expect(messages).not.toMatch(/vicina/);
  expect(messages).toMatch(/solo una delle due/);
});

test('due cariche: il punto medio si scrive in metri senza arrotondare', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const cm = data(byId('potenziale-due-cariche').instance(seed))[2]!;
    expect(Number((cm / 2).toPrecision(3)), `seme ${seed}`).toBe(cm / 2);
  }
});

test('la legge giusta non è sempre allo stesso posto', () => {
  const at = [0, 1, 2, 3].map((n) => FISICA.filter((e) => e.law!.correct === n).length);
  expect(Math.min(...at)).toBeGreaterThan(0);
  expect(Math.max(...at)).toBeLessThanOrEqual(FISICA.length / 2);
});

test('la spiegazione della legge non anticipa le risposte nulle di sfera e guscio', () => {
  expect(byId('sfera-e-guscio').law!.why.join(' ')).not.toMatch(/nullo/);
});
