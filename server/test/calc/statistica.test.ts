import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkPart, expectedText, type CalcInstance, type CalcPart } from '@so/shared';
import { loadStatistica, STATISTICA_IDS, variantsFile } from '../../src/calc/statistica/index.ts';
import type { Variant } from '../../src/calc/statistica/lib.ts';
import { loadConfig } from '../../src/config.ts';
import { ESATTO, RISOLTI, type Stile } from './statistica-conti.ts';

const { contentDir } = loadConfig({});
const problems: string[] = [];
const EXERCISES = loadStatistica(contentDir, (m) => problems.push(m));
const variants = (id: string): Variant<any>[] => JSON.parse(fs.readFileSync(variantsFile(contentDir, id), 'utf8')).varianti;
const seeds = (id: string): number[] => variants(id).map((_, i) => i);
const byId = (id: string) => EXERCISES.find((e) => e.id === id)!;

test('tutti gli esercizi si caricano, con almeno 40 varianti', () => {
  expect(problems).toEqual([]);
  expect(EXERCISES.map((e) => e.id)).toEqual(STATISTICA_IDS);
  expect(Object.keys(RISOLTI).sort()).toEqual([...STATISTICA_IDS].sort());
  for (const e of EXERCISES) expect(e.variants, e.id).toBeGreaterThanOrEqual(40);
});

test('un file che manca toglie solo i suoi esercizi, con un avviso', () => {
  const warnings: string[] = [];
  expect(loadStatistica('/cartella/che/non/esiste', (m) => warnings.push(m))).toEqual([]);
  expect(warnings).toHaveLength(STATISTICA_IDS.length);
});

/** I risultati scritti negli svolti e nelle note (corretti come in content/statistica/ERRATA.md). Prima variante = seme 0. */
const NOTI: Record<string, Record<string, number>> = {
  'bayes-due-vie': { pb: 0.59, bayes: 0.6341 },
  'tabella-congiunta': { ab: 0.4875, b: 0.7375, a_dato_b: 0.661 },
  'intervallo-media-sigma-nota': { inf: 36.0165, sup: 37.6168 },
  'intervallo-media-sigma-ignota': { s: 1.6925, inf: 38.9242, sup: 41.9591 },
  'intervallo-proporzione': { stima: 0.6, inf: 0.4926, sup: 0.7074 },
  'intervallo-varianza': { s2: 0.0888, inf: 0.0446, sup: 0.256 },
  'numerosita-campione': { n: 246 },
};
test.each(Object.entries(NOTI))('%s: il seme 0 dà i risultati della nota', (id, results) => {
  const { parts } = byId(id).instance(0);
  for (const [part, value] of Object.entries(results))
    expect(Math.abs(parts.find((p) => p.id === part)!.value - value), part).toBeLessThanOrEqual(0.00006);
});

