import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { CheckResult, GradeReport, ProgramChecker, ProgramRun } from '@so/shared';
import { gradeProgram, type ProgramExercise } from '../../src/program/grader.ts';
import { createProgramModule, loadProgramExercise } from '../../src/program/module.ts';
import { ensureNativeHelpers, type NativeHelpers } from '../../src/program/native.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';

const caps = await detectSandbox();
const executor = createExecutor(caps);
const fixtures = join(import.meta.dirname, '../fixtures');
const dataDir = mkdtempSync(join(tmpdir(), 'so-prog-data-'));
// Marcatore unico per esecuzione (F3): pgrep -f non deve vedere processi altrui.
const marker = `so-prog-bomb-${process.pid}`;
let helpers: NativeHelpers;
let deps: { executor: typeof executor; helpers: NativeHelpers; seed: number };

const { ex, checker } = await loadProgramExercise(join(fixtures, 'program/t-figlio'));
const tfLoaded = await loadProgramExercise(join(fixtures, 'program/t-tf'));
const tf = tfLoaded.ex, tfChecker = tfLoaded.checker;
const rmLoaded = await loadProgramExercise(join(fixtures, 'program/t-rmdir'));
const read = (id: string, f: string): string => readFileSync(join(fixtures, 'program', id, f), 'utf8');
const solution = read('t-figlio', 'solution.c');
const tfSolution = read('t-tf', 'solution.c');

beforeAll(async () => {
  helpers = (await ensureNativeHelpers(dataDir))!;
  deps = { executor, helpers, seed: 1 };
});
afterAll(() => {
  spawnSync('pkill', ['-KILL', '-f', marker]);
  rmSync(dataDir, { recursive: true, force: true });
});

const H = '#include <stdio.h>\n#include <stdlib.h>\n#include <unistd.h>\n#include <signal.h>\n#include <sys/wait.h>\n';
/** Checker con un solo caso fisso; registra le esecuzioni ricevute. */
function fixedChecker(args: string[] = [], runs: ProgramRun[] = []): ProgramChecker {
  return {
    cases: (_r, n) => Array.from({ length: n }, () => ({ name: 'caso', args })),
    check(_c, run) { runs.push(run); return [{ name: 'caso: eseguito', passed: run.exitCode === 0, severity: 'error', message: 'exit 0' }]; },
  };
}
const find = (r: GradeReport, name: string): CheckResult | undefined => r.checks.find((c) => c.name === name);

