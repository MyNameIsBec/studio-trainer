import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkPart, expectedText, type CalcInstance, type CalcPart } from '@so/shared';
import { loadStatistica, STATISTICA_IDS, variantsFile } from '../../src/calc/statistica/index.ts';
import type { Variant } from '../../src/calc/statistica/lib.ts';
import { loadConfig } from '../../src/config.ts';
import { approssimate, ESATTO, pt, qt, RISOLTI, type Stile } from './statistica-conti.ts';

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

/** Ogni combinazione di arrotondamenti dei passaggi. La media scritta nella traccia non si riduce a tre cifre: è un dato. */
function styles(steps: ((x: number) => number)[], means: ((x: number) => number)[]): Stile[] {
  const out: Stile[] = [];
  for (const r of steps) for (const m of means) for (const z of TABLES)
    for (const [t, chi] of [[same, same], [decimals(3), decimals(3)], [decimals(3), decimals(2)], [decimals(2), decimals(2)]] as const)
      for (const s of [same, decimals(2), decimals(3)]) out.push({ r, m, dato: m === THREE ? same : m, z, t, chi, s });
  return out;
}
const THREE = digits(3);
/** Con quattro cifre, come chiede ogni traccia. */
const CAREFUL = styles([same, digits(4), digits(5)], [same, digits(4), digits(5)]);
/** Con tre cifre in qualche passaggio: la traccia lo sconsiglia, ma quasi sempre basta lo stesso. */
const ROUGH = [...styles([same, digits(4)], [THREE]), ...styles([THREE], [same, digits(4), THREE])];
/** Dove tre cifre possono non bastare; le altre risposte devono essere accettate comunque. */
const TOO_ROUNDED: Record<string, { seeds?: number[]; parts: string[] }> = {
  // 15,7² = 246,49 dà 247 al posto di 246
  'numerosita-campione': { seeds: [0], parts: ['n'] },
  // la media 36,82 ridotta a 36,8: la traccia chiede due decimali
  'intervallo-media-sigma-ignota': { seeds: [1], parts: ['inf', 'sup'] },
  // il conto esatto si fa con dbinom e pbinom: la tolleranza stretta distingue le approssimazioni
  'conteggio-prove': { parts: ['esatti', 'coda'] },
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

test('una risposta giusta non è mai bocciata: tutte le varianti, quattro cifre, tutte le tavole', { timeout: 300_000 }, () => {
  type Count = { provate: number; bocciate: number; avvisi: number };
  const report: Record<string, { quattro: Count; tre: Count; semi: number[] }> = {};
  const unexpected: string[] = [];
  for (const e of EXERCISES) {
    const row = (report[e.id] = { quattro: { provate: 0, bocciate: 0, avvisi: 0 }, tre: { provate: 0, bocciate: 0, avvisi: 0 }, semi: [] as number[] });
    const known = TOO_ROUNDED[e.id];
    variants(e.id).forEach((v, seed) => {
      const { parts } = e.instance(seed);
      const done = new Set<string>();
      for (const [kind, all] of [['quattro', CAREFUL], ['tre', ROUGH]] as const) for (const st of all) {
        const mine = RISOLTI[e.id]!(v.dati, st);
        for (const p of parts) for (const w of writings(e.id, p, mine[p.id]!, v.altri?.dec as number | undefined)) {
          if (done.has(`${p.id} ${w}`)) continue;
          done.add(`${p.id} ${w}`);
          row[kind].provate++;
          const { state, message } = checkPart(p, w);
          if (state === 'giusta') { if (message !== 'Giusto.') row[kind].avvisi++; continue; }
          row[kind].bocciate++;
          if (kind === 'tre' && !row.semi.includes(seed)) row.semi.push(seed);
          if (kind === 'quattro' || !known?.parts.includes(p.id) || (known.seeds && !known.seeds.includes(seed)))
            unexpected.push(`${kind} ${e.id} ${seed} ${p.id}: ${w} invece di ${p.value} (tolleranza ${(p.tol ?? 0) * Math.abs(p.value)})`);
        }
      }
    });
  }
  if (process.env.SO_RAPPORTO) fs.writeFileSync(process.env.SO_RAPPORTO, JSON.stringify(report));
  expect(unexpected.length, unexpected.slice(0, 40).join('\n')).toBe(0);
});

const part = (id: string, seed: number, p: string): CalcPart => byId(id).instance(seed).parts.find((x) => x.id === p)!;
const answers = (id: string, seed: number, p: string, text: string) => checkPart(part(id, seed, p), text);

test('media a tre cifre: al seme 0 gli estremi che ne derivano sono giusti, al seme 1 la traccia e i messaggi avvisano', () => {
  const id = 'intervallo-media-sigma-ignota';
  for (const [p, text] of [['media', '40,4'], ['inf', '38,88'], ['sup', '41,92']] as const) expect(answers(id, 0, p, text).state, p).toBe('giusta');
  expect(byId(id).instance(1).text).toContain('tieni la media con almeno due decimali');
  expect(answers(id, 1, 'media', '36,8')).toMatchObject({ state: 'giusta', message: expect.stringContaining('ridotto la media a tre cifre') });
  expect(answers(id, 1, 'media', '36,82').message).toBe('Giusto.');
  for (const [p, text] of [['inf', '36,58'], ['sup', '37,02']] as const) {
    const { state, message } = answers(id, 1, p, text);
    expect([state, message], p).toEqual(['sbagliata', expect.stringContaining('ridotto la media a tre cifre')]);
    expect(message).not.toMatch(/normale|Oppure/);
  }
  // chi usa davvero la normale legge ancora il suo messaggio
  expect(answers(id, 1, 'sup', '37,014').message).toMatch(/normale/);
});

test('ogni traccia chiede quattro cifre nei passaggi e dice da dove vengono i dati', () => {
  for (const e of EXERCISES) for (const s of seeds(e.id)) {
    const { text, origin } = e.instance(s);
    expect(text, `${e.id} ${s}`).toContain('Nei passaggi tieni almeno quattro cifre significative.');
    expect(origin, `${e.id} ${s}`).toMatch(/^(Dati|Campione) dell'appello (del |dell')\d+ \w+ 2026|^Numeri della nota «|^Esercizio sul modello /);
    expect(text).not.toMatch(/appello del/);
    expect(origin).not.toMatch(/del (8|11) /);
  }
});

