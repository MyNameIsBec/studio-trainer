import fs from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { mulberry32, type ProcEvent, type ProgramRun } from '@so/shared';
import { gradeProgram } from '../../src/program/grader.ts';
import { createProgramModule, loadProgramExercise } from '../../src/program/module.ts';
import { ensureNativeHelpers } from '../../src/program/native.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { detectSandbox, JAVA_BIN } from '../../src/runner/sandbox.ts';

const CONTENT = path.join(import.meta.dirname, '../../../content');
const PROG = path.join(CONTENT, 'program');
const NOTE_ESAMI = 'Sistemi Operativi/Esercizi/Esami Passati.md';
const caps = await detectSandbox();
const executor = createExecutor(caps);
const dataDir = mkdtempSync(path.join(tmpdir(), 'so-content-prog-'));
const helpers = await ensureNativeHelpers(dataDir);
afterAll(() => rmSync(dataDir, { recursive: true, force: true }));
const mod = await createProgramModule(CONTENT, { executor, helpers });
const ERRATA = fs.existsSync(path.join(CONTENT, 'ERRATA.md')) ? fs.readFileSync(path.join(CONTENT, 'ERRATA.md'), 'utf8') : '';

interface Row { family: 'fork-pipe' | 'pthread' | 'java-thread'; calls: string[]; exam?: string; tf?: true }
/** Tabella del piano (requiredCalls, famiglia, prova d'origine). Scostamenti dal piano: vedi task-9-report.md. */
const TABLE: Record<string, Row> = {
  'f01-ls-wc': { family: 'fork-pipe', calls: ['fork', 'pipe', 'dup2', 'execlp', 'waitpid'] },
  'f02-somma-figlio': { family: 'fork-pipe', calls: ['fork', 'pipe', 'wait'] },
  'f03-pari-dispari-processi': { family: 'fork-pipe', calls: ['fork', 'pipe', 'waitpid'] },
  'f04-exit-status': { family: 'fork-pipe', calls: ['fork', 'waitpid', 'exit'] },
  'f05-ridirezione': { family: 'fork-pipe', calls: ['fork', 'open', 'dup2', 'execvp', 'waitpid'] },
  'f06-itinere-f2-f1-exec': { family: 'fork-pipe', calls: ['fork', 'pipe', 'waitpid'], exam: 'Prova in itinere 29/04/2026' },
  'f07-f1-p-f2': { family: 'fork-pipe', calls: ['fork', 'pipe', 'waitpid'], exam: 'Terzo appello 2026' },
  'f08-mydirectory': { family: 'fork-pipe', calls: ['fork', 'pipe'], exam: 'Compito completo 26/06/2025' },
  'f09-scambio-pid': { family: 'fork-pipe', calls: ['fork', 'pipe', 'wait'], exam: 'Compito completo 26/06/2023' },
  't01-somme-pari-dispari': { family: 'pthread', calls: ['pthread_create', 'pthread_join'] },
  't02-stringa-alternata': { family: 'pthread', calls: ['pthread_create', 'pthread_join', 'pthread_mutex_lock', 'pthread_cond_wait'] },
  't03-sarrus': { family: 'pthread', calls: ['pthread_create', 'pthread_join'] },
  't04-somme-parziali': { family: 'pthread', calls: ['pthread_create', 'pthread_join', 'pthread_mutex_lock'] },
  't05-produttore-consumatore': { family: 'pthread', calls: ['pthread_cond_wait', 'pthread_cond_signal', 'pthread_mutex_lock'] },
  't06-maiuscole-minuscole': { family: 'pthread', calls: ['pthread_create', 'pthread_join'], exam: 'Secondo appello 2026' },
  't07-tf-multipli': { family: 'pthread', calls: [], exam: 'Prova in itinere 29/04/2026', tf: true },
  't08-lettere-numeri': { family: 'pthread', calls: ['pthread_create', 'pthread_join'], exam: 'Compito completo 10/07/2023' },
  't09-tf-maiuscole': { family: 'pthread', calls: [], tf: true },
  't10-tf-lettere-numeri': { family: 'pthread', calls: [], tf: true },
  // 'Thread' non è richiesto (F18-bis): \bThread\s*\( rifiuterebbe `class T extends Thread`; start e join bastano.
  'j01-somma-posizioni': { family: 'java-thread', calls: ['start', 'join'] },
  'j02-stringa-alternata': { family: 'java-thread', calls: ['wait', 'notifyAll'] },
  'j03-determinante': { family: 'java-thread', calls: ['start', 'join'] },
};
const IDS = Object.keys(TABLE);
const TF_IDS = IDS.filter((id) => TABLE[id]!.tf);
const JAVA_IDS = IDS.filter((id) => TABLE[id]!.family === 'java-thread');
const javaOk = JAVA_BIN !== null;

