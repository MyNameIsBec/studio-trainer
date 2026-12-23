import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { CHAPTERS, type CheckResult, type GradeReport } from '@so/shared';
import { compileMonitor, harnessToReport, runHarness, type MonitorExercise } from '../../src/monitor/grader.ts';
import { createMonitorModule, loadMonitorExercises } from '../../src/monitor/module.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { JAVA_BIN, detectSandbox } from '../../src/runner/sandbox.ts';
import { withWorkDir } from '../../src/runner/workdir.ts';

const ROOT = path.join(import.meta.dirname, '../../..');
const CONTENT = path.join(ROOT, 'content');
const ERRATA = fs.readFileSync(path.join(CONTENT, 'ERRATA.md'), 'utf8');
const NOTE_MONITOR = 'Sistemi Operativi/Esercizi/Esercizi - Monitor.md';
const NOTE_SIMULAZIONE = 'Sistemi Operativi/Esercizi/Simulazione Prova Finale.md';
const NOTE_ESAMI = 'Sistemi Operativi/Esercizi/Esami Passati.md';
const SEEDS = [11, 22, 33];

interface Row {
  className: string;
  note: string;
  exam?: string;
  /** Firme fissate dal piano (senza public/synchronized/throws). */
  signatures: string[];
  required: string[];
  /** Eventi che uno stress corretto può non emettere: non richiesti, ma presenti nello scheletro. */
  optional?: string[];
  /** Variante errata → il controllo fallito (nome e messaggio) da cui deve venire la bocciatura, con ogni seed. */
  broken: Record<string, RegExp>;
  /** Altre soluzioni corrette ma strutturalmente diverse: devono passare. */
  correct?: string[];
}

