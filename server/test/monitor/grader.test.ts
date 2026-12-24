import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import type { CheckResult, GradeReport } from '@so/shared';
import { gradeMonitor, timedWaitWarning, harnessToReport, type HarnessResult, type MonitorExercise } from '../../src/monitor/grader.ts';
import { createMonitorModule } from '../../src/monitor/module.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { JAVA_TIMEOUT_MS } from '../../src/runner/limits.ts';
import type { RunResult } from '../../src/runner/process.ts';
import { JAVA_BIN, detectSandbox } from '../../src/runner/sandbox.ts';

const executor = createExecutor(await detectSandbox());
const repo = join(import.meta.dirname, '../../..');
const libDir = join(repo, 'content/monitor/_lib');
const fixtures = join(import.meta.dirname, '../fixtures');
const dir = join(fixtures, 'monitor/t-mutex');
const prioDir = join(fixtures, 'monitor/t-prio');
// Marcatore unico per esecuzione (F3): nessuna JVM dei test deve sopravvivere.
const marker = `so-mon-grader-${process.pid}`;
const deps = { executor, seed: 1, libDir, jvmProperties: { 'so.marker': marker } };

afterAll(() => {
  const left = spawnSync('pgrep', ['-f', marker], { encoding: 'utf8' }).stdout.trim();
  spawnSync('pkill', ['-KILL', '-f', marker]);
  expect(left, 'JVM rimaste in esecuzione').toBe('');
});

const load = (d: string): MonitorExercise => JSON.parse(readFileSync(join(d, 'exercise.json'), 'utf8')) as MonitorExercise;
const ex = load(dir);
const prio = load(prioDir);
const src = (d: string, variant: string, cls: string): string => readFileSync(join(d, variant, `${cls}.java`), 'utf8');
const sol = src(dir, 'solution', 'Mutex');
const noNotify = src(dir, 'broken/no-notify', 'Mutex');
const noisy = src(dir, 'noisy', 'Mutex');
const slowCorrect = src(prioDir, 'slow', 'Prio');
const find = (r: GradeReport, name: string): CheckResult | undefined => r.checks.find((c) => c.name === name);
const failedChecks = (r: GradeReport): CheckResult[] => r.checks.filter((c) => !c.passed);