const dirOf = (id: string): string => path.join(PROG, id);
const rd = (id: string, f: string): string => fs.readFileSync(path.join(dirOf(id), f), 'utf8');
const ext = (id: string): string => (TABLE[id]!.family === 'java-thread' ? 'java' : 'c');
const solutionOf = (id: string): string => rd(id, `solution.${ext(id)}`);
const starterOf = (id: string): string => rd(id, `starter.${ext(id)}`);
const gradeWithSeed = async (id: string, source: string, seed: number) => {
  const { ex, checker } = await loadProgramExercise(dirOf(id));
  return gradeProgram(ex, checker, source, { executor, helpers, seed });
};
const errorChecks = (r: { checks: { passed: boolean; severity: string; name: string }[] }) =>
  r.checks.filter((c) => !c.passed && c.severity === 'error').map((c) => c.name);

const FIXED: Record<string, string[]> = {
  'f01-ls-wc': ['docs'], 'f02-somma-figlio': ['1', '2', '3', '4'], 'f03-pari-dispari-processi': ['1', '2', '3', '4', '5', '6', '7', '8'],
  'f04-exit-status': ['3'], 'f05-ridirezione': ['out.txt', 'echo', 'ciao'],
  't01-somme-pari-dispari': ['1', '2', '3', '4', '5', '6', '7', '8'], 't02-stringa-alternata': ['10'],
  't03-sarrus': ['1', '2', '3', '4', '5', '6', '7', '8', '9'], 't05-produttore-consumatore': ['10'],
  't06-maiuscole-minuscole': ['Hello_World42'], 't08-lettere-numeri': ['abc123def45'], 't09-tf-maiuscole': ['Hello_World42'],
  't07-tf-multipli': ['30', '9', '7', '0', '-45', '6', '10', '15', '-3', '1'],
};

