import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkPart, DEFAULT_TOL, expectedText, readUnit, type CalcExercise, type CalcInstance } from '@so/shared';
import { FISICA } from '../../src/calc/fisica/index.ts';
import { distinct, instanceFrom, num, qty } from '../../src/calc/fisica/lib.ts';
import { createCalcModule } from '../../src/calc/module.ts';
import { loadConfig } from '../../src/config.ts';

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
};

/** Ordini di grandezza (nell'unità della parte) che restano credibili per ogni esercizio. */
const PLAUSIBLE: Record<string, [min: number, max: number]> = {
  'nube-temporalesca': [1e4, 1e8], 'tre-cariche-allineate': [0.1, 5e3], 'campo-bilancia-peso': [1e-13, 1e6],
  'protone-accelerato': [1e-6, 1e12], 'piastre-parallele': [1e-19, 1e6], 'potenziale-due-cariche': [1, 1e4],
  'sfera-e-guscio': [1e5, 1e9], 'anello-carico': [1e4, 1e9], 'flusso-superficie-piana': [1e4, 1e7], 'carica-in-un-cubo': [1e5, 1e9],
  'piano-carico': [1e4, 1e7], 'filamento-e-cilindro': [50, 1e7], 'sfera-isolante': [1e4, 1e8], 'energia-condensatore': [1, 1e5],
  'inserimento-dielettrico': [1.8, 8],
};

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

test('15 esercizi, ognuno con il suo risultato atteso', () => {
  expect(FISICA).toHaveLength(15);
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
      expect(Object.keys(view).sort()).toEqual(['chapter', 'id', 'law', 'parts', 'seed', 'study', 'text', 'title']);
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

test('le sezioni citate esistono nella teoria, e la nota di partenza anche', () => {
  const dir = path.join(loadConfig({}).vaultDir, 'Fisica II');
  if (!fs.existsSync(dir)) return;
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