describe.runIf(JAVA_BIN !== null)('gradeMonitor (t-mutex)', () => {
  test('soluzione t-mutex → pass', async () => {
    const r = await gradeMonitor(ex, dir, sol, deps);
    expect(r.outcome).toBe('pass');
    expect(r.kind).toBe('monitor');
    expect(r.exerciseId).toBe('t-mutex');
    expect(r.notices).toEqual([]);
    expect(find(r, 'invarianti')?.passed).toBe(true);
    expect(failedChecks(r)).toEqual([]);
    expect(r.durationMs).toBeGreaterThan(0);
  });

  test('polling senza nessun risveglio → pass con avviso; con un errore l\'avviso non c\'è', async () => {
    const polling = noNotify.replace(/\bwait\(\)/, 'wait(10)');
    expect(polling).not.toBe(noNotify);
    const r = await gradeMonitor(ex, dir, polling, deps);
    expect(r.outcome).toBe('pass');
    expect(r.warnings).toEqual([expect.stringMatching(/^Attesa attiva a intervalli/)]);
    expect((await gradeMonitor(ex, dir, noNotify, deps)).warnings).toEqual([]);
  });

  test('deadlock → fail con controllo "deadlock" e dump', async () => {
    const r = await gradeMonitor(ex, dir, noNotify, deps);
    expect(r.outcome).toBe('fail');
    expect(r.checks.filter((c) => c.name === 'deadlock')).toHaveLength(1);
    const d = find(r, 'deadlock')!;
    expect(d.passed).toBe(false);
    expect(d.message).toMatch(/entra/);
    expect(d.message).toMatch(/Mutex\.entra/);
    expect(d.message).toMatch(/WAITING/);
  });

  test('errore di compilazione → error', async () => {
    const r = await gradeMonitor(ex, dir, 'class Mutex {', deps);
    expect(r.outcome).toBe('error');
    expect(r.compileOutput).toMatch(/Mutex\.java/);
    expect(find(r, 'compilazione')?.passed).toBe(false);
  });

  test('dichiarazione package → notice', async () => {
    const r = await gradeMonitor(ex, dir, `package x;\n${sol}`, deps);
    expect(r.notices.some((n) => n.includes('Rimuovi la dichiarazione package'))).toBe(true);
    // in un package con nome la classe non vede Traccia (package di default): non compila
    expect(r.outcome).toBe('error');
    expect(find(r, 'compilazione')?.passed).toBe(false);
  });

  test('senza dichiarazione package nessun avviso, anche con "package" in un commento', async () => {
    const r = await gradeMonitor(ex, dir, `// niente package qui\n${sol}`, deps);
    expect(r.notices).toEqual([]);
    expect(r.outcome).toBe('pass');
  });

  test('monitor rumoroso: pass e stdout troncato', async () => {
    const r = await gradeMonitor(ex, dir, noisy, deps);
    expect(r.outcome).toBe('pass');
    expect(r.stdoutTruncated).toBe(true);
    expect(Buffer.byteLength(r.stdout ?? '')).toBeLessThanOrEqual(65536);
    expect(r.warnings.some((w) => /troncato a 64 KB/.test(w))).toBe(true);
  });

  test('eccezione nel monitor → fail con stack', async () => {
    const r = await gradeMonitor(ex, dir, src(dir, 'broken/eccezione', 'Mutex'), deps);
    expect(r.outcome).toBe('fail');
    expect(r.infrastructure).toBeUndefined();
    expect(find(r, 'eccezione')?.message).toMatch(/IllegalStateException: entra rotto[\s\S]*Mutex\.entra/);
  });

  test('capacità violata → fail con la finestra di eventi nel messaggio', async () => {
    const r = await gradeMonitor(ex, dir, src(dir, 'broken/capacita', 'Mutex'), deps);
    expect(r.outcome).toBe('fail');
    const f = failedChecks(r)[0]!;
    expect(f.message).toMatch(/Ultimi eventi/);
    expect(f.message).toMatch(/#\d+ \S+ ENTRA \d+/);
  });

  test('F22: -Dso.eventi da requiredEvents → chiamata rimossa segnalata', async () => {
    const noEsce = sol.split('\n').filter((l) => !l.includes('Traccia.evento("ESCE"')).join('\n');
    const r = await gradeMonitor(ex, dir, noEsce, deps);
    expect(r.outcome).toBe('fail');
    expect(find(r, 'eventi richiesti')).toMatchObject({ passed: false });
    expect(find(r, 'eventi richiesti')!.message).toMatch(/^chiamata a Traccia\.evento\("ESCE"\) rimossa dallo scheletro/);
  });

  test('scheletro → fail', async () => {
    const r = await gradeMonitor(ex, dir, readFileSync(join(dir, 'Mutex.java'), 'utf8'), deps);
    expect(r.outcome).toBe('fail');
  });

  test('risultato falsificato dallo studente → mai pass, controllo esplicito', async () => {
    const r = await gradeMonitor(ex, dir, src(dir, 'attacchi/falsifica', 'Mutex'), deps);
    expect(r.outcome).toBe('error');
    expect(find(r, 'risultato del harness')?.passed).toBe(false);
  });

  test('classe System dello studente: il codice fidato è compilato a parte → nessun pass', async () => {
    const r = await gradeMonitor(ex, dir, src(dir, 'attacchi/ombra-system', 'Mutex'), deps);
    expect(r.outcome).not.toBe('pass');
  });

  test('provider JCE dello studente → mai pass; .class della libreria cancellati → verdetto corretto (pass)', async () => {
    expect((await gradeMonitor(ex, dir, src(dir, 'attacchi/provider', 'Mutex'), deps)).outcome).not.toBe('pass');
    const r = await gradeMonitor(ex, dir, src(dir, 'attacchi/cancella-lib', 'Mutex'), deps);
    expect(r.outcome, JSON.stringify(r.checks)).toBe('pass');
  });

  test('System.err dello studente visibile nell\'output anche con un risultato valido', async () => {
    const r = await gradeMonitor(ex, dir, sol.replace('notifyAll();', 'System.err.println("debug esci " + id);\n        notifyAll();'), deps);
    expect(r.outcome).toBe('pass');
    expect(r.stdout).toMatch(/^--- System\.err ---\n(debug esci \d\n)+$/);
    expect(r.stdoutTruncated).toBeUndefined();
  });

  test('classe ausiliaria dello scheletro ridefinita dallo studente: vince quella dello studente', async () => {
    const exDir = mkdtempSync(join(tmpdir(), 'so-mon-aux-'));
    try {
      cpSync(dir, exDir, { recursive: true });
      writeFileSync(join(exDir, 'Mutex.java'), `${readFileSync(join(dir, 'Mutex.java'), 'utf8')}\nclass Contatore {\n    // TODO\n}\n`);
      const withAux = sol.replace('private int dentro = 0;', 'private final Contatore c = new Contatore();')
        .replace('dentro == capacita', 'c.valore() == capacita').replace('dentro++', 'c.piu(1)').replace('dentro--', 'c.piu(-1)')
        + '\nclass Contatore {\n    private int n = 0;\n    int valore() { return n; }\n    void piu(int d) { n += d; }\n}\n';
      const r = await gradeMonitor(ex, exDir, withAux, deps);
      expect(r.outcome, JSON.stringify(r.checks)).toBe('pass');
    } finally {
      rmSync(exDir, { recursive: true, force: true });
    }
  });

  // il codice fidato è compilato contro lo scheletro: una firma cambiata diventa un LinkageError della JVM, da tradurre
  const KEEP = 'non cambiare nome, parametri o tipo di ritorno dello scheletro';
  const ESCI = 'public synchronized void esci(int id)';
  test.each([
    ['metodo rinominato', sol.replace(ESCI, 'public synchronized void uscita(int id)'), `Manca il metodo \`void esci(int)\` in Mutex: ${KEEP}`],
    ['tipo di un parametro cambiato', sol.replace(ESCI, 'public synchronized void esci(long id)').replace('"ESCE", id', '"ESCE", (int) id'),
      `Manca il metodo \`void esci(int)\` in Mutex: ${KEEP}`],
    ['tipo di ritorno cambiato', sol.replace(ESCI, 'public synchronized int esci(int id)').replace('notifyAll();', 'notifyAll();\n        return 0;'),
      `Manca il metodo \`void esci(int)\` in Mutex: ${KEEP}`],
    ['metodo privato', sol.replace(ESCI, 'private synchronized void esci(int id)'), 'Il metodo `void esci(int)` di Mutex non è accessibile'],
    ['metodo statico', sol.replace(ESCI, 'public static void esci(int id)').replace('dentro--;', '').replace('notifyAll();', ''),
      'Il metodo `void esci(int)` di Mutex'],
    ['classe rinominata', sol.replaceAll('public class Mutex', 'class Sala').replace('public Mutex(', 'public Sala('), 'Il sorgente deve definire la classe Mutex'],
    ['costruttore cambiato', sol.replace('public Mutex(int capacita) {\n', 'public Mutex() {\n        int capacita = 2;\n'), 'Manca il costruttore `Mutex(int)`'],
    ['classe astratta', sol.replace('public class Mutex', 'public abstract class Mutex'), 'Mutex'],
  ])('%s → messaggio sulle firme dello scheletro', async (_n, source, message) => {
    expect(source).not.toBe(sol);
    const r = await gradeMonitor(ex, dir, source, deps);
    expect(r.outcome, r.compileOutput).toBe('error');
    const c = find(r, 'firme dello scheletro');
    expect(c?.passed, JSON.stringify(r.checks)).toBe(false);
    expect(c!.message.split('\n')[0]).toContain(message);
    expect(find(r, 'eccezione')).toBeUndefined();
  });

  test('classe public con un altro nome → la compilazione spiega quale classe serve', async () => {
    const r = await gradeMonitor(ex, dir, sol.replace('public class Mutex', 'public class Sala').replace('public Mutex(', 'public Sala('), deps);
    expect(r.outcome).toBe('error');
    expect(find(r, 'compilazione')!.message).toContain("l'unica classe public deve essere Mutex");
  });

  test('java non disponibile → error esplicito', async () => {
    const r = await gradeMonitor(ex, dir, sol, { ...deps, javaBin: null });
    expect(r.outcome).toBe('error');
    expect(find(r, 'java disponibile')?.passed).toBe(false);
  });
});

describe.runIf(JAVA_BIN !== null)('gradeMonitor (t-prio)', () => {
  test('soluzione → pass; priorità invertita → fail sullo scenario', async () => {
    expect((await gradeMonitor(prio, prioDir, src(prioDir, 'solution', 'Prio'), deps)).outcome).toBe('pass');
    // FIFO "al contrario": l'urgente cede ai normali in attesa → lo scenario lo rileva sempre
    const inverted = src(prioDir, 'solution', 'Prio')
      .replace('private int urgentiInAttesa = 0;', 'private int urgentiInAttesa = 0;\n    private int normaliInAttesa = 0;')
      .replace('while (occupato) wait();', 'while (occupato || normaliInAttesa > 0) wait();')
      .replace('while (occupato || urgentiInAttesa > 0) wait();', 'normaliInAttesa++;\n            while (occupato) wait();\n            normaliInAttesa--;');
    const r = await gradeMonitor(prio, prioDir, inverted, deps);
    expect(r.outcome).toBe('fail');
    const s = find(r, "scenario: l'urgente in attesa passa prima del normale arrivato prima")!;
    expect(s.passed).toBe(false);
    expect(s.message).toMatch(/\[0, 1, 2\]/);
  }, 60_000);

  test('scenario su macchina lenta: niente falsi negativi', async () => {
    // fixture con priorità + soluzione corretta che fa Thread.sleep(50) dentro ogni metodo synchronized
    for (const seed of [1, 2, 3]) {
      const r = await gradeMonitor(prio, prioDir, slowCorrect, { ...deps, seed });
      expect(r.outcome, JSON.stringify(r.checks)).toBe('pass');
      expect(r.durationMs).toBeLessThan(JAVA_TIMEOUT_MS + 10_000);
    }
  }, 120_000);
});

describe('harnessToReport', () => {
  const run: RunResult = {
    status: 'ok', exitCode: 0, signal: null, stdout: '', stderr: '', stdoutTruncated: false, stderrTruncated: false, durationMs: 100,
  };
  const h = (over: Partial<HarnessResult>): HarnessResult => ({ esito: 'pass', checks: [], avvisi: [], eventi: [], dump: '', ...over });

  test('harnessToReport senza file e con timeout', () => {
    const r = harnessToReport(ex, null, { ...run, status: 'timeout', exitCode: null, signal: 'SIGKILL' });
    expect(r.checks[0]!.name).toBe('tempo scaduto (20 s)');
    expect(r.checks[0]!.passed).toBe(false);
    expect(r.outcome).toBe('fail');
  });

  test('senza file e senza timeout → error con stderr', () => {
    const r = harnessToReport(ex, null, { ...run, exitCode: 1, stderr: 'Exception in thread "main" java.lang.OutOfMemoryError' });
    expect(r.outcome).toBe('error');
    expect(r.checks).toHaveLength(1);
    expect(r.checks[0]).toMatchObject({ name: 'risultato del harness', passed: false });
    expect(r.checks[0]!.message).toMatch(/OutOfMemoryError/);
  });

  test('java non avviabile → error', () => {
    const r = harnessToReport(ex, null, { ...run, status: 'spawn-error', exitCode: null });
    expect(r.outcome).toBe('error');
    expect(r.checks.some((c) => !c.passed)).toBe(true);
  });

  test('pass: controlli, avvisi → warnings, stdout', () => {
    const r = harnessToReport(ex, h({
      checks: [{ name: 'invarianti', passed: true, message: '5 round di stress senza violazioni' }],
      avvisi: ['possibile starvation di T3'],
    }), { ...run, stdout: 'ciao\n' });
    expect(r).toMatchObject({ outcome: 'pass', kind: 'monitor', exerciseId: 't-mutex', stdout: 'ciao\n', warnings: ['possibile starvation di T3'] });
    expect(r.checks).toEqual([{ name: 'invarianti', passed: true, severity: 'error', message: '5 round di stress senza violazioni' }]);
    expect(r.stdoutTruncated).toBeUndefined();
  });

  test('deadlock: dump nel controllo "deadlock" (uno solo), esito fail', () => {
    const r = harnessToReport(ex, h({
      esito: 'deadlock',
      checks: [{ name: 'deadlock', passed: false, message: 'Nessun progresso per 2 s con thread ancora in attesa' }],
      dump: 'T1 WAITING\n    at java.base/java.lang.Object.wait0(Native Method)\n    at Mutex.entra(Mutex.java:9)\n'
        + '    at MutexTest.lambda$stress$0(MutexTest.java:29)\n    at Harness$Attori.lambda$avvia$0(Harness.java:123)\n',
      eventi: ['#1 T0 ENTRA 0'],
    }), run);
    expect(r.outcome).toBe('fail');
    expect(r.checks.filter((c) => c.name === 'deadlock')).toHaveLength(1);
    // solo i frame dell'esercizio: niente JDK né libreria
    expect(r.checks[0]!.message).toMatch(/Nessun progresso[\s\S]*T1 WAITING\n {4}at Mutex\.entra\(Mutex\.java:9\)\n {4}at MutexTest\.lambda/);
    expect(r.checks[0]!.message).not.toMatch(/Object\.wait0|Harness\$Attori/);
    expect(r.checks[0]!.message).toMatch(/#1 T0 ENTRA 0/);
  });

  test('fail: la finestra di eventi va nel primo controllo fallito', () => {
    const r = harnessToReport(ex, h({
      esito: 'fail',
      checks: [
        { name: 'eventi richiesti', passed: true, message: 'ok' },
        { name: 'invarianti', passed: false, message: '#3 capacità superata' },
      ],
      eventi: ['#1 T0 ENTRA 0', '#2 T1 ENTRA 1', '#3 T2 ENTRA 2'],
    }), run);
    expect(r.outcome).toBe('fail');
    expect(r.checks[0]!.message).toBe('ok');
    expect(r.checks[1]!.message).toMatch(/^#3 capacità superata\n[\s\S]*#1 T0 ENTRA 0\n#2 T1 ENTRA 1\n#3 T2 ENTRA 2$/);
  });

  test('eccezione tipica di un `if` al posto di `while` → causa probabile prima dello stack', () => {
    const report = (message: string): string => harnessToReport(ex, h({ esito: 'error', checks: [{ name: 'eccezione', passed: false, message }] }), run).checks[0]!.message;
    expect(report('Eccezione nel thread T0: java.util.NoSuchElementException\n    at Mutex.entra(Mutex.java:3)'))
      .toMatch(/^Eccezione nel thread T0: java\.util\.NoSuchElementException\nCausa probabile: `if` al posto di `while`.*\n    at Mutex\.entra/);
    expect(report('Eccezione nel thread T0: java.lang.ArrayIndexOutOfBoundsException: Index -1')).toContain('`while`');
    expect(report('Eccezione nel thread T0: java.lang.IllegalMonitorStateException')).toContain('synchronized');
    const npe = (what: string): string => report(`Eccezione nel thread T0: java.lang.NullPointerException: Cannot invoke "java.util.LinkedList.add(Object)" because "${what}" is null`);
    expect(npe('this.coda')).toContain('il campo `coda` non è mai stato inizializzato');
    expect(npe('this.coda')).not.toContain('`while`');
    expect(npe('this.code[<local1>]')).toContain("gli elementi dell'array `code`");
    expect(report('Eccezione nel thread T0: java.lang.NullPointerException: Cannot invoke "java.lang.Integer.intValue()" because the return value of "java.util.LinkedList.peek()" is null')).toContain('`while`');
    expect(report('Eccezione nel thread T0: java.lang.IllegalStateException: x')).not.toContain('Causa probabile');
  });

  test('timedWaitWarning: polling, attesa a tempo che può coprire un segnale mancante, aging legittimo', () => {
    const polling = /^Attesa attiva a intervalli/, timed = /^Attesa a tempo/;
    expect(timedWaitWarning('while (occupato) wait(10);')).toMatch(polling);
    expect(timedWaitWarning('while (occupato) { Thread.sleep(5); } // poi notifyAll()')).toMatch(polling);
    expect(timedWaitWarning('while (occupato) wait(500); } void esci() { notifyAll(); }')).toMatch(timed);
    expect(timedWaitWarning('while (occupato) c.await(5, MILLISECONDS); } void esci() { c.signalAll(); }')).toMatch(timed);
    expect(timedWaitWarning('long t0 = System.nanoTime(); while (occupato) wait(500); } void esci() { notifyAll(); }')).toBeNull();
    expect(timedWaitWarning('while (occupato) n = c.awaitNanos(n); } void esci() { c.signalAll(); }')).toBeNull();
    expect(timedWaitWarning('while (occupato) if (!c.await(2, SECONDS)) vecchio = true; } void esci() { c.signalAll(); }')).toBeNull();
    expect(timedWaitWarning('while (occupato) wait();')).toBeNull();
  });

  test('esito error del harness → fail; output troncato → avviso e flag', () => {
    const r = harnessToReport(ex, h({ esito: 'error', checks: [{ name: 'eccezione', passed: false, message: 'Eccezione nel thread T0: boom' }] }),
      { ...run, stdoutTruncated: true });
    expect(r.outcome).toBe('fail');
    expect(r.stdoutTruncated).toBe(true);
    expect(r.warnings).toContain('output troncato a 64 KB');
  });

  test('risultato firmato "pass" ma JVM scaduta o uccisa → mai pass', () => {
    const ok = h({ checks: [{ name: 'invarianti', passed: true, message: 'ok' }] });
    const t = harnessToReport(ex, ok, { ...run, status: 'timeout', exitCode: null, signal: 'SIGKILL' });
    expect(t.outcome).toBe('fail');
    expect(t.checks[0]).toMatchObject({ name: 'tempo scaduto (20 s)', passed: false });
    // dentro systemd-run/bwrap un SIGKILL arriva come codice 137
    for (const killed of [{ exitCode: null, signal: 'SIGKILL' }, { exitCode: 137, signal: null }]) {
      const k = harnessToReport(ex, ok, { ...run, ...killed });
      expect(k.outcome).toBe('error');
      expect(k.checks[0]).toMatchObject({ name: 'risultato del harness', passed: false });
    }
    // un esito negativo già firmato resta tale, coi suoi controlli
    const d = harnessToReport(ex, h({ esito: 'fail', checks: [{ name: 'invarianti', passed: false, message: 'no' }] }), { ...run, exitCode: 137 });
    expect(d.outcome).toBe('fail');
    expect(d.checks.map((c) => c.name)).toContain('invarianti');
  });

  test('stderr in coda a stdout con etichetta, entro 64 KB e col flag corretto', () => {
    const rep = (over: Partial<RunResult>): GradeReport => harnessToReport(ex, h({}), { ...run, ...over });
    expect(rep({ stdout: 'a', stderr: 'b\n' }).stdout).toBe('a\n--- System.err ---\nb\n');
    expect(rep({ stdout: 'a', stderr: 'b\n' }).stdoutTruncated).toBeUndefined();
    expect(rep({ stdout: 'a', stderr: 'b', stderrTruncated: true }).stdoutTruncated).toBe(true);
    // stdout pieno: lo stderr resta visibile, tagli su caratteri interi
    const full = rep({ stdout: 'è'.repeat(32768), stderr: 'debug finale\n' });
    expect(Buffer.byteLength(full.stdout!)).toBeLessThanOrEqual(65536);
    expect(full.stdout).toMatch(/^è+\n--- System\.err ---\ndebug finale\n$/);
    expect(full.stdoutTruncated).toBe(true);
    expect(full.warnings).toContain('output troncato a 64 KB');
    // entrambi pieni: metà ciascuno
    const both = rep({ stdout: 'o'.repeat(65536), stderr: 'e'.repeat(65536) });
    expect(Buffer.byteLength(both.stdout!)).toBeLessThanOrEqual(65536);
    expect(both.stdout!.split('o').length).toBeGreaterThan(30000);
    expect(both.stdout!.split('e').length).toBeGreaterThan(30000);
  });

  test('errore di linkage: anche nello stderr senza risultato; mai per una classe che non si inizializza', () => {
    const early = harnessToReport(ex, null, { ...run, exitCode: 1, stderr: 'Error: Unable to initialize main class MutexTest\nCaused by: java.lang.NoClassDefFoundError: Mutex\n' });
    expect(early.outcome).toBe('error');
    expect(early.checks[0]).toMatchObject({ name: 'firme dello scheletro', passed: false });
    expect(early.checks[0]!.message).toMatch(/^Il sorgente deve definire la classe Mutex/);
    const init = 'Eccezione nel thread T1: java.lang.NoClassDefFoundError: Could not initialize class Mutex\n    at MutexTest.x(MutexTest.java:1)';
    const r = harnessToReport(ex, h({ esito: 'error', checks: [{ name: 'eccezione', passed: false, message: init }] }), run);
    expect(r.checks[0]).toMatchObject({ name: 'eccezione', message: init });
  });

  test('firme: tipi senza package', () => {
    const msg = "Eccezione nel thread T1: java.lang.NoSuchMethodError: 'boolean Mutex.prendi(java.lang.String, java.util.Map, int[])'";
    const r = harnessToReport(ex, h({ esito: 'error', checks: [{ name: 'eccezione', passed: false, message: msg }] }), run);
    expect(r.checks[0]!.message).toMatch(/^Manca il metodo `boolean prendi\(String, Map, int\[\]\)` in Mutex/);
  });

  test('esito incoerente (pass con un controllo fallito, fail senza controlli falliti) → mai pass', () => {
    expect(harnessToReport(ex, h({ checks: [{ name: 'x', passed: false, message: 'no' }] }), run).outcome).toBe('fail');
    const r = harnessToReport(ex, h({ esito: 'fail', checks: [] }), run);
    expect(r.outcome).toBe('fail');
    expect(r.checks.some((c) => !c.passed)).toBe(true);
  });
});

describe('createMonitorModule', () => {
  const mod = createMonitorModule(fixtures, executor); // libreria: quella dell'app

  test('elenco, vista, soluzione, capitolo', () => {
    expect(mod.kind).toBe('monitor');
    expect(mod.list().map((e) => e.id)).toEqual(expect.arrayContaining(['t-mutex', 't-prio']));
    expect(mod.list().find((e) => e.id === 't-mutex')).toEqual({ id: 't-mutex', kind: 'monitor', title: 'Sala con capacità 2', chapter: 11, family: 'monitor', study: ['11.2'] });
    const v = mod.view('t-prio')!;
    expect(v).toMatchObject({ kind: 'monitor', language: 'java', fileName: 'Prio.java', chapter: 11 });
    expect(v.starter).toContain('// TODO');
    expect(v.trace).toMatch(/^# Sportello/);
    expect(v.source.link).toMatch(/^obsidian:\/\/open\?vault=AppuntiObsidian&file=/);
    expect(mod.solution('t-mutex')!.code).toContain('notifyAll()');
    expect(mod.solution('t-mutex')!.notes.length).toBeGreaterThan(0);
    expect(mod.chapterOf('t-prio')).toBe(11);
    expect(mod.view('nessuno')).toBeNull();
    expect(mod.solution('nessuno')).toBeNull();
    expect(mod.chapterOf('nessuno')).toBeNull();
  });

  test.runIf(JAVA_BIN !== null)('grade: soluzione → pass; id inesistente → errore', async () => {
    expect((await mod.grade('t-mutex', sol)).outcome).toBe('pass');
    await expect(mod.grade('nessuno', sol)).rejects.toThrow(/nessuno/);
  });

  test('senza JDK il modulo lo dice; con, non manca niente', () => {
    expect(createMonitorModule(fixtures, executor, { javaBin: null }).missingTools).toEqual(['jdk']);
    expect(createMonitorModule(fixtures, executor, { javaBin: '/jdk/bin' }).missingTools).toEqual([]);
  });

  test('cartella monitor assente → elenco vuoto', () => {
    expect(createMonitorModule(join(fixtures, 'non-esiste'), executor).list()).toEqual([]);
  });
});
