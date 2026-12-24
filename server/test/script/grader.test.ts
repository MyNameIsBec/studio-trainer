import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test, vi } from 'vitest';
import { createExecutor, type Executor } from '../../src/runner/executor.ts';
import { detectSandbox } from '../../src/runner/sandbox.ts';
import { gradeScript, type ScriptCase, type ScriptExercise } from '../../src/script/grader.ts';

const caps = await detectSandbox();
const executor = createExecutor(caps);
const exDir = join(import.meta.dirname, '../fixtures/scripts/t-eco');
const ex = JSON.parse(readFileSync(join(exDir, 'exercise.json'), 'utf8')) as ScriptExercise;
const solution = readFileSync(join(exDir, 'solution.sh'), 'utf8');
// Marcatore unico per esecuzione (F3): pgrep -f non deve vedere processi altrui.
const marker = `so-esterno-3002-${process.pid}`;
afterAll(() => { spawnSync('pkill', ['-KILL', '-f', marker]); });

function withCase(c: Partial<ScriptCase> & Pick<ScriptCase, 'expect'>): ScriptExercise {
  return { ...ex, cases: [{ name: 'caso', args: [], fixture: 'base', ...c }] };
}

test('soluzione corretta passa, anche con CRLF', async () => {
  const r = await gradeScript(ex, exDir, solution.replace(/\n/g, '\r\n'), executor);
  expect(r.outcome).toBe('pass');
  expect(r.kind).toBe('script');
  expect(r.notices).toContain('Rimossi i caratteri di fine riga Windows (CRLF)');
});

test('BOM rimosso con avviso', async () => {
  const r = await gradeScript(ex, exDir, `﻿${solution}`, executor);
  expect(r.outcome).toBe('pass');
  expect(r.notices).toContain('Rimosso il BOM UTF-8');
});

test('output sbagliato: controllo stdout con atteso/ottenuto', async () => {
  const r = await gradeScript(ex, exDir, 'echo "righe: 99"; cp "$1" copia.txt', executor);
  const c = r.checks.find((c) => c.name === 'ok: stdout')!;
  expect(c).toMatchObject({ passed: false, expected: 'righe: 2', actual: 'righe: 99' });
  expect(r.outcome).toBe('fail');
});

test('validazione: basta exit != 0 e un messaggio qualsiasi', async () => {
  const r = await gradeScript(ex, exDir, '[ $# -eq 1 ] || { echo "manca il file" >&2; exit 7; }; echo "righe: $(wc -l < "$1")"; cp "$1" copia.txt', executor);
  expect(r.outcome).toBe('pass');
  expect(r.checks.map((c) => c.name)).toEqual([
    'ok: codice d\'uscita', 'ok: stdout', 'ok: file copia.txt',
    'validazione: codice d\'uscita', 'validazione: messaggio d\'errore',
  ]);
});

test('validazione: exit 0 senza messaggio fallisce', async () => {
  const r = await gradeScript(ex, exDir, 'cp a.txt copia.txt', executor);
  expect(r.outcome).toBe('fail');
  expect(r.checks.find((c) => c.name === 'validazione: codice d\'uscita')?.passed).toBe(false);
  expect(r.checks.find((c) => c.name === 'validazione: messaggio d\'errore')?.passed).toBe(false);
});

test('file mancante: controllo file fallito', async () => {
  const r = await gradeScript(ex, exDir, '[ $# -eq 1 ] || { echo m >&2; exit 1; }; echo "righe: 2"', executor);
  expect(r.checks.find((c) => c.name === 'ok: file copia.txt')).toMatchObject({ passed: false });
});

test('output accentato confrontato correttamente', async () => {
  const e = withCase({ expect: { exit: 0, stdout: 'perché è così' } });
  expect((await gradeScript(e, exDir, 'echo "perché è così"', executor)).outcome).toBe('pass');
  expect((await gradeScript(e, exDir, 'echo "perche e cosi"', executor)).outcome).toBe('fail');
});

test('ignoreOrder: righe in ordine diverso accettate', async () => {
  const e = withCase({ expect: { exit: 0, stdout: 'a\nb\nc', ignoreOrder: true } });
  expect((await gradeScript(e, exDir, 'printf "c\\na\\nb\\n"', executor)).outcome).toBe('pass');
});