const TABLE: Record<string, Row> = {
  'm01-aeroporto': {
    className: 'Aeroporto', note: NOTE_MONITOR,
    signatures: ['Aeroporto(int piste, int posti)', 'void atterraggio(int id)', 'void fineAtterraggio()', 'void decollo(int id)', 'void fineDecollo()'],
    required: ['RICHIESTA_ATT', 'ATTERRA', 'FINE_ATT', 'RICHIESTA_DEC', 'DECOLLA', 'FINE_DEC'],
    broken: {
      'priorita-ai-decolli': /scenario: pista contesa/,
      'posti-ignorati': /posti a terra|posto a terra/,
      'senza-notify': /deadlock/,
    },
    correct: ['posto-liberato-a-fine-decollo'],
  },
  'm02-barbiere': {
    className: 'Negozio', note: NOTE_MONITOR,
    signatures: ['Negozio(int posti, int barbieri)', 'void entra(int id)', 'void attendiTaglio(int id)', 'int prossimoCliente(int barbiere)',
      'void fineTaglio(int barbiere, int id)', 'void paga(int id)', 'void finePagamento(int id)'],
    required: ['ARRIVA', 'SIEDE', 'TAGLIO', 'FINE_TAGLIO', 'PAGA', 'FINE_PAGA'],
    broken: {
      'divano-lifo': /scenario: ordine di arrivo/,
      'cassa-senza-attesa': /cassa/,
      'taglio-non-atteso': /taglio/,
    },
    correct: ['posto-fino-a-fine-taglio'],
  },
  'm03-chiuse': {
    className: 'Chiusa', note: NOTE_MONITOR,
    signatures: ['Chiusa(int capacita, int[] livelloCanale, int livelloIniziale)', 'void entra(int canale, int id)', 'void esci(int canaleDestinazione, int id)'],
    required: ['ARRIVA', 'ENTRA', 'ESCE'],
    broken: {
      'versione-note': /deadlock|chiusa vuota/,
      'fifo-invertita': /scenario: ordine di arrivo|scavalca/,
      'livello-con-barche-dentro': /livello/,
    },
  },
  'm04-biblioteca': {
    className: 'Biblioteca', note: NOTE_MONITOR,
    signatures: ['Biblioteca(Map<String, Integer> copie, int tavoli, int stanze)', 'boolean prendiLibro(String libro, int id)',
      'void restituisciLibro(String libro, int id)', 'boolean prendiPostazione(int id)', 'void liberaPostazione(boolean stanza, int id)'],
    required: ['LIBRO', 'RESTITUISCE', 'LIBERA'], optional: ['NO_LIBRO', 'STANZA', 'TAVOLO'],
    broken: {
      'prima-i-tavoli': /stanza/,
      'copie-non-scalate': /copi/,
      'libera-il-tipo-sbagliato': /scenario: attesa di una postazione|tavoli|stanz/,
    },
    correct: ['passaggio-diretto'],
  },
  'm05-pizzeria': {
    className: 'Pizzeria', note: NOTE_MONITOR,
    signatures: ['Pizzeria(int forni, int postazioni)', 'void ordina(int id)', 'void ritira(int id)', 'int stendi()', 'int condisci()',
      'void inforna(int id)', 'void sforna(int id)'],
    required: ['ORDINE', 'STESA', 'CONDITA', 'INFORNATA', 'SFORNATA', 'RITIRATA'],
    broken: {
      'postazione-fino-a-sfornata': /postazione/,
      'ritira-una-pizza-qualunque': /pizza/,
      'forno-non-atteso': /forn/,
    },
  },
  'm06-cinema': {
    className: 'Cinema', note: NOTE_MONITOR,
    signatures: ['Cinema(int postiPerZona, int maxCoda)', 'boolean entraInCoda(int zona, int id)', 'int compra(int zona, int quanti, int id)'],
    required: ['CODA', 'COMPRA'], optional: ['RIFIUTATO'],
    broken: {
      'versione-note': /scenario: turno/,
      'coda-oltre-il-massimo': /coda/,
      'posti-in-negativo': /biglietti|posti/,
    },
  },
  'm07-checkin': {
    className: 'CheckIn', note: NOTE_SIMULAZIONE,
    signatures: ['CheckIn(int n)', 'void richiediAssistito(boolean gruppo, boolean grande, int id)', 'void richiediSelfDrop(int id)',
      'void rilasciaAssistito()', 'void rilasciaSelfDrop()'],
    required: ['RICHIESTA', 'ASSISTITO', 'SELFDROP', 'RILASCIO_A', 'RILASCIO_S'],
    broken: {
      'fifo-senza-priorita': /scenario: .*gruppo/,
      'grandi-come-ordinari': /scenario: .*grande/,
      'postazioni-non-divise': /assistit|self-drop/,
    },
    correct: ['passaggio-diretto'],
  },
  'm08-piscina': {
    className: 'Piscina', note: NOTE_ESAMI, exam: 'Prova finale 11/06/2026',
    signatures: ['Piscina(int M, int N, int C1, int C2)', 'int entra(int clienteId, boolean abbonato, boolean preferisceVeloce)',
      'void esci(int clienteId, int corsiaCodificata)'],
    required: ['RICHIESTA', 'ENTRA', 'ESCE'],
    broken: {
      'senza-priorita-abbonati': /scenario: .*abbonato/,
      'occasionale-cambia-tipo': /occasionale/,
      'capienza-scambiata': /corsia/,
    },
    correct: ['passaggio-diretto'],
  },
  'm09-ospedale': {
    className: 'Ospedale', note: NOTE_ESAMI, exam: 'Secondo appello 2026',
    signatures: ['Ospedale(int medici)', 'void visitaUrgente(int id)', 'void visitaProgrammata(int numero, int id)', 'void visitaNonUrgente(int id)', 'void fineVisita(int id)'],
    required: ['ARRIVA', 'VISITA', 'FINE'],
    broken: {
      'urgenti-come-non-urgenti': /scenario: .*urgente/,
      'programmati-in-ordine-di-arrivo': /numero/,
      'programmati-prima-degli-urgenti': /scenario: .*programmato/,
    },
    correct: ['passaggio-diretto'],
  },
  'm10-ponte': {
    className: 'Ponte', note: NOTE_ESAMI, exam: 'Terzo appello 2026',
    signatures: ['Ponte(int P)', 'void entra(int senso, boolean speciale, int id)', 'void esci(int senso, int id)'],
    required: ['ARRIVA', 'ENTRA', 'ESCE'], optional: ['CAMBIO'],
    broken: {
      'speciali-senza-precedenza': /scenario: .*speciale/,
      'senza-limite-per-turno': /scenario: .*P ingressi/,
      'cambio-con-veicoli-sul-ponte': /senso/,
    },
    correct: ['passaggio-diretto'],
  },
  'm11-autonoleggio': {
    className: 'Autonoleggio', note: NOTE_ESAMI, exam: 'Compito completo 26/06/2025',
    signatures: ['Autonoleggio(int sportelli, int mA, int mB)', 'char noleggia(int id, boolean premium, int passeggeri)', 'void lasciaSportello(int id)',
      'void riconsegna(int id, char categoria)'],
    required: ['RICHIESTA', 'NOLEGGIO', 'LASCIA', 'RICONSEGNA'],
    broken: {
      'senza-priorita-premium': /scenario: .*premium/,
      'premium-senza-classe-superiore': /scenario: .*superiore/,
      'sportello-tenuto-in-attesa': /deadlock|sportello/,
    },
    correct: ['passaggio-diretto'],
  },
  'm12-autonoleggio-riconsegna': {
    className: 'AutonoleggioRiconsegna', note: NOTE_ESAMI, exam: 'Compito completo 10/07/2023',
    signatures: ['AutonoleggioRiconsegna(int sportelli, int mA, int mB)', 'char noleggia(int id, boolean premium, int passeggeri)', 'void lasciaSportello(int id)',
      'void riconsegna(int id, char categoria)'],
    required: ['RICHIESTA', 'NOLEGGIO', 'LASCIA', 'RICHIESTA_RICONSEGNA', 'RICONSEGNA'],
    broken: {
      'riconsegne-senza-precedenza': /scenario: .*riconsegna/,
      'sportello-tenuto-in-attesa': /deadlock|sportello/,
      'riconsegna-senza-sportello': /sportell/,
    },
    correct: ['passaggio-diretto'],
  },
  'm13-scambio': {
    className: 'Scambio', note: NOTE_ESAMI, exam: 'Compito completo 26/06/2023',
    signatures: ['Scambio()', 'void entra(int direzione, int binario, char categoria, int id)', 'void esci(int id)'],
    required: ['ARRIVA', 'ENTRA', 'ESCE'],
    broken: {
      'fifo-senza-priorita': /scenario: SUD prima di NORD/,
      'binario-prima-della-direzione': /scenario: .*direzione/,
      'senza-notify': /deadlock/,
    },
    correct: ['passaggio-diretto'],
  },
};
const IDS = Object.keys(TABLE);

