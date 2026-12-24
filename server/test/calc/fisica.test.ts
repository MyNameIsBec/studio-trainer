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
  'corrente-orbitale': { I: 1.05 },
  // (a) e (b) sono della nota; (c) dà un numero alla sua domanda «che cosa succede se n è più grande»
  'velocita-di-deriva': { J: 7.54e5, v: 5.54e-5, v2: 5.54e-5 / 2 },
  'resistivita-metallo': { R: 0.253, rho: 1.59e-8 },
  'temperatura-filamento': { T: 1.44e3 },
  'torcia-resistenza-interna': { R: 4.59, f: 8.16 },
  'kirchhoff-due-maglie': { I1: 11, I2: 9.13, I3: -1.87 },
  'carica-condensatore-rc': { tau: 2, Qmax: 180, q: 114 },
  'resistenza-da-carica-rc': { R: 587 },
  'angolo-velocita-campo': { theta: 48.9 },
  // la nota dà i moduli; con gli assi della traccia la forza è entrante
  'forza-e-accelerazione-magnetica': { F: -1.25e-13, a: 7.5e13 },
  'campo-da-accelerazione': { B: -20.9 },
  // la nota lascia r_p in simboli: qui vale 10 cm
  'orbite-stessa-tensione': { r1: 10 * Math.SQRT2, r2: 10 * Math.SQRT2 },
  'giri-nel-ciclotrone': { N: 1.56e5 },
  'filo-sospeso': { B: 0.245 },
  'coppia-massima-bobina': { tau: 4.91e-3 },
  'coppia-bobina-rettangolare': { phi: 60, tau: 9.98 },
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
  'corrente-orbitale': [0.01, 5], 'velocita-di-deriva': [1e-7, 1e7], 'resistivita-metallo': [1e-8, 100], 'temperatura-filamento': [970, 2800],
  'torcia-resistenza-interna': [2, 40], 'kirchhoff-due-maglie': [0.3, 200], 'carica-condensatore-rc': [0.04, 2200], 'resistenza-da-carica-rc': [4, 7e4],
  'angolo-velocita-campo': [29, 66], 'forza-e-accelerazione-magnetica': [1e-15, 2e18], 'campo-da-accelerazione': [9, 610],
  'orbite-stessa-tensione': [2, 110], 'giri-nel-ciclotrone': [200, 3e5], 'filo-sospeso': [1e-3, 1], 'coppia-massima-bobina': [1e-6, 30],
  'coppia-bobina-rettangolare': [0.005, 90],
  'campo-filo-rettilineo': [0.1, 400], 'campo-elettrone-in-orbita': [0.1, 500], 'campo-nullo-due-fili': [1e-6, 1e6],
  'forza-tra-fili': [1e-5, 60], 'toroide-tokamak': [0.05, 12], 'corrente-nel-solenoide': [10, 5e3],
  'flusso-del-solenoide': [1e-3, 200], 'anello-carico-rotante': [1, 1e5],
  'spira-campo-variabile': [0.01, 300], 'bobina-nel-solenoide': [1e-3, 1e4], 'fem-ali-aereo': [1, 1e3], 'sbarra-su-binari': [0.1, 15],
  'generatore-omopolare': [30, 1.45e4], 'alternatore-spira-quadrata': [1e-6, 2e3], 'inversione-del-campo': [5e-4, 20], 'pickup-chitarra': [0.01, 1e3],
  'fem-autoindotta': [0.05, 300], 'induttanza-solenoide': [5e-4, 10], 'energia-induttore-rl': [0.01, 1100], 'induttanza-mutua': [1, 500],
  'circuito-lc': [1, 400], 'corrente-di-spostamento': [0.03, 20], 'laser-industriale': [0.3, 2e4], 'pressione-di-radiazione': [0.05, 3e4],
};

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