describe.each(EXERCISES.map((e) => [e.id, e] as const))('%s', (id, e) => {
  test('i valori di R sono gli stessi di un conto indipendente', () => {
    variants(id).forEach((v, i) => {
      const mine = RISOLTI[id]!(v.dati, ESATTO);
      expect(Object.keys(mine).sort(), `variante ${i}`).toEqual(Object.keys(v.attesi).sort());
      for (const [part, { v: value }] of Object.entries(v.attesi))
        expect(Math.abs(mine[part]! - value), `variante ${i}, ${part}`).toBeLessThanOrEqual(1e-8 * Math.max(1, Math.abs(value)));
    });
  });

  test('dati diversi in ogni variante, testi completi, varianti distribuite in modo uniforme', () => {
    const instances = seeds(id).map((s) => e.instance(s));
    expect(new Set(instances.map((i) => i.text + i.parts.map((p) => p.label).join())).size).toBe(instances.length);
    for (const i of instances) {
      const all = [i.text, ...i.steps, ...i.parts.flatMap((p) => [p.label, ...[...(p.wrong ?? []), ...(p.caution ?? [])].map((w) => w.message)])];
      for (const t of all) expect(t).not.toMatch(/undefined|NaN|\[object|Infinity/);
      expect(i.steps.at(-1)).toMatch(/^In R:/);
    }
    const seen = new Map<CalcInstance, number>();
    for (let s = 0; s < 6000; s++) seen.set(e.instance(s * 166 + 1), (seen.get(e.instance(s * 166 + 1)) ?? 0) + 1);
    expect(seen.size).toBeGreaterThanOrEqual(Math.floor((e.variants! - 1) / 2));
    expect(e.instance(999_999).parts.length).toBeGreaterThan(0);
  });

  test('la scelta: almeno tre opzioni, ognuna con il suo perché', () => {
    const law = e.law!;
    expect(law.options.length).toBeGreaterThanOrEqual(3);
    expect(new Set(law.options).size).toBe(law.options.length);
    expect(law.why).toHaveLength(law.options.length);
    expect(law.options[law.correct]).toBeDefined();
  });

  test('nessun errore tipico passa per giusto; se è riconosciuto, il messaggio lo dice', () => {
    for (const s of seeds(id)) for (const p of e.instance(s).parts) for (const w of p.wrong ?? []) {
      const { state, message } = checkPart(p, String(w.value));
      expect(state, `seme ${s}, ${p.id}: ${w.message}`).toBe('sbagliata');
      expect(message, `seme ${s}, ${p.id}`).toContain(w.message);
    }
  });

  test('la risposta mostrata, e la stessa con l’unità, sono giuste', () => {
    for (const s of seeds(id)) for (const p of e.instance(s).parts)
      for (const name of ['', ...(p.alsoUnits ?? []).map((u) => ` ${u}`)])
        expect(checkPart(p, expectedText(p) + name).state, `seme ${s}, ${p.id}: ${expectedText(p)}${name}`).toBe('giusta');
  });
});

// ---- risposte valide ----

const digits = (n: number) => (x: number): number => Number(x.toPrecision(n));
const decimals = (n: number) => (x: number): number => Number(x.toFixed(n));
const same = (x: number): number => x;
/** I quantili come li danno R e le tavole: 1,645 si legge anche 1,64 o 1,65, e 2,576 anche 2,57 o 2,58. */
const table = (low: boolean) => (q: number): number =>
  (Math.abs(q - 1.645) < 0.001 ? (low ? 1.64 : 1.65) : Math.abs(q - 2.576) < 0.001 ? (low ? 2.57 : 2.58) : decimals(2)(q));
const TABLES: ((q: number) => number)[] = [same, decimals(3), table(true), table(false)];

/** Ogni combinazione di arrotondamenti a tre o quattro cifre. La media scritta nella traccia non si riduce a tre: è un dato. */
function styles(means: ((x: number) => number)[]): Stile[] {
  const out: Stile[] = [];
  for (const r of [same, digits(4), digits(3)]) for (const m of means) for (const z of TABLES)
    for (const [t, chi] of [[same, same], [decimals(3), decimals(3)], [decimals(3), decimals(2)], [decimals(2), decimals(2)]] as const)
      for (const s of [same, decimals(2), decimals(3)]) out.push({ r, m, dato: m === THREE ? same : m, z, t, chi, s });
  return out;
}
const THREE = digits(3);
/**
 * Le sole situazioni originali in cui tre cifre non bastano (la traccia ne chiede quattro). Non si possono scartare, e una
 * tolleranza più larga accetterebbe errori veri.
 */
const TOO_ROUNDED: Record<string, { seeds: number[]; parts: string[] }> = {
  // 15,7² = 246,49 dà 247 al posto di 246
  'numerosita-campione': { seeds: [0], parts: ['n'] },
  // la media 40,44 ridotta a 40,4, e 36,82 a 36,8: l'intervallo si sposta troppo rispetto alla sua ampiezza
  'intervallo-media-sigma-ignota': { seeds: [0, 1], parts: ['inf', 'sup'] },
};

const comma = (s: string): string => s.replace('.', ',');
const PROBABILITY = new Set(['pb', 'bayes', 'ab', 'b', 'a_dato_b', 'nb_dato_na', 'ge', 'fra', 'due', 'esatti', 'coda', 'prima', 'seconda', 'p', 'stima']);

/** I modi di scrivere uno stesso risultato: `dec` sono i decimali chiesti per gli estremi. */
function writings(id: string, p: CalcPart, x: number, dec: number | undefined): string[] {
  if (p.integer) return [String(x), `${x},0`];
  const out = [comma(String(x)), String(x), comma(x.toFixed(4 + (Math.abs(x) < 0.1 ? 1 : 0)))];
  // agli estremi di un intervallo per la media la traccia chiede un numero minimo di decimali
  if (dec === undefined || !['inf', 'sup'].includes(p.id)) out.push(comma(x.toPrecision(4)));
  const share = id === 'intervallo-proporzione' && ['inf', 'sup', 'ampiezza'].includes(p.id);
  if (share || PROBABILITY.has(p.id) || (id === 'variabile-discreta' && p.id === 'k')) out.push(comma(x.toFixed(3)), `${comma((x * 100).toFixed(1))}%`, `${comma((x * 100).toFixed(2))} %`);
  else if (p.id === 'inf' || p.id === 'sup') out.push(comma(dec === undefined ? x.toPrecision(3) : x.toFixed(dec)));
  else if (p.id === 'q' || p.id === 'crit') out.push(comma(x.toFixed(id.includes('ignota') ? 3 : 2)));
  else if (p.id === 'alto' || p.id === 'basso') out.push(comma(x.toFixed(2)), comma(x.toFixed(3)));
  else if (p.id === 'oss') out.push(comma(x.toFixed(2)), comma(x.toFixed(3)));
  else if (p.id !== 'media' || id.startsWith('conteggio') || id.startsWith('variabile')) out.push(comma(x.toPrecision(3)));
  return out;
}

test('una risposta giusta non è mai bocciata: tutte le varianti, tutti gli arrotondamenti ammessi', { timeout: 300_000 }, () => {
  const all = styles([same, digits(4), digits(5), THREE]);
  const report: Record<string, { provate: number; bocciate: number; semi: number[] }> = {};
  const unexpected: string[] = [];
  for (const e of EXERCISES) {
    const count = (report[e.id] = { provate: 0, bocciate: 0, semi: [] as number[] });
    const known = TOO_ROUNDED[e.id];
    variants(e.id).forEach((v, seed) => {
      const { parts } = e.instance(seed);
      const answers = new Map(parts.map((p) => [p.id, new Set<string>()]));
      // le risposte raggiungibili tenendo quattro cifre: queste non hanno eccezioni
      const careful = new Set<string>();
      for (const st of all) {
        const mine = RISOLTI[e.id]!(v.dati, st);
        for (const p of parts) for (const w of writings(e.id, p, mine[p.id]!, v.altri?.dec as number | undefined)) {
          answers.get(p.id)!.add(w);
          if (known && st.m !== THREE && st.r(1.2345) !== 1.23) careful.add(`${p.id} ${w}`);
        }
      }
      for (const p of parts) for (const w of answers.get(p.id)!) {
        count.provate++;
        if (checkPart(p, w).state === 'giusta') continue;
        count.bocciate++;
        if (!count.semi.includes(seed)) count.semi.push(seed);
        if (!known || !known.seeds.includes(seed) || !known.parts.includes(p.id) || careful.has(`${p.id} ${w}`))
          unexpected.push(`${e.id} ${seed} ${p.id}: ${w} invece di ${p.value} (tolleranza ${(p.tol ?? 0) * Math.abs(p.value)})`);
      }
    });
  }
  if (process.env.SO_RAPPORTO) fs.writeFileSync(process.env.SO_RAPPORTO, JSON.stringify(report));
  expect(unexpected.length, unexpected.slice(0, 40).join('\n')).toBe(0);
  // un'eccezione che non serve più va tolta
  for (const [id, { seeds: s }] of Object.entries(TOO_ROUNDED)) expect(report[id]!.semi, id).toEqual(s);
});

test('numerosità della nota: chi arriva a 247 legge il motivo', () => {
  const n = byId('numerosita-campione').instance(0).parts.find((p) => p.id === 'n')!;
  expect(checkPart(n, '247').message).toContain('Un arrotondamento nei passaggi');
});

// ---- corrispondenza con lo script R ----

const root = path.join(contentDir, '..');
const script = path.join(root, 'scripts/genera-calcolo-statistica.R');
const md5 = (file: string): string => createHash('md5').update(fs.readFileSync(file)).digest('hex');

test('i JSON sono quelli scritti dallo script (impronte, senza bisogno di R)', () => {
  const dir = path.join(contentDir, 'statistica/calcolo');
  const { script: scriptPrint, ...files } = JSON.parse(fs.readFileSync(path.join(dir, 'impronte.json'), 'utf8')) as Record<string, string>;
  const hint = 'rigenera con: Rscript scripts/genera-calcolo-statistica.R';
  expect(scriptPrint, hint).toBe(md5(script));
  expect(Object.keys(files).sort()).toEqual(fs.readdirSync(dir).filter((f) => f !== 'impronte.json').sort());
  for (const [file, print] of Object.entries(files)) expect(md5(path.join(dir, file)), `${file}: ${hint}`).toBe(print);
});

const hasR = spawnSync('Rscript', ['--version']).status === 0;
test.skipIf(!hasR)('R rigenera gli stessi file', { timeout: 120_000 }, () => {
  const run = spawnSync('Rscript', [script, '--controlla'], { cwd: root, encoding: 'utf8' });
  expect(run.status, run.stdout + run.stderr).toBe(0);
});

test.skipIf(!hasR)('le righe di R mostrate alla fine danno i numeri scritti accanto', { timeout: 120_000 }, () => {
  // Ogni istanza nel suo ambiente; prima di ogni commento con dei valori si confronta ciò che la riga restituisce.
  const lines = ['bad <- 0; n_ok <- 0', 'eq <- function(got, shown, where) if (length(got) == length(shown) && all(abs(as.numeric(got) - as.numeric(shown)) <= 5.001e-5 * abs(as.numeric(shown)))) n_ok <<- n_ok + 1 else { bad <<- bad + 1; cat(where, ":", got, "/", shown, "\\n") }'];
  for (const e of EXERCISES) for (const s of seeds(e.id)) {
    const code = /```r\n([\s\S]*?)\n```/.exec(e.instance(s).steps.at(-1)!)![1]!;
    lines.push('local({');
    for (const line of code.split('\n')) {
      const [, run, shown] = /^(.*?)\s{3}# (.*)$/.exec(line) ?? [];
      lines.push(shown ? `eq({ ${run} }, c(${shown.split(' ').join(', ')}), ${JSON.stringify(`${e.id} ${s}`)})` : line);
    }
    lines.push('})');
  }
  lines.push('cat("righe giuste:", n_ok, "\\n"); quit(status = if (bad == 0) 0 else 1)');
  const run = spawnSync('Rscript', ['-'], { input: lines.join('\n'), encoding: 'utf8' });
  expect(run.status, (run.stdout + run.stderr).slice(-3000)).toBe(0);
  expect(run.stdout).toMatch(/righe giuste: \d{4}/);
});

test('le risposte giuste alla scelta non stanno sempre nello stesso posto', () => {
  const places = [0, 1, 2, 3].map((c) => EXERCISES.filter((e) => e.law!.correct === c).length);
  expect(Math.min(...places)).toBeGreaterThan(0);
  expect(Math.max(...places)).toBeLessThanOrEqual(EXERCISES.length / 2);
});