const executor = createExecutor(await detectSandbox());
const mod = createMonitorModule(CONTENT, executor);
const exercises = new Map(loadMonitorExercises(path.join(CONTENT, 'monitor')).map(({ ex, dir }) => [ex.id, { ex, dir }]));
// Marcatore unico (F3): nessuna JVM dei test deve sopravvivere.
const marker = `so-content-monitor-${process.pid}`;
afterAll(() => {
  const left = spawnSync('pgrep', ['-f', marker], { encoding: 'utf8' }).stdout.trim();
  spawnSync('pkill', ['-KILL', '-f', marker]);
  expect(left, 'JVM rimaste in esecuzione').toBe('');
});

const get = (id: string): { ex: MonitorExercise; dir: string } => {
  const it = exercises.get(id);
  if (!it) throw new Error(`manca content/monitor/${id}`);
  return it;
};
const rd = (id: string, f: string): string => fs.readFileSync(path.join(get(id).dir, f), 'utf8');
const sourceOf = (id: string, variant: string): string => rd(id, path.join(variant, `${TABLE[id]!.className}.java`));
const skeletonOf = (id: string): string => sourceOf(id, '.');
const testOf = (id: string): string => rd(id, `${TABLE[id]!.className}Test.java`);
const subdirs = (id: string, d: string): string[] => {
  const p = path.join(get(id).dir, d);
  return fs.existsSync(p) ? fs.readdirSync(p).sort() : [];
};