test('loop infinito → controllo "tempo scaduto (5 s)"', async () => {
  const r = await gradeScript(ex, exDir, 'while :; do :; done', executor);
  expect(r.outcome).toBe('fail');
  expect(r.checks.some((c) => c.name.endsWith('tempo scaduto (5 s)'))).toBe(true);
});

test('stdin passato allo script', async () => {
  const e = withCase({ stdin: 'ciao\n', expect: { exit: 0, stdout: 'letto: ciao' } });
  expect((await gradeScript(e, exDir, 'read x; echo "letto: $x"', executor)).outcome).toBe('pass');
});

// setup dei casi (esercizio di test costruito in memoria con un solo caso)
test('setup.chmod imposta i permessi prima dello script', async () => {
  const r = await gradeScript(withCase({ setup: { chmod: { 'a.txt': '614' } }, expect: { exit: 0, stdout: '614 a.txt' } }), exDir, 'stat -c "%a %n" a.txt', executor);
  expect(r.outcome).toBe('pass');
});

test('setup.chmod rifiuta percorsi fuori da work/ e non-file', async () => {
  const out = await gradeScript(withCase({ setup: { chmod: { '../script.sh': '777' } }, expect: { exit: 0 } }), exDir, 'true', executor);
  expect(out.outcome).toBe('error');
  const dir = await gradeScript(withCase({ setup: { chmod: { '.': '777' } }, expect: { exit: 0 } }), exDir, 'true', executor);
  expect(dir.outcome).toBe('error');
});

test('fixture opzionale: work/ vuota', async () => {
  const e = withCase({ expect: { exit: 0, stdout: '0' } });
  delete (e.cases[0] as { fixture?: string }).fixture;
  expect((await gradeScript(e, exDir, 'ls -A | wc -l', executor)).outcome).toBe('pass');
});

test.runIf(caps.bwrap)('setup.processes: ps vede solo i processi finti, {{pid:nome}} sostituito', async () => {
  const r = await gradeScript(withCase({ setup: { processes: ['server1', 'backup3'] }, expect: { exit: 0, stdout: '{{pid:server1}}' } }), exDir, 'pgrep -x server1; ps -e -o comm= | grep -E "node|vitest" && exit 9 || true', executor);
  expect(r.outcome).toBe('pass');
});

test.runIf(caps.bwrap)('kill nello script non tocca i processi reali', async () => {
  const outside = spawn('bash', ['-c', `exec -a ${marker} sleep 3002`], { detached: true, stdio: 'ignore' });
  try {
    const r = await gradeScript(withCase({ setup: { processes: ['firefox'] }, expect: { exit: 0, processes: { gone: ['firefox'] } } }), exDir, `pkill sleep; pkill firefox; pkill -f ${marker}; true`, executor);
    expect(r.checks.find((c) => c.name.endsWith(': processi'))?.passed).toBe(true);
    expect(spawnSync('pgrep', ['-f', marker]).status).toBe(0);
  } finally {
    outside.kill('SIGKILL');
  }
});

test.runIf(caps.bwrap)('expect.processes: running fallisce se il processo è stato ucciso', async () => {
  const r = await gradeScript(withCase({ setup: { processes: ['firefox'] }, expect: { exit: 0, processes: { running: ['firefox'] } } }), exDir, 'pkill firefox; true', executor);
  expect(r.checks.find((c) => c.name.endsWith(': processi'))?.passed).toBe(false);
});

test('senza bwrap i casi con processi non vengono eseguiti', async () => {
  const noBwrap = { ...executor, caps: { ...executor.caps, bwrap: false }, exec: vi.fn() };
  const r = await gradeScript(withCase({ setup: { processes: ['firefox'] }, expect: { exit: 0 } }), exDir, 'pkill firefox', noBwrap);
  expect(r.outcome).toBe('error');
  expect(noBwrap.exec).not.toHaveBeenCalled();
  expect(r.checks[0]!.name).toBe('sandbox: namespace dei PID');
});

test('FIFO lasciata al posto del file atteso: niente blocco, controllo file fallito', async () => {
  const e = withCase({ expect: { exit: 0, files: { 'copia.txt': 'x' } } });
  const t0 = Date.now();
  const r = await gradeScript(e, exDir, 'mkfifo copia.txt', executor);
  expect(Date.now() - t0).toBeLessThan(4000);
  expect(r.checks.find((c) => c.name === 'caso: file copia.txt')).toMatchObject({ passed: false, message: 'copia.txt non è un file regolare' });
  expect(r.outcome).toBe('fail');
});