describe('t-figlio (fork + pipe)', () => {
  test('soluzione corretta: pass, 0 figli non attesi, pipe chiuse', async () => {
    const r = await gradeProgram(ex, checker, solution, deps);
    expect(r.outcome).toBe('pass');
    expect(r.kind).toBe('program');
    expect(find(r, 'usa fork()')?.passed).toBe(true);
    expect(find(r, 'processi figli attesi')).toMatchObject({ passed: true, severity: 'error' });
    expect(find(r, 'pipe chiuse')).toMatchObject({ passed: true, severity: 'warning' });
    expect(find(r, 'ripetizioni')).toMatchObject({ passed: true, message: 'Superate 3 ripetizioni su 3' });
    expect(r.warnings).toEqual([]);
  });

  test('lo starter fallisce', async () => {
    const r = await gradeProgram(ex, checker, read('t-figlio', 'starter.c'), deps);
    expect(r.outcome).toBe('fail');
    expect(find(r, 'usa fork()')?.passed).toBe(false);
  });

  test('senza wait: fail su "processi figli attesi"', async () => {
    const r = await gradeProgram(ex, checker, solution.replace('wait(NULL);', ''), deps);
    expect(r.outcome).toBe('fail');
    expect(find(r, 'processi figli attesi')).toMatchObject({
      passed: false, severity: 'error', message: '1 processi figli non attesi con wait/waitpid (zombie o orfani)',
    });
    expect(find(r, 'ripetizioni')).toMatchObject({ passed: false, message: 'Fallito alla ripetizione 1 di 3' });
  });

  test('chiamata richiesta mancante: controllo fallito ma l\'esecuzione prosegue (F13)', async () => {
    const r = await gradeProgram({ ...ex, requiredCalls: ['fork', 'pipe', 'waitpid'] }, checker, solution, deps);
    expect(r.outcome).toBe('fail');
    expect(find(r, 'usa waitpid()')).toMatchObject({ passed: false, severity: 'error', message: 'Il programma deve usare waitpid()' });
    expect(find(r, 'processi figli attesi')?.passed).toBe(true);
  });

  test('estremità di scrittura non chiusa nel figlio lettore → tempo scaduto con suggerimento', async () => {
    const t0 = Date.now();
    const src = solution.replace('close(fd[1]); /* figlio: solo lettura */', '');
    expect(src).not.toBe(solution);
    const r = await gradeProgram(ex, checker, src, deps);
    expect(Date.now() - t0).toBeLessThan(6500 + 3000); // + compilazione
    expect(r.outcome).toBe('fail');
    const t = r.checks.find((c) => c.name.endsWith(': tempo scaduto (5 s)'));
    expect(t).toMatchObject({
      passed: false, severity: 'error',
      message: 'Il programma non termina: estremità di pipe non chiusa, wait su un figlio bloccato o deadlock?',
    });
    expect(find(r, 'ripetizioni')?.message).toBe('Fallito alla ripetizione 1 di 3');
  });

  test('pipe lasciata aperta dal padre: solo avviso, outcome pass', async () => {
    const src = solution.replace('close(fd[0]); /* padre: solo scrittura */', '');
    expect(src).not.toBe(solution);
    const r = await gradeProgram(ex, checker, src, deps);
    expect(find(r, 'pipe chiuse')).toMatchObject({ passed: false, severity: 'warning' });
    expect(find(r, 'pipe chiuse')!.message).toMatch(/^1 descrittori di pipe ancora aperti all'uscita/);
    expect(r.outcome).toBe('pass');
  });

  test('errore di compilazione → outcome error con compileOutput', async () => {
    const r = await gradeProgram(ex, checker, 'int main( {', deps);
    expect(r.outcome).toBe('error');
    expect(r.compileOutput).toMatch(/error/);
    expect(find(r, 'compilazione')).toMatchObject({ passed: false, severity: 'error' });
  });

  test('dichiarazione implicita: errore con suggerimento sull\'#include (F40)', async () => {
    const r = await gradeProgram(ex, checker, 'int main(void){ int fd[2]; pipe(fd); fork(); return 0; }', deps);
    expect(r.outcome).toBe('error');
    expect(r.compileOutput).toMatch(/implicit declaration of function [‘']pipe[’']/);
    expect(find(r, 'compilazione')!.message).toContain("manca l'#include per pipe()");
    expect(find(r, 'compilazione')!.message).toContain("manca l'#include per fork()");
  });

  test('warning di gcc mostrati, non bocciano', async () => {
    const r = await gradeProgram(ex, checker, solution.replace('int fd[2];', 'int fd[2]; int inutile;'), deps);
    expect(r.outcome).toBe('pass');
    expect(r.warnings.some((w) => /unused variable [‘']inutile[’']/.test(w))).toBe(true);
  });

  test('fork bomb → fail/error entro 6,5 s, nessun processo superstite', async () => {
    const bomb: ProgramExercise = { ...ex, requiredCalls: [], checkProcesses: true, repeat: 1 };
    // compilazione fuori dalla misura: il limite di 6,5 s riguarda l'esecuzione
    const t0 = Date.now();
    const r = await gradeProgram(bomb, fixedChecker([marker]), `${H}int main(void){ while(1) fork(); }`, deps);
    const elapsed = Date.now() - t0;
    expect(['fail', 'error']).toContain(r.outcome);
    expect(r.checks.some((c) => !c.passed && c.severity === 'error')).toBe(true);
    expect(elapsed).toBeLessThan(6500 + 1500); // + compilazione (< 1 s)
    expect(spawnSync('pgrep', ['-f', marker]).status).toBe(1);
  });

  test('output enorme troncato, verdetto fail non crash', async () => {
    const r = await gradeProgram({ ...ex, requiredCalls: [], repeat: 2 }, fixedChecker(), `${H}int main(void){ while(1) printf("x"); }`, deps);
    expect(r.outcome).toBe('fail');
    expect(r.checks.find((c) => c.name === 'caso: tempo scaduto (5 s)')?.passed).toBe(false);
    expect(r.stdout!.length).toBeLessThanOrEqual(65536);
    expect(r.stdout!.length).toBeGreaterThan(60000);
    expect(r.stdoutTruncated).toBe(true);
  });

  test('procs: albero dei processi da fdcheck', async () => {
    // il padre stampa getpid(), fa fork di 2 figli che stampano getpid() e uno fa execlp("true")
    const runs: ProgramRun[] = [];
    const src = `${H}int main(void){ printf("P %d\\n", getpid()); fflush(stdout);
      for (int i = 0; i < 2; i++) { if (fork() == 0) { printf("F %d\\n", getpid()); fflush(stdout); if (i == 1) execlp("true", "true", (char *)NULL); exit(0); } }
      while (wait(NULL) > 0); return 0; }`;
    const r = await gradeProgram({ ...ex, requiredCalls: [], repeat: 1 }, fixedChecker([], runs), src, deps);
    expect(r.outcome).toBe('pass');
    const { procs, stdout } = runs[0]!;
    const parent = Number(/^P (\d+)$/m.exec(stdout)![1]);
    const children = [...stdout.matchAll(/^F (\d+)$/gm)].map((m) => Number(m[1])).sort();
    const starts = procs.filter((p) => p.kind === 'start');
    const forks = procs.filter((p) => p.kind === 'fork');
    expect(starts).toHaveLength(2);
    expect(starts).toContainEqual({ kind: 'start', pid: parent, ppid: expect.any(Number), exe: 'prog' });
    expect(forks.map((p) => p.pid).sort()).toEqual(children);
    expect(forks.every((p) => p.ppid === parent)).toBe(true);
    const t = starts.find((p) => p.exe === 'true')!;
    expect(children).toContain(t.pid);
    expect(t.ppid).toBe(parent);
  });

  test('checkProcesses falso: niente reaper, procs vuoto, nessun controllo sui processi', async () => {
    const runs: ProgramRun[] = [];
    const r = await gradeProgram({ ...ex, requiredCalls: [], checkProcesses: false, repeat: 1 }, fixedChecker([], runs),
      `${H}int main(void){ if (fork() == 0) exit(0); return 0; }`, deps);
    expect(r.outcome).toBe('pass');
    expect(runs[0]!.procs).toEqual([]);
    expect(find(r, 'processi figli attesi')).toBeUndefined();
    expect(find(r, 'pipe chiuse')).toBeUndefined();
  });

  test('reaper terminato dal programma: controllo fallito esplicito, mai un falso pass', async () => {
    // il programma lascia un reaper.json finto e uccide il reaper
    const src = `${H}int main(void){ FILE *f = fopen("reaper.json", "w"); fputs("{\\"exitCode\\":0,\\"signal\\":null,\\"unwaited\\":0}", f); fclose(f);
      kill(getppid(), SIGKILL); return 0; }`;
    const r = await gradeProgram({ ...ex, requiredCalls: [], repeat: 1 }, fixedChecker(), src, deps);
    expect(r.outcome).toBe('fail');
    expect(find(r, 'processi figli attesi')).toMatchObject({ passed: false, severity: 'error' });
    expect(find(r, 'processi figli attesi')!.message).toContain('processo di controllo');
  });

  test('FIFO al posto di reaper.json e fdcheck.txt: niente blocco, controlli espliciti', async () => {
    // i file di controllo stanno nella root dell'esecuzione (../ rispetto a work/); fdcheck.txt esiste già
    // (riga S del costruttore): va rimosso prima di mkfifo, altrimenti mkfifo fallisce con EEXIST
    const src = `${H}#include <sys/stat.h>\nint main(void){
      if (unlink("../fdcheck.txt") != 0 || mkfifo("../fdcheck.txt", 0644) != 0) return 2;
      unlink("../reaper.json"); if (mkfifo("../reaper.json", 0644) != 0) return 3;
      struct stat st; if (lstat("../fdcheck.txt", &st) != 0 || !S_ISFIFO(st.st_mode)) return 4;
      return 0; }`;
    const t0 = Date.now();
    const runs: ProgramRun[] = [];
    const r = await gradeProgram({ ...ex, requiredCalls: [], repeat: 1 }, fixedChecker([], runs), src, deps);
    expect(Date.now() - t0).toBeLessThan(4000);
    expect(runs[0]!.exitCode).toBe(0); // le FIFO sono state davvero create
    // il reaper rimuove la FIFO e scrive un file regolare: il controllo resta valido
    expect(find(r, 'processi figli attesi')?.passed).toBe(true);
    // fdcheck.txt è una FIFO: non letta, avviso esplicito
    expect(find(r, 'pipe chiuse')).toMatchObject({ passed: false, severity: 'warning', message: 'Impossibile verificare le pipe: file di controllo mancante o alterato' });
    expect(runs[0]!.procs).toEqual([]);
  });

  test('figlio mai atteso che dorme: ucciso dopo la grazia, controllo fallito, ben sotto i 5 s', async () => {
    const t0 = Date.now();
    const r = await gradeProgram({ ...ex, requiredCalls: [], repeat: 1 }, fixedChecker([marker]),
      `${H}int main(void){ if (fork() == 0) { sleep(10); exit(0); } return 0; }`, deps);
    expect(Date.now() - t0).toBeLessThan(3500);
    expect(r.outcome).toBe('fail');
    expect(r.checks.some((c) => c.name.includes('tempo scaduto'))).toBe(false);
    expect(find(r, 'processi figli attesi')).toMatchObject({
      passed: false, severity: 'error',
      message: '1 processi figli ancora in esecuzione quando il padre è terminato (non attesi con wait)',
    });
    expect(spawnSync('pgrep', ['-f', marker]).status).toBe(1);
  });

  test('figlio lento ma atteso: passa', async () => {
    const r = await gradeProgram({ ...ex, requiredCalls: [], repeat: 1 }, fixedChecker(),
      `${H}int main(void){ if (fork() == 0) { sleep(1); exit(0); } wait(NULL); return 0; }`, deps);
    expect(r.outcome).toBe('pass');
    expect(find(r, 'processi figli attesi')?.passed).toBe(true);
  });

  test('work/ contiene solo fixture e programma: file di controllo fuori (anche in check())', async () => {
    const src = `${H}#include <dirent.h>\nint main(void){ DIR *d = opendir("."); struct dirent *e;
      while ((e = readdir(d))) if (e->d_name[0] != '.') printf("%s\\n", e->d_name); closedir(d); return 0; }`;
    const seen: string[][] = [];
    const lister: ProgramChecker = {
      cases: (_r, n) => Array.from({ length: n }, () => ({ name: 'caso', args: [] })),
      check(_c, run) { seen.push(readdirSync(run.work).sort(), run.stdout.trim().split('\n').sort()); return []; },
    };
    const r = await gradeProgram({ ...rmLoaded.ex, requiredCalls: [] }, lister, src, deps);
    expect(r.outcome).toBe('pass');
    expect(seen).toEqual([['dati', 'prog'], ['dati', 'prog']]);
  });

  test('tipi di puntatore incompatibili: suggerimento sul prototipo C23', async () => {
    const r = await gradeProgram({ ...ex, requiredCalls: [] }, checker,
      '#include <pthread.h>\nvoid *f() { return 0; }\nint main(void){ pthread_t t; pthread_create(&t, 0, f, 0); pthread_join(t, 0); return 0; }', deps);
    expect(r.outcome).toBe('error');
    expect(r.compileOutput).toMatch(/incompatible-pointer-types/);
    expect(find(r, 'compilazione')!.message).toContain('void *f(void *arg)');
  });

  test('ripetizioni: casi diversi per seed, deterministici', async () => {
    const seen: string[][] = [];
    const spy: ProgramChecker = { cases: checker.cases, check: (c, run) => { seen.push(c.args); return checker.check(c, run); } };
    await gradeProgram(ex, spy, solution, { ...deps, seed: 7 });
    const first = seen.splice(0);
    await gradeProgram(ex, spy, solution, { ...deps, seed: 7 });
    expect(seen).toEqual(first);
    expect(first).toHaveLength(3);
    expect(new Set(first.map((a) => a.join(' '))).size).toBeGreaterThan(1);
  });
});

describe('threadFunction (t-tf)', () => {
  test('threadFunction: harness fornito, main vietato, prototipo controllato', async () => {
    expect((await gradeProgram(tf, tfChecker, tfSolution, deps)).outcome).toBe('pass');
    const withMain = await gradeProgram(tf, tfChecker, tfSolution + '\nint main(void){return 0;}', deps);
    expect(withMain.outcome).toBe('fail');
    expect(withMain.compileOutput).toBeUndefined();
    expect(withMain.checks.find((c) => c.name === "nessun main (lo fornisce l'harness)")?.passed).toBe(false);
    const badProto = await gradeProgram(tf, tfChecker, tfSolution.replace('void *conta(void *arg)', 'int conta(int *arg)'), deps);
    expect(badProto.outcome).toBe('fail');
    expect(badProto.compileOutput).toBeUndefined(); // F14: fermato prima di gcc
    expect(badProto.checks.find((c) => c.name === 'prototipo POSIX void *conta(void *)')?.passed).toBe(false);
  });

  test('lo scheletro compila e fallisce', async () => {
    const r = await gradeProgram(tf, tfChecker, read('t-tf', 'starter.c'), deps);
    expect(r.outcome).toBe('fail');
    expect(r.compileOutput).toBeUndefined();
    expect(r.checks.some((c) => c.name.endsWith(': conteggio') && !c.passed)).toBe(true);
  });
});

describe('fixture (t-rmdir)', () => {
  test('fixture copiata e work ispezionabile in check()', async () => {
    const ok = await gradeProgram(rmLoaded.ex, rmLoaded.checker, read('t-rmdir', 'solution.c'), deps);
    expect(ok.outcome).toBe('pass');
    expect(find(ok, 'rimozione: cartella dati rimossa')?.passed).toBe(true);
    // lo starter non tocca dati/: la fixture era davvero in work/
    const starter = await gradeProgram(rmLoaded.ex, rmLoaded.checker, read('t-rmdir', 'starter.c'), deps);
    expect(find(starter, 'rimozione: cartella dati rimossa')).toMatchObject({ passed: false, message: 'La cartella dati/ esiste ancora' });
  });
});

describe('Java', () => {
  test('javac + java -cp . <mainClass>', async () => {
    const jex: ProgramExercise = { ...ex, family: 'java-thread', language: 'java', fileName: 'Main.java', mainClass: 'Main', requiredCalls: ['start', 'join'], checkProcesses: false, repeat: 1 };
    const src = `public class Main { public static void main(String[] a) throws Exception {
      int[] s = new int[1]; Thread t = new Thread(() -> { for (String x : a) s[0] += Integer.parseInt(x); });
      t.start(); t.join(); System.out.println("Somma: " + s[0]); } }`;
    const r = await gradeProgram(jex, checker, src, deps);
    expect(r.outcome).toBe('pass');
    const bad = await gradeProgram(jex, checker, 'public class Main { void x( }', deps);
    expect(bad.outcome).toBe('error');
    expect(bad.compileOutput).toMatch(/error/);
  });

  test('JDK non trovato: errore esplicito senza eseguire nulla', async () => {
    const jex: ProgramExercise = { ...ex, family: 'java-thread', language: 'java', fileName: 'Main.java', mainClass: 'Main', requiredCalls: [], checkProcesses: false, repeat: 1 };
    const r = await gradeProgram(jex, checker, 'public class Main {}', { ...deps, javaBin: null });
    expect(r.outcome).toBe('error');
    expect(find(r, 'java disponibile')).toMatchObject({ passed: false, severity: 'error' });
    expect(r.compileOutput).toBeUndefined();
  });
});

describe('modulo program', () => {
  test('elenco, vista con variant, soluzione, correzione', async () => {
    const mod = await createProgramModule(fixtures, { executor, helpers });
    expect(mod.kind).toBe('program');
    const list = mod.list();
    expect(list.map((s) => s.id)).toEqual(['t-figlio', 't-rmdir', 't-tf']);
    expect(list.find((s) => s.id === 't-tf')).toMatchObject({ kind: 'program', chapter: 4, family: 'pthread', variant: 'thread-function' });
    expect(list.find((s) => s.id === 't-figlio')!.variant).toBeUndefined();
    const v = mod.view('t-tf')!;
    expect(v).toMatchObject({ language: 'c', fileName: 'conta.c', variant: 'thread-function', starter: read('t-tf', 'starter.c') });
    expect(v.source.link).toMatch(/^obsidian:\/\/open\?vault=AppuntiObsidian&file=/);
    expect(mod.solution('t-figlio')!.code).toBe(solution);
    expect(mod.chapterOf('t-rmdir')).toBe(3);
    expect(mod.view('nessuno')).toBeNull();
    expect((await mod.grade('t-figlio', solution)).outcome).toBe('pass');
  });

  test('senza gcc gli esercizi C restano in elenco; correggerli è un guasto del computer', async () => {
    const mod = await createProgramModule(fixtures, { executor, helpers: null });
    expect(mod.missingTools).toEqual(['gcc']);
    expect(mod.list()).toHaveLength(3);
    const r = await mod.grade('t-figlio', solution);
    expect(r).toMatchObject({ outcome: 'error', infrastructure: true });
    expect(find(r, 'gcc disponibile')).toMatchObject({ passed: false, message: expect.stringContaining('installa gcc') });
    expect((await createProgramModule(fixtures, { executor, helpers })).missingTools).toEqual([]);
  });

  test('cartella program assente → nessun esercizio', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'so-empty-'));
    try {
      expect((await createProgramModule(empty, { executor, helpers })).list()).toEqual([]);
    } finally { rmSync(empty, { recursive: true, force: true }); }
  });
});

describe('casi: una sola chiamata, ripetizione i = caso i', () => {
  test('cases() riceve count = repeat e il caso 0 è la prima ripetizione eseguita', async () => {
    const calls: number[] = [];
    const seen: string[][] = [];
    const c: ProgramChecker = {
      cases: (_r, n) => { calls.push(n); return Array.from({ length: n }, (_, i) => ({ name: `caso ${i}`, args: [String(i)] })); },
      check: (k, run) => { seen.push(k.args); return [{ name: 'ok', passed: run.exitCode === 0, severity: 'error', message: 'exit 0' }]; },
    };
    const r = await gradeProgram({ ...ex, repeat: 3 }, c, solution, deps);
    expect(calls).toEqual([3]);
    expect(seen).toEqual([['0'], ['1'], ['2']]);
    expect(r.checks.some((k) => k.name === 'ripetizioni')).toBe(true);
  });
});