/** Compila una volta e corregge con ogni seed (F25: stesso codice del correttore, esecuzioni in parallelo). */
async function gradeSeeds(id: string, source: string, seeds: number[]): Promise<GradeReport[]> {
  const { ex, dir } = get(id);
  const deps = { executor, javaBin: JAVA_BIN!, jvmProperties: { 'so.marker': marker } };
  return withWorkDir([], async (build) => {
    const c = await compileMonitor(build, ex, dir, source, deps);
    if (!c.ok) throw new Error(`${id}: non compila\n${c.output}`);
    return Promise.all(seeds.map(async (seed) => {
      const { h, run } = await runHarness(build, ex, seed, deps);
      return harnessToReport(ex, h, run);
    }));
  });
}
const failed = (r: GradeReport): CheckResult[] => r.checks.filter((c) => !c.passed);
const describeFailure = (r: GradeReport): string => failed(r).map((c) => `${c.name}: ${c.message}`).join('\n');
const eventTypes = (src: string): string[] => [...new Set([...src.matchAll(/Traccia\.evento\("([A-Z_]+)"/g)].map((m) => m[1]!))].sort();
/** Codice senza commenti, spazi normalizzati: per cercare le firme. */
const flat = (src: string): string => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ' ').replace(/\s+/g, ' ');