describe('catalogo', () => {
  test.each(Object.keys(FIXED))('%s: la ripetizione 0 è il caso fisso dalle note', async (id) => {
    const { checker } = await loadProgramExercise(dirOf(id));
    for (const seed of [1, 99, 12345]) expect(checker.cases(mulberry32(seed), 5)[0]!.args, `seed ${seed}`).toEqual(FIXED[id]);
  });
  test('f06 e f07: il caso 0 usa lo script della traccia (./saluta, saluta.sh)', async () => {
    expect((await loadProgramExercise(dirOf('f06-itinere-f2-f1-exec'))).checker.cases(mulberry32(5), 3)[0]!.stdin).toBe('./saluta\n');
    expect((await loadProgramExercise(dirOf('f07-f1-p-f2'))).checker.cases(mulberry32(5), 3)[0]!.stdin).toBe('saluta.sh\n');
  });
  test('≥ 9 fork-pipe, ≥ 10 pthread (≥ 3 thread function), ≥ 3 java-thread, ≥ 7 d\'esame', () => {
    const all = mod.list();
    const by = (f: string) => all.filter((e) => e.family === f);
    expect(by('fork-pipe').length).toBeGreaterThanOrEqual(9);
    expect(by('pthread').length).toBeGreaterThanOrEqual(10);
    expect(by('java-thread').length).toBeGreaterThanOrEqual(3);
    expect(all.filter((e) => e.variant === 'thread-function').length).toBeGreaterThanOrEqual(3);
    expect(all.filter((e) => e.exam).length).toBeGreaterThanOrEqual(7);
    expect(all.length).toBeGreaterThanOrEqual(22);
    expect(all.map((e) => e.id).sort()).toEqual([...IDS].sort());
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
  });
  test('capitolo 3 per f*, 4 per t* e j*; esami d\'origine e note sorgente', () => {
    for (const e of mod.list()) {
      expect(e.chapter, e.id).toBe(e.id.startsWith('f') ? 3 : 4);
      expect(e.exam, e.id).toBe(TABLE[e.id]!.exam);
      expect(e.variant === 'thread-function', e.id).toBe(TABLE[e.id]!.tf === true);
    }
  });
  test('ERRATA.md: ogni voce ha un esercizio program, il formato richiesto, e viceversa', async () => {
    const all = ERRATA.split(/^## /m).slice(1);
    for (const s of all) expect(s.slice(0, 40), 'intestazione ERRATA non riconosciuta (né s\\d\\d- né [ftj]\\d\\d- né m\\d\\d- né capNN)').toMatch(/^(([sftjm])\d\d-|cap\d\d — )/);
    const sections = all.filter((s) => /^[ftj]\d\d-/.test(s));
    const heads = sections.map((s) => /^([ftj]\d\d-[a-z0-9-]+) — (.+?) § (.+)$/m.exec(s));
    expect(sections.length).toBeGreaterThan(0);
    for (const [i, h] of heads.entries()) expect(h, sections[i]!.slice(0, 40)).not.toBeNull();
    for (const s of sections) {
      expect(s).toContain('- **Nelle note:**');
      expect(s).toContain('- **Corretto in content/:**');
      expect(s).toContain('- **Motivo:**');
    }
    const ids = new Set(IDS);
    for (const h of heads) expect(ids.has(h![1]!), h![1]).toBe(true);
    for (const id of IDS) {
      const { ex } = await loadProgramExercise(dirOf(id));
      expect(sections.filter((s) => s.startsWith(`${id} —`)).length, `voci in ERRATA.md per ${id}`).toBe(ex.errata.length);
    }
  });
  test('f06: la soluzione dello studente (processo.c) è citata nell\'errata con i bug verificati', () => {
    const s = ERRATA.split(/^## /m).find((x) => x.startsWith('f06-itinere-f2-f1-exec —'))!;
    for (const bug of ['<wait.h>', 'fflush', 'exit', 'read']) expect(s, bug).toContain(bug);
  });
});

describe.each(IDS)('%s: contenuto', { timeout: 60_000 }, (id) => {
  const row = TABLE[id]!;
  test('file presenti, esercizio valido, parametri del piano', async () => {
    const { ex } = await loadProgramExercise(dirOf(id));
    for (const f of ['exercise.json', 'trace.md', `starter.${ext(id)}`, `solution.${ext(id)}`, 'check.ts']) {
      expect(fs.statSync(path.join(dirOf(id), f)).size, f).toBeGreaterThan(0);
    }
    expect(ex.id).toBe(id);
    expect(ex.family).toBe(row.family);
    expect(ex.requiredCalls).toEqual(row.calls);
    expect(ex.repeat).toBe(row.family === 'fork-pipe' ? 5 : 20);
    expect(ex.checkProcesses).toBe(row.family === 'fork-pipe');
    expect(ex.language).toBe(row.family === 'java-thread' ? 'java' : 'c');
    expect(ex.source.note.startsWith('Sistemi Operativi/')).toBe(true);
    expect(ex.source.section.length).toBeGreaterThan(0);
    expect(ex.originalTrace.length).toBeGreaterThan(20);
    expect(ex.notes.length).toBeGreaterThan(0);
    if (row.exam) expect(ex.source.note).toBe(NOTE_ESAMI);
    expect(Boolean(ex.threadFunction)).toBe(row.tf === true);
    if (ex.threadFunction) expect(ex.fileName).toMatch(/^\w+\.c$/);
    if (ex.fixture) expect(fs.statSync(path.join(dirOf(id), ex.fixture)).isDirectory()).toBe(true);
  });
  test('traccia riscritta: invocazione, formato della stampa, chiamate richieste' + (row.family === 'java-thread' ? '' : ', nota C23'), async () => {
    const t = rd(id, 'trace.md');
    expect(t).toContain('**Invocazione:**');
    expect(t).toMatch(/\*\*(Output|Stampa)/);
    const { ex } = await loadProgramExercise(dirOf(id));
    for (const call of ex.requiredCalls) expect(t, call).toContain(call);
    if (ex.language === 'c') {
      expect(t).toContain('C23');
      expect(t).toContain('void *f(void *arg)');
      expect(t).toMatch(/#include/);
    }
    if (ex.threadFunction) {
      expect(t).toContain(fs.readFileSync(path.join(dirOf(id), ex.threadFunction.header), 'utf8').trim());
      expect(t).toMatch(/main.*fornito|fornito.*main/i);
    }
  });
});

describe.each(TF_IDS)('%s (solo thread function)', { timeout: 60_000 }, (id) => {
  test('lo starter ha l\'#include dell\'header e il corpo // TODO che restituisce NULL', () => {
    const s = starterOf(id);
    expect(s).toMatch(/#include "\w+\.h"/);
    expect(s).toContain('// TODO');
    expect(s).toMatch(/return NULL;/);
    expect(s).not.toMatch(/\bmain\s*\(/);
  });
  test('la soluzione con un main aggiunto fallisce prima della compilazione', async () => {
    const r = await mod.grade(id, `${solutionOf(id)}\nint main(void){return 0;}`);
    expect(r.outcome).toBe('fail');
    expect(r.compileOutput).toBeUndefined();
    expect(r.checks.some((c) => !c.passed && c.name.startsWith('nessun main'))).toBe(true);
  });
  test('prototipo sbagliato (void *f()) fallisce prima della compilazione', async () => {
    const r = await mod.grade(id, solutionOf(id).replace(/\(void \*\w+\)/, '()'));
    expect(r.outcome).toBe('fail');
    expect(r.compileOutput).toBeUndefined();
  });
  test('NULL al posto del risultato è un controllo fallito, non un crash', async () => {
    const r = await mod.grade(id, starterOf(id));
    expect(r.outcome).toBe('fail');
    expect(r.stdout).toContain('nessun risultato'); // l'harness controlla NULL prima di dereferenziare
    expect(errorChecks(r).length).toBeGreaterThan(0);
    expect(r.checks.every((c) => !/segnale|signal|Segmentation/i.test(`${c.name} ${c.message}`))).toBe(true);
  });
});

describe.each(IDS)('%s', { timeout: 300_000 }, (id) => {
  const skip = JAVA_IDS.includes(id) && !javaOk;
  test.skipIf(skip)('soluzione modello: pass con 3 seed diversi', async () => {
    for (const seed of [1, 2, 3]) {
      const r = await gradeWithSeed(id, solutionOf(id), seed);
      expect(errorChecks(r), `seed ${seed}`).toEqual([]);
      expect(r.outcome, `seed ${seed}`).toBe('pass');
    }
  });
  test.skipIf(skip || TABLE[id]!.family !== 'fork-pipe')('soluzione modello: nessun avviso "pipe chiuse" e nessun figlio non atteso', async () => {
    const r = await gradeWithSeed(id, solutionOf(id), 7);
    expect(r.outcome).toBe('pass');
    expect(r.checks.filter((c) => !c.passed)).toEqual([]);
    expect(r.checks.find((c) => c.name === 'pipe chiuse')).toMatchObject({ passed: true });
    expect(r.checks.find((c) => c.name === 'processi figli attesi')).toMatchObject({ passed: true });
  });
  test.skipIf(skip)('starter compila e fallisce', async () => {
    const r = await mod.grade(id, starterOf(id));
    expect(r.outcome).toBe('fail');
    expect(r.compileOutput).toBeUndefined();
  });
});

describe('proprietà: senza falsi negativi su soluzioni diverse dal modello', { timeout: 300_000 }, () => {
  test('t01: variante con risultati restituiti via malloc invece di variabili globali', async () => {
    const src = `#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
struct A { int *v; int n; int off; };
static void *somma(void *p) {
    struct A *a = p;
    long *s = malloc(sizeof *s);
    *s = 0;
    for (int i = a->off; i < a->n; i += 2) *s += a->v[i];
    return s;
}
int main(int argc, char *argv[]) {
    int n = argc - 1;
    int *v = malloc((n + 1) * sizeof *v);
    for (int i = 0; i < n; i++) v[i] = atoi(argv[i + 1]);
    struct A a[2] = { { v, n, 0 }, { v, n, 1 } };
    pthread_t t[2];
    void *r[2];
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, somma, &a[i]);
    for (int i = 0; i < 2; i++) pthread_join(t[i], &r[i]);
    printf("Pari: %ld, Dispari: %ld\\n", *(long *)r[0], *(long *)r[1]);
    return 0;
}
`;
    const r = await gradeWithSeed('t01-somme-pari-dispari', src, 11);
    expect(r.checks.filter((c) => !c.passed)).toEqual([]);
    expect(r.outcome).toBe('pass');
  });
  test.skipIf(!javaOk)('j01: variante con class ... extends Thread', async () => {
    const src = `public class SommaPosizioni {
    static class Somma extends Thread {
        private final int[] a; private final int off; long somma = 0;
        Somma(int[] a, int off) { this.a = a; this.off = off; }
        @Override public void run() { for (int i = off; i < a.length; i += 2) somma += a[i]; }
    }
    public static void main(String[] args) throws InterruptedException {
        int[] a = new int[args.length];
        for (int i = 0; i < a.length; i++) a[i] = Integer.parseInt(args[i]);
        Somma p = new Somma(a, 0), d = new Somma(a, 1);
        p.start(); d.start(); p.join(); d.join();
        System.out.println("Pari: " + p.somma + ", Dispari: " + d.somma);
    }
}
`;
    const r = await gradeWithSeed('j01-somma-posizioni', src, 5);
    expect(r.checks.filter((c) => !c.passed)).toEqual([]);
    expect(r.outcome).toBe('pass');
  });
  test('f09: l\'ordine delle due righe è libero, i PID sbagliati no', async () => {
    const { checker } = await loadProgramExercise(dirOf('f09-scambio-pid'));
    const procs: ProcEvent[] = [{ kind: 'start', pid: 10, ppid: 1, exe: 'prog' }, { kind: 'fork', pid: 11, ppid: 10 }];
    const run = (stdout: string): ProgramRun => ({ status: 'ok', exitCode: 0, stdout, stderr: '', procs, work: '/nonexistent' });
    const c = checker.cases(() => 0.5, 1)[0]!;
    const good = ['Figlio: PID del padre = 10', 'Padre: PID del figlio = 11'];
    const ok = (s: string) => checker.check(c, run(s)).every((k) => k.passed || k.severity === 'warning');
    expect(ok(`${good[0]}\n${good[1]}\n`)).toBe(true);
    expect(ok(`${good[1]}\n${good[0]}\n`)).toBe(true);
    expect(ok('Figlio: PID del padre = 11\nPadre: PID del figlio = 10\n')).toBe(false);
  });
  test('f02: la riga del figlio precede quella del padre', async () => {
    const { checker } = await loadProgramExercise(dirOf('f02-somma-figlio'));
    const c = { name: 'caso', args: ['3', '4'] };
    const procs: ProcEvent[] = [{ kind: 'start', pid: 10, ppid: 1, exe: 'prog' }, { kind: 'fork', pid: 11, ppid: 10 }];
    const run = (stdout: string): ProgramRun => ({ status: 'ok', exitCode: 0, stdout, stderr: '', procs, work: '/nonexistent' });
    const ok = (s: string) => checker.check(c, run(s)).every((k) => k.passed || k.severity === 'warning');
    expect(ok('Somma: 7\nFiglio terminato con stato 0\n')).toBe(true);
    expect(ok('Figlio terminato con stato 0\nSomma: 7\n')).toBe(false);
  });
});

describe('mutanti: le proprietà colgono gli errori tipici', { timeout: 300_000 }, () => {
  test('t04 senza mutex: il fallimento viene da un controllo sulla somma, non da "usa pthread_mutex_lock()" (F17)', async () => {
    const id = 't04-somme-parziali';
    const { ex, checker } = await loadProgramExercise(dirOf(id));
    const racy = solutionOf(id).replace(/pthread_mutex_(un)?lock\([^)]*\);/g, '');
    expect(racy).not.toMatch(/pthread_mutex_lock\s*\(/);
    const r = await gradeProgram({ ...ex, requiredCalls: ex.requiredCalls.filter((c) => !c.startsWith('pthread_mutex')) }, checker, racy, { executor, helpers, seed: 1 });
    expect(r.outcome).toBe('fail');
    const failing = errorChecks(r);
    expect(failing.some((n) => n.startsWith('usa '))).toBe(false);
    expect(failing.some((n) => n.includes('somma'))).toBe(true);
    // con il requisito statico originale fallirebbe comunque, ma per la ragione (banale) sbagliata: la prova sopra isola la gara
    expect(r.checks.find((c) => c.name.startsWith('ripetizioni'))).toMatchObject({ passed: false });
  });
  test('f01: la variante delle note (wc nel padre, ls non atteso) fallisce', async () => {
    const src = `#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>
int main(int argc, char *argv[]) {
    (void)argc;
    int fd[2];
    pipe(fd);
    if (fork() == 0) {
        close(fd[0]);
        dup2(fd[1], STDOUT_FILENO);
        close(fd[1]);
        execlp("ls", "ls", argv[1], (char *)NULL);
        _exit(1);
    }
    close(fd[1]);
    dup2(fd[0], STDIN_FILENO);
    close(fd[0]);
    execlp("wc", "wc", "-l", (char *)NULL);
    waitpid(-1, NULL, 0);
    return 0;
}
`;
    const r = await gradeWithSeed('f01-ls-wc', src, 3);
    expect(r.outcome).toBe('fail');
    expect(errorChecks(r).length).toBeGreaterThan(0);
  });
  test('f04: figli attesi in ordine di terminazione invece che di creazione', async () => {
    const src = `#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>
int main(int argc, char *argv[]) {
    int n = atoi(argv[1]);
    for (int i = 1; i <= n; i++) {
        if (fork() == 0) { usleep((n - i) * 20000); exit(i); }
    }
    for (int i = 1; i <= n; i++) {
        int st;
        pid_t p = waitpid(-1, &st, 0);
        printf("Figlio %d terminato con stato %d\\n", WEXITSTATUS(st), WEXITSTATUS(st));
        (void)p;
    }
    return 0;
}
`;
    // l'ordine di stampa segue l'ordine di terminazione (N..1): per N ≥ 2 fallisce
    const fails: number[] = [];
    for (const seed of [1, 2, 3, 4]) if ((await gradeWithSeed('f04-exit-status', src, seed)).outcome === 'fail') fails.push(seed);
    expect(fails.length).toBeGreaterThan(0);
  });
  test('f06: system() al posto di exec: il PID dello script non è quello di un figlio di P', async () => {
    const src = `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>
int main(void) {
    int fd[2];
    pipe(fd);
    pid_t f1 = fork();
    if (f1 == 0) {
        close(fd[1]);
        char buf[256];
        ssize_t n = read(fd[0], buf, sizeof buf - 1);
        if (n <= 0) exit(1);
        buf[n] = 0;
        buf[strcspn(buf, "\\n")] = 0;
        system(buf);
        exit(0);
    }
    pid_t f2 = fork();
    if (f2 == 0) {
        close(fd[0]);
        char buf[256];
        if (fgets(buf, sizeof buf, stdin) == NULL) exit(1);
        write(fd[1], buf, strlen(buf));
        close(fd[1]);
        exit(0);
    }
    close(fd[0]); close(fd[1]);
    waitpid(f2, NULL, 0);
    printf("PID di F2: %d\\n", f2);
    waitpid(f1, NULL, 0);
    return 0;
}
`;
    const r = await gradeWithSeed('f06-itinere-f2-f1-exec', src, 1);
    expect(r.outcome).toBe('fail');
  });
  test('f08: variante con fork + execlp("rm") in un secondo figlio + waitpid passa', async () => {
    const src = `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>
int main(void) {
    int fd[2];
    if (pipe(fd) == -1) { perror("pipe"); return 1; }
    pid_t f1 = fork();
    if (f1 == 0) {
        close(fd[0]);
        const char *nome = "mydirectory";
        if (write(fd[1], nome, strlen(nome)) == -1) perror("write");
        close(fd[1]);
        exit(0);
    }
    close(fd[1]);
    char nome[256];
    ssize_t n = read(fd[0], nome, sizeof nome - 1);
    close(fd[0]);
    waitpid(f1, NULL, 0);
    if (n <= 0) return 1;
    nome[n] = '\\0';
    pid_t f2 = fork();
    if (f2 == 0) {
        execlp("rm", "rm", "-r", nome, (char *)NULL);
        perror("execlp");
        exit(1);
    }
    waitpid(f2, NULL, 0);
    return 0;
}
`;
    const r = await gradeWithSeed('f08-mydirectory', src, 3);
    expect(r.checks.filter((c) => !c.passed)).toEqual([]);
    expect(r.outcome).toBe('pass');
  });
  test.each([
    ['t07-tf-multipli', 'int *modificati = malloc(sizeof *modificati);', 'int locale; int *modificati = &locale;'],
    ['t09-tf-maiuscole', 'int *cambiati = malloc(sizeof *cambiati);', 'int locale; int *cambiati = &locale;'],
    ['t10-tf-lettere-numeri', 'int *n = malloc(sizeof *n);', 'int locale; int *n = &locale;'],
  ])('%s: restituire l\'indirizzo di una variabile locale fallisce un controllo', async (id, from, to) => {
    const src = solutionOf(id);
    expect(src).toContain(from);
    // l'harness fa free() sul risultato: con un puntatore allo stack il programma non può risultare corretto
    const r = await gradeWithSeed(id, src.replace(from, to), 1);
    expect(r.outcome).not.toBe('pass');
    expect(errorChecks(r).length).toBeGreaterThan(0);
  });
});

