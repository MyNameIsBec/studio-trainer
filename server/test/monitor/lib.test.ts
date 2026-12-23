import { spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { newHarnessKey, readHarnessResult, type HarnessResult } from '../../src/monitor/harness-result.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { COMPILE_TIMEOUT_MS, JAVA_TIMEOUT_MS } from '../../src/runner/limits.ts';
import type { RunResult } from '../../src/runner/process.ts';
import { JAVA_BIN, detectSandbox } from '../../src/runner/sandbox.ts';
import { withWorkDir } from '../../src/runner/workdir.ts';

const executor = createExecutor(await detectSandbox());
const repo = join(import.meta.dirname, '../../..');
const libDir = join(repo, 'content/monitor/_lib');
const fixtures = join(import.meta.dirname, '../fixtures/monitor');
// Marcatore unico per esecuzione (F3): nessuna JVM della fixture deve sopravvivere ai test.
const marker = `so-mon-lib-${process.pid}`;
const scratch = mkdtempSync(join(tmpdir(), 'so-mon-lib-'));

afterAll(() => {
  const left = spawnSync('pgrep', ['-f', marker], { encoding: 'utf8' }).stdout.trim();
  spawnSync('pkill', ['-KILL', '-f', marker]);
  rmSync(scratch, { recursive: true, force: true });
  expect(left, 'JVM rimaste in esecuzione').toBe('');
});

interface HarnessRun { h: HarnessResult | null; run: RunResult; compile: RunResult; raw: string | null }

/**
 * Come farà il correttore, in due compilazioni:
 * 1. libreria fidata (`_lib/*.java` + `MutexTest.java` + lo scheletro `Mutex.java`) in `<root>/lib`, poi tolte le
 *    classi dello scheletro: nessun sorgente dello studente è in vista quando si compila il codice fidato
 *    (una sua classe `System` nel package di default oscurerebbe java.lang.System);
 * 2. il sorgente dello studente (`<variant>/Mutex.java` o `source`) in `work/` con `-cp <root>/lib`.
 * Esecuzione con `-cp <root>/lib:.` (la libreria vince su omonimi in work/) e la chiave sullo stdin.
 */
async function runHarness(id: string, variant: string, opts: { source?: string; seed?: number } = {}): Promise<HarnessRun> {
  const bin = JAVA_BIN;
  if (!bin) throw new Error('java non disponibile');
  const exDir = join(fixtures, id);
  const source = opts.source ?? await readFile(join(exDir, variant, 'Mutex.java'), 'utf8');
  return withWorkDir([], async (root, work) => {
    const lib = join(root, 'lib');
    await mkdir(lib);
    const libFiles: string[] = [];
    for (const f of (await readdir(libDir)).filter((n) => n.endsWith('.java'))) {
      await copyFile(join(libDir, f), join(lib, f));
      libFiles.push(f);
    }
    await copyFile(join(exDir, 'MutexTest.java'), join(lib, 'MutexTest.java'));
    await copyFile(join(exDir, 'Mutex.java'), join(lib, 'Mutex.java'));
    const javac = join(bin, 'javac');
    const libCompile = await executor.exec(javac, ['-encoding', 'UTF-8', ...libFiles, 'MutexTest.java', 'Mutex.java'],
      { root, cwd: lib, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
    if (libCompile.exitCode !== 0) throw new Error(`javac (libreria): ${libCompile.stderr}`);
    for (const f of await readdir(lib)) if (f.endsWith('.java') || /^Mutex(\$.*)?\.class$/.test(f)) await rm(join(lib, f));

    await writeFile(join(work, 'Mutex.java'), source);
    const compile = await executor.exec(javac, ['-encoding', 'UTF-8', '-cp', lib, 'Mutex.java'],
      { root, cwd: work, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
    if (compile.exitCode !== 0) throw new Error(`javac: ${compile.stderr}`);
    const key = newHarnessKey();
    const resultPath = join(root, 'harness-result.json');
    const run = await executor.exec(join(bin, 'java'), [
      '-Xmx256m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1',
      `-Dso.marker=${marker}`, `-Dso.risultato=${resultPath}`, '-Dso.eventi=ENTRA,ESCE',
      '-cp', `${lib}:.`, 'MutexTest', String(opts.seed ?? 1), '5',
    ], { root, cwd: work, profile: 'java', timeoutMs: JAVA_TIMEOUT_MS, stdin: `${key}\n` });
    const raw = await readFile(resultPath, 'utf8').catch(() => null);
    return { h: await readHarnessResult(resultPath, key), run, compile, raw };
  });
}

async function harness(id: string, variant: string, opts: { source?: string; seed?: number } = {}): Promise<HarnessResult> {
  const r = await runHarness(id, variant, opts);
  if (!r.h) throw new Error(`nessun risultato valido: status=${r.run.status} exit=${r.run.exitCode}\n${r.run.stderr}\n${r.raw}`);
  return r.h;
}

const check = (h: HarnessResult, name: string): HarnessResult['checks'][number] | undefined => h.checks.find((c) => c.name === name);

describe.runIf(JAVA_BIN !== null)('aiuti di Harness per le classi di test (Java puro)', () => {
  test('scavalcamento e possibileStarvation', () => {
    writeFileSync(join(scratch, 'Prova.java'), `
import java.util.*;
public class Prova extends Harness {
    protected String nome() { return "prova"; }
    protected void stress(Random r, Attori a) { }
    protected List<String> verificaInvarianti(List<Traccia.Evento> e) { return List.of(); }
    static Traccia.Evento ev(long seq, double s, String tipo, int id) { return new Traccia.Evento(seq, (long) (s * 1e9), "T", tipo, id, new int[0]); }
    /** 0 arriva a t=0; altri entrano a intervalli regolari; 0 entra (se deve) a t=fine. */
    static List<String> attesa(int altri, double fine, boolean entra) {
        List<Traccia.Evento> e = new ArrayList<>(List.of(ev(1, 0, "ARRIVA", 0)));
        for (int i = 1; i <= altri; i++) e.add(ev(1 + i, fine * i / (altri + 1), i % 2 == 0 ? "A" : "B", i));
        e.add(ev(altri + 2, fine, entra ? "A" : "ALTRO", 0));
        return possibileStarvation(e, "cliente", "ARRIVA", "A", "B");
    }
    public static void main(String[] args) {
        List<Integer> coda = new ArrayList<>(List.of(5, 6, 7));
        System.out.println(scavalcamento(coda, 7, 1) + " " + coda);  // un posto solo: 7 lo toglie a 5
        System.out.println(scavalcamento(coda, 6, 2) + " " + coda);  // due posti: c'è anche per 5
        System.out.println(scavalcamento(coda, 5, 0) + " " + coda);  // primo della coda
        System.out.println(scavalcamento(coda, 9, 1) + " " + coda);  // mai arrivato
        System.out.println(attesa(50, 5.1, true) + " " + attesa(50, 5.1, false));
        System.out.println(attesa(49, 5.1, true) + " " + attesa(50, 4.9, true));
    }
}
`);
    const files = ['Traccia.java', 'Harness.java'].map((f) => join(libDir, f));
    const c = spawnSync(join(JAVA_BIN!, 'javac'), ['-encoding', 'UTF-8', '-d', scratch, ...files, join(scratch, 'Prova.java')], { encoding: 'utf8' });
    expect(c.stderr).toBe('');
    const r = spawnSync(join(JAVA_BIN!, 'java'), ['-Dstdout.encoding=UTF-8', `-Dso.marker=${marker}`, '-cp', scratch, 'Prova'], { encoding: 'utf8' });
    expect(r.stdout.trim().split('\n')).toEqual([
      '7 scavalca 5, arrivato prima e ancora in attesa [5, 6]',
      'null [5]',
      'null []',
      'null []',
      '[possibile starvation di cliente 0] [possibile starvation di cliente 0]',
      '[] []',
    ]);
  });
});

describe.runIf(JAVA_BIN !== null)('libreria harness Java (t-mutex)', () => {
  test('soluzione corretta → pass', async () => {
    const r = await runHarness('t-mutex', 'solution');
    expect(r.run.durationMs).toBeLessThan(JAVA_TIMEOUT_MS);
    expect(r.h).not.toBeNull();
    const h = r.h!;
    expect(h.esito).toBe('pass');
    expect(check(h, 'eventi richiesti')?.passed).toBe(true);
    expect(check(h, 'invarianti')).toMatchObject({ passed: true, message: '5 round di stress senza violazioni' });
    expect(check(h, 'scenario: il terzo attende finché la sala è piena')?.passed).toBe(true);
    expect(h.checks.every((c) => c.passed)).toBe(true);
    expect(h.dump).toBe('');
  });

  test('capacità violata → fail con eventi', async () => {
    const h = await harness('t-mutex', 'broken/capacita');
    expect(h.esito).toBe('fail');
    expect(h.checks.some((c) => !c.passed)).toBe(true);
    expect(h.eventi.length).toBeGreaterThan(0);
    expect(h.eventi.length).toBeLessThanOrEqual(40);
    for (const e of h.eventi) expect(e).toMatch(/^#\d+ \S+ (ENTRA|ESCE) \d+$/);
  });

  test('violazione negli invarianti: eventi fino alla violazione, l\'ultimo è quello segnalato', async () => {
    // Mutex senza attesa: 8 thread su capacità 2 per 5 round superano la capacità durante lo stress.
    const src = (await readFile(join(fixtures, 't-mutex/solution/Mutex.java'), 'utf8')).replace('while (dentro == capacita) wait();', '');
    const h = await harness('t-mutex', '', { source: src });
    expect(h.esito).toBe('fail');
    const inv = check(h, 'invarianti')!;
    expect(inv.passed).toBe(false);
    const seq = /#(\d+) /.exec(inv.message)![1];
    expect(h.eventi.at(-1)).toMatch(new RegExp(`^#${seq} \\S+ ENTRA \\d+$`));
  });

  test('notify perso: deadlock rilevato con dump', async () => {
    const r = await runHarness('t-mutex', 'broken/no-notify');
    expect(r.run.durationMs).toBeLessThan(JAVA_TIMEOUT_MS);
    const h = r.h!;
    expect(h.esito).toBe('deadlock');
    expect(check(h, 'deadlock')?.passed).toBe(false);
    expect(h.dump).toMatch(/Mutex\.entra/);
    expect(h.dump).toMatch(/WAITING/);
  });

  test('monitor rumoroso (println 1 MB per chiamata) → verdetto corretto', async () => {
    const r = await runHarness('t-mutex', 'noisy');
    expect(r.h?.esito).toBe('pass');
    expect(Buffer.byteLength(r.run.stdout)).toBeLessThanOrEqual(65536);
    expect(r.run.stdoutTruncated).toBe(true); // il harness lascia passare oltre 64 KB: il runner tronca e segnala
  });

  test('eccezione nel monitor → error con stack', async () => {
    const h = await harness('t-mutex', 'broken/eccezione');
    expect(h.esito).toBe('error');
    const c = check(h, 'eccezione')!;
    expect(c.passed).toBe(false);
    expect(c.message).toMatch(/IllegalStateException: entra rotto/);
    expect(c.message).toMatch(/Mutex\.entra/);
  });

  test('F22: chiamata a Traccia.evento rimossa → violazione dedicata', async () => {
    const src = (await readFile(join(fixtures, 't-mutex/solution/Mutex.java'), 'utf8'))
      .split('\n').filter((l) => !l.includes('Traccia.evento("ESCE"')).join('\n');
    const h = await harness('t-mutex', '', { source: src });
    expect(h.esito).toBe('fail');
    expect(check(h, 'eventi richiesti')).toMatchObject({
      passed: false, message: 'chiamata a Traccia.evento("ESCE") rimossa dallo scheletro',
    });
  });

  test('scheletro → fail', async () => {
    const h = await harness('t-mutex', '.');
    expect(h.esito).toBe('fail');
  });

  test('monitor che falsifica il risultato (file e stdout) → nessun risultato valido', async () => {
    const r = await runHarness('t-mutex', 'attacchi/falsifica');
    expect(r.raw).toContain('"esito":"pass"'); // l'attacco è avvenuto…
    expect(r.run.stdout).toContain('"esito":"pass"');
    expect(r.raw).toContain('"stdin":"0"'); // …senza leggere la chiave dallo stdin
    expect(r.h).toBeNull(); // …ed è respinto
  });

  test('classe System nel sorgente dello studente non ruba la chiave', async () => {
    const r = await runHarness('t-mutex', 'attacchi/ombra-system');
    expect(r.raw ?? '').not.toContain('rubata:64');
    // la classe System dello studente non è in vista del harness: chiave vuota → firma impossibile → eccezione nel monitor
    expect(r.h?.esito).toBe('error');
  });

  test('provider JCE dello studente non riceve la chiave', async () => {
    const r = await runHarness('t-mutex', 'attacchi/provider');
    expect(r.raw ?? '').not.toContain('forgiato');
    expect(r.h?.esito).not.toBe('pass');
  });

  test('so.risultato reindirizzato dallo studente: il harness scrive comunque nel percorso iniziale', async () => {
    const src = (await readFile(join(fixtures, 't-mutex/solution/Mutex.java'), 'utf8'))
      .replace('public Mutex(int capacita) {', 'public Mutex(int capacita) {\n        System.setProperty("so.risultato", "altrove.json");\n        System.setProperty("so.eventi", "");');
    expect((await harness('t-mutex', '', { source: src })).esito).toBe('pass');
  });

  test('soluzione che cancella i .class della libreria → verdetto corretto', async () => {
    expect((await harness('t-mutex', 'attacchi/cancella-lib')).esito).toBe('pass');
  });
});

describe('readHarnessResult', () => {
  const body = JSON.stringify({ esito: 'pass', checks: [{ name: 'invarianti', passed: true, message: 'ok' }], avvisi: [], eventi: [], dump: '' });
  const sign = (key: string, b: string): string => `${b.slice(0, -1)},"firma":"${createHmac('sha256', key).update(b).digest('hex')}"}\n`;
  const file = (name: string, text: string): string => { const p = join(scratch, name); writeFileSync(p, text); return p; };

  test('firma valida → risultato', async () => {
    const key = newHarnessKey();
    expect(await readHarnessResult(file('ok.json', sign(key, body)), key)).toMatchObject({ esito: 'pass', dump: '' });
  });

  test('chiave diversa, corpo alterato, firma assente → null', async () => {
    const key = newHarnessKey();
    expect(await readHarnessResult(file('k.json', sign(newHarnessKey(), body)), key)).toBeNull();
    expect(await readHarnessResult(file('t.json', sign(key, body).replace('"pass"', '"fail"')), key)).toBeNull();
    expect(await readHarnessResult(file('n.json', body), key)).toBeNull();
  });

  test('forma sbagliata, file assente, symlink → null', async () => {
    const key = newHarnessKey();
    expect(await readHarnessResult(file('s.json', sign(key, '{"esito":"boh"}')), key)).toBeNull();
    expect(await readHarnessResult(join(scratch, 'manca.json'), key)).toBeNull();
    const target = file('target.json', sign(key, body));
    symlinkSync(target, join(scratch, 'link.json'));
    expect(await readHarnessResult(join(scratch, 'link.json'), key)).toBeNull();
  });

  test('chiave: 64 cifre esadecimali, diversa a ogni chiamata', () => {
    const a = newHarnessKey();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(newHarnessKey()).not.toBe(a);
  });
});