describe('catalogo', () => {
  test('13 monitor, 6 d\'esame', () => {
    expect(mod.list().map((e) => e.id)).toEqual(IDS);
    expect(mod.list()).toHaveLength(13);
    expect(mod.list().filter((e) => e.exam)).toHaveLength(6);
  });
  test('ERRATA.md: ogni voce m* ha un esercizio e il formato richiesto', () => {
    const sections = ERRATA.split(/^## /m).slice(1).filter((s) => /^m\d\d/.test(s));
    expect(sections.length).toBeGreaterThan(0);
    for (const s of sections) {
      const h = /^(m\d\d-[a-z0-9-]+) — (.+?) § (.+)$/m.exec(s);
      expect(h, s.slice(0, 60)).not.toBeNull();
      expect(IDS).toContain(h![1]);
      for (const f of ['- **Nelle note:**', '- **Corretto in content/:**', '- **Motivo:**']) expect(s, h![1]).toContain(f);
    }
  });
});

describe.each(IDS)('%s: contenuto', (id) => {
  const row = TABLE[id]!;
  test('exercise.json: parametri del piano, fonte ed errata', () => {
    const { ex } = get(id);
    expect(ex.className).toBe(row.className);
    expect(ex.testClass).toBe(`${row.className}Test`);
    expect(ex.chapter).toBe(11);
    expect(CHAPTERS[10]!.title).toMatch(/Concorrente/);
    expect(ex.exam).toBe(row.exam);
    expect(ex.requiredEvents).toEqual(row.required);
    expect(ex.source.note).toBe(row.note);
    expect(ex.source.section.length).toBeGreaterThan(5);
    expect(ex.originalTrace.length).toBeGreaterThan(100);
    expect(ex.notes.length).toBeGreaterThanOrEqual(3);
    expect(ex.notes.join(' ')).toMatch(/while/);
    expect(ex.notes.join(' ')).toMatch(/notifyAll/);
    expect(ex.notes.join(' ')).toMatch(/starvation|posticipazione/i);
    expect(ERRATA.split(/^## /m).filter((s) => s.startsWith(`${id} —`)).length, `voci in ERRATA.md per ${id}`).toBe(ex.errata.length);
  });
  test('scheletro: firme fissate, TODO, chiamate Traccia.evento già al loro posto', () => {
    const code = flat(skeletonOf(id));
    for (const s of row.signatures) expect(code, s).toContain(`public ${/^[A-Z]\w*\(/.test(s) ? '' : 'synchronized '}${s}`);
    expect(skeletonOf(id)).toContain('// TODO');
    expect(eventTypes(skeletonOf(id))).toEqual([...row.required, ...(row.optional ?? [])].sort());
    // una chiamata per riga, da sola (il test F23 toglie righe intere) e con l'avviso
    for (const l of skeletonOf(id).split('\n').filter((x) => x.includes('Traccia.evento('))) {
      expect(l).toMatch(/^\s+Traccia\.evento\(.*\); \/\/ non rimuovere: serve alla correzione$/);
    }
  });
  test('traccia: firme, eventi e regole verificate', () => {
    const t = rd(id, 'trace.md');
    for (const s of row.signatures) expect(t.replace(/ throws InterruptedException/g, ''), s).toContain(s);
    for (const e of [...row.required, ...(row.optional ?? [])]) expect(t, e).toContain(`\`${e}`);
    for (const h of ['## Firme', '## Regole', '## Eventi', '## Come viene corretto']) expect(t).toContain(h);
    if (row.exam) expect(t).toContain(row.exam);
  });
  test('classe di test: un solo tipo top-level, niente sleep, monitor mai in campi statici', () => {
    const t = testOf(id);
    // lib precede work nel classpath: un secondo tipo top-level oscurerebbe la classe omonima dello studente
    const top = [...t.matchAll(/^(?:(?:public|final|abstract|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record|@interface)\s+(\w+)/gm)].map((m) => m[1]);
    expect(top).toEqual([`${row.className}Test`]);
    expect(t).toMatch(new RegExp(`class ${row.className}Test extends Harness`));
    expect(t).not.toMatch(/\bsleep\s*\(/);
    expect(t).not.toMatch(/static\s*\{/);
    expect(t).not.toMatch(new RegExp(`static[^(\\n]*=\\s*new ${row.className}\\(`));
  });
  test('varianti presenti: ≥ 2 errate, quelle corrette in più', () => {
    expect(subdirs(id, 'broken')).toEqual(Object.keys(row.broken).sort());
    expect(subdirs(id, 'broken').length).toBeGreaterThanOrEqual(2);
    expect(subdirs(id, 'corrette')).toEqual([...(row.correct ?? [])].sort());
  });
});

describe.runIf(JAVA_BIN !== null).each(IDS)('%s', { timeout: 300_000 }, (id) => {
  const row = TABLE[id]!;
  test.each(['solution', 'alt', ...(row.correct ?? []).map((v) => `corrette/${v}`)])('%s: pass su 3 seed', async (v) => {
    for (const r of await gradeSeeds(id, sourceOf(id, v), SEEDS)) {
      expect(describeFailure(r)).toBe('');
      expect(r.outcome).toBe('pass');
      expect(r.warnings).toEqual([]);
    }
  });
  test('scheletro compila e fallisce', async () => {
    const r = await mod.grade(id, skeletonOf(id));
    expect(r.compileOutput).toBeUndefined();
    expect(r.outcome).toBe('fail');
    expect(describeFailure(r)).not.toContain('rimossa dallo scheletro');
  });
  test.each(Object.entries(row.broken))('broken/%s: fallisce su 3 seed per il motivo previsto', async (b, why) => {
    for (const r of await gradeSeeds(id, sourceOf(id, `broken/${b}`), SEEDS)) {
      expect(r.outcome, describeFailure(r)).toBe('fail');
      // solo la prima riga: gli eventi e il dump in coda conterrebbero parole qualsiasi
      const c = failed(r)[0]!;
      expect(`${c.name}: ${c.message.split('\n')[0]}`).toMatch(why);
    }
  });
  test('soluzione senza le chiamate Traccia.evento del primo tipo richiesto → fail con messaggio dedicato (F23)', async () => {
    const type = row.required[0]!;
    const call = `Traccia.evento("${type}"`;
    const src = sourceOf(id, 'solution');
    expect(src).toContain(call);
    const cut = src.split('\n').filter((l) => !l.includes(call)).join('\n');
    const [r] = await gradeSeeds(id, cut, [11]);
    expect(r!.outcome).toBe('fail');
    expect(failed(r!)[0]!.message).toContain(`chiamata a Traccia.evento("${type}") rimossa dallo scheletro`);
  });
});

test.runIf(process.env.SO_SLOW && JAVA_BIN !== null)('100 esecuzioni senza falsi negativi', () => {
  const r = spawnSync('node', ['scripts/verify-monitors.ts', '--runs', '100'], { cwd: ROOT, encoding: 'utf8' });
  console.log(r.stdout);
  expect(r.status, r.stdout + r.stderr).toBe(0);
}, 3_600_000);