test('symlink al posto del file atteso: non viene seguito', async () => {
  const e = withCase({ expect: { exit: 0, files: { 'copia.txt': 'riga uno\nriga due' } } });
  const r = await gradeScript(e, exDir, 'ln -s a.txt copia.txt', executor);
  expect(r.checks.find((c) => c.name === 'caso: file copia.txt')).toMatchObject({ passed: false, message: 'copia.txt non è un file regolare' });
  expect(r.outcome).toBe('fail');
});

test.runIf(caps.bwrap)('kill -9 -1 con processi finti: controllo processi fallito esplicito anche senza expect.processes', async () => {
  const e = withCase({ setup: { processes: ['firefox'] }, expect: { exit: 'nonzero' } });
  const r = await gradeScript(e, exDir, 'echo x; kill -9 -1', executor);
  expect(r.outcome).toBe('fail');
  expect(r.checks.find((c) => c.name === 'caso: processi')).toMatchObject({ passed: false });
  expect(r.checks.find((c) => c.name === 'caso: processi')!.message).toContain('wrapper');
});

const BIG = 'head -c 70000 /dev/zero | tr "\\0" a';

test('stdoutTruncated segue il caso di cui si riporta lo stdout', async () => {
  const grossoFalso = await gradeScript(withCase({ expect: { exit: 0, stdout: 'x' } }), exDir, BIG, executor);
  expect(grossoFalso.stdoutTruncated).toBe(true);
  expect(grossoFalso.stdout!.length).toBeLessThanOrEqual(65536);
  // due casi falliti: si riporta lo stdout del primo, e il flag deve riguardare quello
  const caso = (name: string, arg: string): ScriptCase => ({ name, args: [arg], fixture: 'base', expect: { exit: 0, stdout: 'atteso' } });
  const src = `if [ "$1" = g ]; then ${BIG}; else echo poco; fi`;
  const piccoloPrima = await gradeScript({ ...ex, cases: [caso('uno', 'p'), caso('due', 'g')] }, exDir, src, executor);
  expect(piccoloPrima.stdout).toBe('poco\n');
  expect(piccoloPrima.stdoutTruncated).toBeUndefined();
  const grossoPrima = await gradeScript({ ...ex, cases: [caso('uno', 'g'), caso('due', 'p')] }, exDir, src, executor);
  expect(grossoPrima.stdoutTruncated).toBe(true);
});

test('sandbox che non parte durante l\'esecuzione: guasto del computer, non errore dello studente', async () => {
  const broken: Executor = {
    caps,
    exec: async () => ({ status: 'ok', exitCode: 1, signal: null, stdout: '', stderr: 'bwrap: Creating new namespace failed: Resource temporarily unavailable\n', stdoutTruncated: false, stderrTruncated: false, durationMs: 0 }),
  };
  expect(await gradeScript(ex, exDir, solution, broken)).toMatchObject({ outcome: 'error', infrastructure: true });
});

test('uno script che imita l\'errore della sandbox resta un fallimento', async () => {
  const r = await gradeScript(ex, exDir, 'echo "bwrap: finto" >&2; exit 1', executor);
  expect(r.outcome).toBe('fail');
  expect(r.infrastructure).toBeUndefined();
});

test.each(['chmod 444 .', 'mkdir d; touch d/f; chmod 000 d', 'chmod 000 . ..'])('permessi tolti dallo script (%s): fallimento con report, nessuna cartella rimasta', async (cmd) => {
  const left = () => readdirSync(tmpdir()).filter((f) => f.startsWith('so-')).sort();
  const before = left();
  const r = await gradeScript(ex, exDir, `${cmd}; exit 3`, executor);
  expect(r.outcome).toBe('fail');
  expect(r.infrastructure).toBeUndefined();
  expect(left()).toEqual(before);
});

test('uno script che si toglie la cartella e imita la sandbox resta un fallimento', async () => {
  const r = await gradeScript(ex, exDir, 'chmod 000 .; echo "bwrap: finto" >&2; exit 1', executor);
  expect(r.outcome).toBe('fail');
  expect(r.infrastructure).toBeUndefined();
});