test('55 esercizi, ognuno con il suo risultato atteso', () => {
  expect(FISICA).toHaveLength(55);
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

describe('corrente e forze magnetiche: i risultati soddisfano le leggi scritte con i dati della traccia', () => {
  const each = (id: string, check: (i: CalcInstance, value: (part: string) => number, where: string) => void) => {
    for (let seed = 0; seed <= 500; seed++) {
      const i = byId(id).instance(seed);
      check(i, (part) => i.parts.find((p) => p.id === part)!.value, `${id}, seme ${seed}`);
    }
  };
  /** Uguali a meno di `tol` relativo. */
  const same = (a: number, b: number, where: string, tol = 1e-9) => expect(Math.abs(a - b), `${where}: ${a} e ${b}`).toBeLessThanOrEqual(tol * Math.abs(b));
  type Vector = [number, number, number];
  const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [b * z - c * y, c * x - a * z, a * y - b * x];
  /** Carica (C) e massa (kg) della particella nominata nella traccia. */
  const particle = (text: string): { q: number; m: number } => {
    const found = ([['protone', 1, 1.67e-27], ['elettrone', -1, 9.11e-31], ['deutone', 1, 3.34e-27], ['particella alfa', 2, 6.64e-27]] as const).filter(([name]) => text.includes(name));
    expect(found, text).toHaveLength(1);
    return { q: found[0]![1] * 1.6e-19, m: found[0]![2] };
  };
  const angle = (text: string): number => evaluate(/\$([^$]+)\^\\circ\$/.exec(text)![1]!)! * Math.PI / 180;

  test('Kirchhoff: maglia esterna, nodo, potenza erogata uguale a quella dissipata', () => {
    let reversed = 0;
    each('kirchhoff-due-maglie', (i, value, where) => {
      const [e1, r1, r2, e3abs, r3] = data(i) as [number, number, number, number, number];
      const positive = [...i.text.matchAll(/polo positivo dalla parte di \*\*([AB])\*\*/g)].map((m) => m[1]);
      expect(positive[0]).toBe('A');
      const e3 = positive[1] === 'A' ? e3abs : -e3abs;
      if (e3 < 0) reversed++;
      const [i1, i2, i3] = [value('I1') / 1e3, value('I2') / 1e3, value('I3') / 1e3];
      expect(Math.abs(e1 - r1 * i1 - (e3 - r3 * i3)), where).toBeLessThan(1e-9);
      expect(Math.abs(e1 - r1 * i1 - r2 * i2), where).toBeLessThan(1e-9);
      expect(Math.abs(i1 + i3 - i2), where).toBeLessThan(1e-12);
      same(r1 * i1 ** 2 + r2 * i2 ** 2 + r3 * i3 ** 2, e1 * i1 + e3 * i3, where);
      // nessuna corrente quasi nulla rispetto alle altre (al seme 0 i dati sono quelli della nota)
      const sizes = [i1, i2, i3].map(Math.abs);
      if (!where.endsWith('seme 0')) expect(Math.min(...sizes) / Math.max(...sizes), where).toBeGreaterThanOrEqual(0.4);
    });
    expect(reversed).toBeGreaterThan(50);
  });

  test('Kirchhoff: chi arrotonda a tre cifre a ogni passaggio è accettato, da qualunque corrente parta', () => {
    const r = (x: number) => Number(x.toPrecision(3));
    each('kirchhoff-due-maglie', (i, value, where) => {
      const [e1, r1, r2, e3abs, r3] = data(i) as [number, number, number, number, number];
      const e3 = i.text.match(/\*\*B\*\*, in serie/) ? -e3abs : e3abs;
      const [i1, i2, i3] = [r(value('I1') / 1e3), r(value('I2') / 1e3), r(value('I3') / 1e3)];
      const accepted = (part: string, x: number, how: string) =>
        expect(checkPart(i.parts.find((p) => p.id === part)!, `${x.toExponential(6)} A`).state, `${where}, ${part} da ${how}`).toBe('giusta');
      accepted('I2', r(e1 - r(r1 * i1)) / r2, 'I1'); accepted('I3', r(i2 - i1), 'I1 e I2');
      accepted('I2', r(e3 - r(r3 * i3)) / r2, 'I3'); accepted('I1', r(i2 - i3), 'I2 e I3');
      accepted('I1', r(e1 - r(r2 * i2)) / r1, 'I2'); accepted('I3', r(e3 - r(r2 * i2)) / r3, 'I2');
    });
  });

  test('Kirchhoff: potenziale di nodo, sovrapposizione e maglia esterna, arrotondando ogni passaggio, sono accettati', () => {
    const r = (x: number) => Number(x.toPrecision(3));
    for (let seed = 0; seed <= 5000; seed++) {
      const i = byId('kirchhoff-due-maglie').instance(seed);
      const [e1, r1, r2, e3abs, r3] = data(i) as [number, number, number, number, number];
      const e3 = i.text.match(/\*\*B\*\*, in serie/) ? -e3abs : e3abs;
      const accepted = (how: string, currents: number[]) => currents.forEach((x, n) =>
        expect(checkPart(i.parts[n]!, `${x.toExponential(6)} A`).state, `seme ${seed}, I${n + 1}, ${how}: ${x * 1e3} mA, atteso ${i.parts[n]!.value}`).toBe('giusta'));
      // V = (ℰ₁/R₁ + ℰ₃/R₃) / (1/R₁ + 1/R₂ + 1/R₃)
      const v = r(r(r(e1 / r1) + r(e3 / r3)) / r(r(1 / r1) + r(1 / r2) + r(1 / r3)));
      accepted('potenziale di nodo', [r(r(e1 - v) / r1), r(v / r2), r(r(e3 - v) / r3)]);
      // una batteria alla volta: corrente erogata, poi partitore di corrente
      const parallel = (a: number, b: number) => r(a * b / (a + b));
      const a1 = r(e1 / r(r1 + parallel(r2, r3)));
      const b3 = r(e3 / r(r3 + parallel(r1, r2)));
      const [a2, a3] = [r(a1 * r3 / (r2 + r3)), r(a1 * r2 / (r2 + r3))];
      const [b1, b2] = [r(b3 * r2 / (r1 + r2)), r(b3 * r1 / (r1 + r2))];
      accepted('sovrapposizione', [r(a1 - b1), r(a2 + b2), r(b3 - a3)]);
      // maglia esterna: I₃ = (R₁I₁ − Δ)/R₃ con Δ = ℰ₁ − ℰ₃, sostituita nella maglia 1–2
      const delta = r(e1 - e3);
      const i1 = r(r(e1 + r(r2 * delta / r3)) / r(r1 + r2 + r(r1 * r2 / r3)));
      const i3 = r(r(r(r1 * i1) - delta) / r3);
      accepted('maglia esterna', [i1, r(i1 + i3), i3]);
    }
  });

  test('torcia: le cadute di tensione danno la fem totale, le potenze la frazione', () => {
    each('torcia-resistenza-interna', (i, value, where) => {
      const [emf, ra, rb, mA] = data(i) as [number, number, number, number];
      const amp = mA / 1e3;
      same(amp * (value('R') + ra + rb), 2 * emf, where);
      same(1 - amp ** 2 * value('R') / (2 * emf * amp), value('f') / 100, where);
    });
  });

  test('metallo: con la resistività di tabella del metallo scritto alla fine si ritrova la corrente', () => {
    const table: Record<string, number> = { argento: 1.59, rame: 1.7, oro: 2.44, alluminio: 2.82, tungsteno: 5.6, ferro: 10, platino: 11, piombo: 22 };
    each('resistivita-metallo', (i, _value, where) => {
      const [length, mm, volt, amp] = data(i) as [number, number, number, number];
      const metal = /\*\*(\p{L}+)\*\*/u.exec(i.steps.at(-1)!)![1]!;
      same(volt / (table[metal]! * 1e-8 * length / (Math.PI * (mm / 2e3) ** 2)), amp, where, 0.006);
    });
  });

  test('filamento: alla temperatura trovata la resistenza è quella a caldo; in kelvin la risposta è accettata', () => {
    each('temperatura-filamento', (i, value, where) => {
      const [r0, t0, r] = data(i) as [number, number, number];
      same(r0 * (1 + 4.5e-3 * (value('T') - t0)), r, where);
      expect(checkPart(i.parts[0]!, `${(value('T') + 273.15).toExponential(5)} K`).state, where).toBe('giusta');
    });
  });

  test('RC: con la R trovata, integrando la corrente passo per passo si arriva alla tensione della traccia', () => {
    for (const seed of [0, 1, 2, 3, 4, 5]) {
      const i = byId('resistenza-da-carica-rc').instance(seed);
      const [emf, uF, t, volt] = data(i) as [number, number, number, number];
      const n = 20000;
      let v = 0;
      for (let k = 0; k < n; k++) v += (emf - v) / (i.parts[0]!.value * 1e3) / (uF * 1e-6) * (t / n);
      same(v, volt, `seme ${seed}`, 1e-3);
    }
  });

  test('angolo: acuto, e ridà la forza', () => {
    each('angolo-velocita-campo', (i, value, where) => {
      const numbers = data(i);
      const [v, b, f] = numbers.slice(-4, -1) as [number, number, number];
      expect(value('theta'), where).toBeLessThan(90);
      same(Math.abs(particle(i.text).q) * v * b * Math.sin(value('theta') * Math.PI / 180), f, where);
    });
  });

  test('forza: è q v × B, con il segno della carica', () => {
    const signs = new Set<number>();
    each('forza-e-accelerazione-magnetica', (i, value, where) => {
      const { q, m } = particle(i.text);
      const numbers = data(i);
      const [b, v] = [numbers[0]!, numbers.at(-2)!];
      const theta = angle(i.text);
      const f = cross([v * Math.cos(theta), v * Math.sin(theta), 0], [b, 0, 0])[2] * q;
      same(value('F'), f, where);
      same(value('a'), Math.abs(f) / m, where);
      signs.add(Math.sign(value('F')));
      expect(v, where).toBeLessThan(3e7);
    });
    expect(signs.size).toBe(2);
  });

  test('campo: q v × B dà l\'accelerazione della traccia, verso compreso', () => {
    const cases = new Set<string>();
    each('campo-da-accelerazione', (i, value, where) => {
      const { q, m } = particle(i.text);
      const [v, a] = data(i).slice(-3, -1) as [number, number];
      const [along, push] = [...i.text.matchAll(/verso \*\*(positivo|negativo)\*\* dell'asse \$([xz])\$/g)].map((x) => (x[1] === 'positivo' ? 1 : -1)) as [number, number];
      const f = cross([0, 0, along * v], [0, value('B') / 1e3, 0]).map((x) => x * q);
      same(f[0]! / m, push * a, where);
      cases.add(`${Math.sign(q)} ${along} ${push}`);
      expect(v, where).toBeLessThan(3e7);
    });
    expect(cases.size).toBe(8);
  });

  test('orbite: stesso raggio partendo da una tensione e da un campo qualsiasi', () => {
    each('orbite-stessa-tensione', (i, value, where) => {
      const [volt, mp, e] = [1000, 1.67e-27, 1.6e-19];
      // velocità dall'energia, raggio da v e B, con il campo che dà al protone l'orbita della traccia
      const speed = (m: number, q: number) => Math.sqrt(2 * q * e * volt / (m * mp));
      const b = mp * speed(1, 1) / (e * data(i)[0]! / 100);
      const ions = [...i.text.matchAll(/carica \$\+(\d?)e\$, massa \$(\d)\\,m_p\$/g)].map((x) => [Number(x[1] || 1), Number(x[2])] as const);
      expect(ions, where).toHaveLength(2);
      ions.forEach(([q, m], n) => same(i.parts[n]!.value / 100, m * mp * speed(m, q) / (q * e * b), where));
      expect(value('r1'), where).toBeGreaterThan(0);
    });
  });

  test('ciclotrone: due passaggi per giro portano all\'energia di uscita', () => {
    each('giri-nel-ciclotrone', (i, value, where) => {
      const [mev, , volt] = data(i) as [number, number, number];
      same(2 * value('N') * particle(i.text).q * volt, mev * 1e6 * 1.6e-19, where);
    });
  });

  test('filo: la forza su un metro di filo è verticale, verso l\'alto, grande quanto il peso', () => {
    // x = est, y = nord, z = alto
    const compass: Record<string, Vector> = { est: [1, 0, 0], ovest: [-1, 0, 0], nord: [0, 1, 0], sud: [0, -1, 0] };
    const seen = new Set<string>();
    each('filo-sospeso', (i, value, where) => {
      const [gcm, amp, g] = data(i) as [number, number, number];
      const to = /diretta verso \*\*(\p{L}+)\*\*/u.exec(i.text)![1]!;
      const axis = /positiva verso \*\*(\p{L}+)\*\*/u.exec(i.parts[0]!.label)![1]!;
      const f = cross(compass[to]!.map((x) => x * amp) as Vector, compass[axis]!.map((x) => x * value('B')) as Vector);
      expect([Math.abs(f[0]), Math.abs(f[1])], where).toEqual([0, 0]);
      same(f[2], gcm / 10 * g, where);
      seen.add(to);
    });
    expect(seen.size).toBe(4);
  });

  test('bobina rettangolare: il momento delle forze sui lati verticali, comunque sia inclinato il piano', () => {
    each('coppia-bobina-rettangolare', (i, value, where) => {
      const turns = Number(/di (\d+) spire/.exec(i.text)![1]);
      const [a, b, amp, field] = data(i) as [number, number, number, number];
      const muZ = i.text.includes('**positiva**') ? 1 : -1;
      const theta = angle(i.text);
      for (const tilt of [1, -1]) {
        // il lato libero (lungo a, parallelo a y) sta a distanza b dall'asse; la normale ha la componente z richiesta
        const arm: Vector = [b * Math.cos(theta), 0, tilt * b * Math.sin(theta)];
        // μ = I·(braccio × lato): il verso della corrente nel lato libero segue dal segno di μ_z
        const current = (dir: number): Vector => [0, dir * amp * a * turns, 0];
        const dir = cross(arm, current(1))[2] * muZ > 0 ? 1 : -1;
        const torque = cross(arm, cross(current(dir), [field, 0, 0]));
        same(value('tau'), torque[1], where);
      }
      same(value('phi') * Math.PI / 180 + theta, Math.PI / 2, where);
    });
  });
});

test('filamento: chi si ferma all\'aumento di temperatura non legge mai un «Giusto» senza avviso; chi arrotonda bene non lo legge', () => {
  for (let seed = 0; seed <= 2000; seed++) {
    const i = byId('temperatura-filamento').instance(seed);
    const [r0, t0, r] = data(i) as [number, number, number];
    const [part] = i.parts;
    const delta = (r - r0) / (4.5e-3 * r0);
    for (const x of [`${delta.toExponential(5)} °C`, `${(delta + 273.15).toExponential(5)} K`, `${delta.toExponential(5)} K`])
      expect(checkPart(part!, x).message, `seme ${seed}: ${x}`).toMatch(/aumento di temperatura/);
    for (const digits of [2, 3, 5])
      expect(checkPart(part!, `${(t0 + delta).toExponential(digits)} °C`), `seme ${seed}`).toEqual({ state: 'giusta', message: 'Giusto.' });
    expect(part!.value, `seme ${seed}: filamento acceso`).toBeGreaterThan(970);
  }
});

test('un errore tipico nullo non spiega una risposta piccola ma non nulla', () => {
  let seen = 0;
  for (const e of FISICA) for (let seed = 0; seed <= 50; seed++) for (const p of e.instance(seed).parts) {
    const zero = p.wrong?.find((w) => w.value === 0);
    if (!zero || p.value === 0) continue;
    seen++;
    expect(checkPart(p, `${(p.value / 77).toExponential(5)} ${p.unit}`).message, `${e.id}, ${p.id}`).not.toContain(zero.message);
    expect(checkPart(p, '0').message, `${e.id}, ${p.id}`).toContain(zero.message);
  }
  expect(seen).toBeGreaterThan(200);
  const bobina = seedWhere('coppia-massima-bobina', (i) => Number(/di (\d+) spire/.exec(i.text)![1]) > 100);
  const turns = Number(/di (\d+) spire/.exec(bobina.text)![1]);
  expect(said(bobina, 'tau', bobina.parts[0]!.value / turns)).toBe('Hai contato una spira sola: il momento va moltiplicato per il numero di spire.');
});

test('angolo fra velocità e campo: accettato anche in radianti; il supplementare è riconosciuto', () => {
  const i = byId('angolo-velocita-campo').instance(0);
  expect(checkPart(i.parts[0]!, '0,853 rad').state).toBe('giusta');
  expect(checkPart(i.parts[0]!, '48,9').state).toBe('giusta');
  expect(said(i, 'theta', 131.1)).toMatch(/si chiede quello acuto/);
});

test('orbite: per una particella con carica e la stessa energia cinetica del protone non è un errore', () => {
  const [d, alfa] = byId('orbite-stessa-tensione').instance(0).parts;
  expect(d!.wrong!.map((w) => w.message).join(' ')).not.toMatch(/stessa energia cinetica/);
  expect(alfa!.wrong!.map((w) => w.message).join(' ')).toMatch(/stessa energia cinetica/);
});