test('provenienza: quello che è aggiunto è detto', () => {
  const origin = (id: string, seed: number) => byId(id).instance(seed).origin!;
  expect(origin('intervallo-varianza', 0)).toBe("Dati dell'appello del 6 luglio 2026, Esercizio 4.");
  expect(origin('intervallo-varianza', 1)).toBe("Dati dell'appello del 10 aprile 2026, Esercizio 4.");
  expect(origin('bayes-due-vie', 0)).toBe("Dati dell'appello del 10 aprile 2026, Esercizio 2.");
  expect(origin('bayes-due-vie', 20)).toBe("Esercizio sul modello dell'appello del 10 aprile 2026, Esercizio 2.");
  expect(origin('numerosita-campione', 0)).toBe('Numeri della nota «Intervalli di Confidenza e Test di Ipotesi», §14.');
  expect(origin('test-proporzione', 0)).toBe("Campione dell'appello del 25 giugno 2026, Esercizio 4; il valore 0,12 e il livello sono aggiunti.");
  expect(origin('conteggio-prove', 1)).toMatch(/^Dati dell'appello del 19 febbraio 2026, Esercizio 2; .*P\(X = 8\).* aggiunt/);
});

test('numerosità: solo l\'intero giusto, con il messaggio giusto, e mai vicino a cambiare', () => {
  for (const s of seeds('numerosita-campione')) {
    const [raw, n] = [part('numerosita-campione', s, 'grezzo').value, part('numerosita-campione', s, 'n').value];
    expect(Math.min(raw - Math.floor(raw), Math.ceil(raw) - raw), `seme ${s}: ${raw}`).toBeGreaterThanOrEqual(0.1);
    expect(answers('numerosita-campione', s, 'n', String(n - 1)).message).toMatch(/per difetto, oppure hai tenuto poche cifre nei passaggi/);
    expect(answers('numerosita-campione', s, 'n', String(n + 1)).state).toBe('sbagliata');
    expect(answers('numerosita-campione', s, 'n', String(n + 1)).message).not.toMatch(/per difetto/);
  }
  expect(answers('numerosita-campione', 0, 'n', '247').message).toMatch(/^Un arrotondamento nei passaggi/);
});

test('Binomiale: Poisson e Normale non passano in silenzio', () => {
  variants('conteggio-prove').forEach(({ dati }, s) => {
    for (const [p, kind, k] of [['esatti', 'esatti', dati.k1], ['coda', dati.tipo, dati.k2]] as const)
      for (const [name, value] of Object.entries(approssimate(dati, kind, k)))
        expect(answers('conteggio-prove', s, p, String(value)).message, `seme ${s}, ${p}, ${name}`).toMatch(name === 'poisson' ? /Poisson/ : /Normale/);
  });
  for (const [p, kind, k] of [['esatti', 'esatti', 2], ['coda', 'massimo', 1]] as const) {
    const { poisson, normale } = approssimate({ n: 12, p: 0.061 }, kind, k);
    for (const x of [poisson, normale]) expect(answers('conteggio-prove', 0, p, String(x)).state, p).toBe('sbagliata');
  }
  expect(byId('conteggio-prove').law!.why[3]).toContain('quante sequenze danno');
});

test('i simboli dei quantili sono definiti dove si usano', () => {
  for (const e of EXERCISES) {
    const options = e.law!.options.join(' ');
    for (const [symbol, name] of [[/z_\{?[1\\]/, 'qnorm(p)'], [/t_\{?[1\\]/, 'qt(p, '], [/chi\^2_\{?[1\\]/, 'qchisq(p, ']] as const)
      if (symbol.test(options)) expect(e.law!.question, e.id).toContain(name);
  }
  expect(byId('intervallo-varianza').law!.question).toMatch(/probabilità \$p\$ a sinistra/);
});

test('gradi di libertà n e √(n − 1): un avviso anche sugli estremi e sul p-value', () => {
  const says = (id: string, s: number, p: string, value: number, what: RegExp) => {
    const { state, message } = answers(id, s, p, String(value));
    // se è quasi lo stesso numero la risposta può passare, e allora non c'è niente da dire
    if (Math.abs(value - part(id, s, p).value) > 1e-3 * Math.abs(part(id, s, p).value)) expect(message, `${id} ${s} ${p} ${state}`).toMatch(what);
  };
  variants('intervallo-media-sigma-ignota').forEach(({ dati: d, attesi: a }, s) => {
    const m = d.x ? a.media!.v : d.media;
    const g = qt((1 + d.conf) / 2, d.n) * a.se!.v;
    says('intervallo-media-sigma-ignota', s, 'inf', m - g, /gradi di libertà/);
    says('intervallo-media-sigma-ignota', s, 'sup', m + g, /gradi di libertà/);
  });
  variants('test-media-sigma-ignota').forEach(({ dati: d, attesi: a }, s) => {
    const x = Math.abs(a.oss!.v);
    says('test-media-sigma-ignota', s, 'p', (d.coda === 'bilaterale' ? 2 : 1) * (1 - pt(x, d.n)), /gradi di libertà/);
  });
  for (const id of ['intervallo-media-sigma-nota', 'test-media-sigma-nota']) variants(id).forEach(({ dati: d }, s) =>
    says(id, s, 'se', (d.sd ?? Math.sqrt(d.var)) / Math.sqrt(d.n - 1), /√\(n − 1\)/));
});

test('Bayes a tre vie: la media semplice non passa per la probabilità totale', () => {
  expect(answers('bayes-tre-vie', 0, 'pb', '0,7333')).toMatchObject({ state: 'sbagliata', message: expect.stringContaining('media semplice') });
});

test('unità e nomi scritti come viene naturale', () => {
  const accepted: Record<string, string[]> = { smartwatch: ['°C', 'C', 'gradi'], pane: ['g', 'grammi'], energia: ['Wh'], schede: ['GB'], studio: ['min', 'minuti'], batterie: ['h', 'ore'] };
  for (const id of ['intervallo-media-sigma-nota', 'intervallo-media-sigma-ignota', 'test-media-sigma-nota']) variants(id).forEach(({ contesto }, s) => {
    for (const u of accepted[contesto] ?? []) expect(answers(id, s, 'se', `${part(id, s, 'se').value} ${u}`).state, `${id} ${s} ${u}`).toBe('giusta');
    if (contesto !== 'voti') expect(answers(id, s, 'se', `${part(id, s, 'se').value} V`).message, `${id} ${s}`).not.toMatch(/numero puro/);
    expect(answers(id, s, 'q' in variants(id)[s]!.attesi ? 'q' : 'crit', '1,96 V').message).toMatch(/numero puro/);
  });
  for (const u of ['Wh²', 'Wh^2', '(Wh)^2', '(Wh)²']) expect(answers('intervallo-varianza', 0, 's2', `0,0888 ${u}`).state, u).toBe('giusta');
  for (const u of ['persone', 'neolaureati']) expect(answers('numerosita-campione', 0, 'n', `246 ${u}`).state, u).toBe('giusta');
  for (const e of EXERCISES) for (const p of e.instance(0).parts) for (const t of ['boh', '1 boh', '1 kg']) expect(checkPart(p, t).message, `${e.id} ${p.id}`).not.toContain('N/C');
});

test('avviso sulla nota sbagliata accanto alla teoria del test t; congiunzione corretta', () => {
  expect(byId('test-media-sigma-ignota').studyWarning).toMatch(/§19.*0,060.*5,94.*0,026/);
  expect(byId('intervallo-media-sigma-ignota').studyWarning).toMatch(/§10.*992,11.*1000,49.*991,55.*1000,05/);
  const all = seeds('tabella-congiunta').flatMap((s) => byId('tabella-congiunta').instance(s).parts.map((p) => p.label));
  expect(all.some((l) => l.includes('è abbonato ad Alfa ed è abbonato a Beta'))).toBe(true);
  expect(all.join()).not.toMatch(/ e è /);
});

test('una risposta che è il valore atteso arrotondato non riceve avvisi, tranne la media a tre cifre dove non basta', () => {
  const told: string[] = [];
  for (const e of EXERCISES) for (const s of seeds(e.id)) for (const p of e.instance(s).parts) {
    if (p.integer) continue;
    for (const w of [p.value.toFixed(3), p.value.toFixed(4), p.value.toPrecision(3), p.value.toPrecision(4)]) {
      const { state, message } = checkPart(p, w);
      if (state === 'giusta' && message !== 'Giusto.') told.push(`${e.id} ${s} ${p.id} ${w}: ${message}`);
    }
  }
  for (const t of told) expect(t).toMatch(/^intervallo-media-sigma-ignota \d+ media .*ridotto la media a tre cifre/);
  expect(told.length).toBeGreaterThan(0);
  expect(answers('test-media-sigma-ignota', 1, 'p', '0,299').message).toBe('Giusto.');
  expect(answers('test-media-sigma-ignota', 0, 'p', '0,3835').message).toBe('Accettato. Controlla solo di non aver fatto questo errore, che qui dà quasi lo stesso numero: hai usato 12 gradi di libertà: sono n − 1 = 11.');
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
