/**
 * Avvia l'app vera con progressi temporanei e controlla ciò che dipende dal computer: note, R, Java, bash e C.
 * È la prova che gira su Windows a ogni modifica (`.github/workflows/windows.yml`). Uso, dopo `npm run build -w web`:
 *   node scripts/prova-avvio.ts [--monitor N]      quanti monitor correggere (di solito 2)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { CodeExerciseView, ExerciseSummary, GradeReport, SolutionView, BundledNote, ChapterPath } from '@so/shared';

const { values } = parseArgs({ options: { monitor: { type: 'string', default: '2' } } });
const windows = process.platform === 'win32';
const port = 5299;
const base = `http://localhost:${port}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), windows ? 'prova perché ' : 'prova-perché-')); // come C:\Users\Niccolò Rossi; su Linux R rifiuta gli spazi in TMPDIR
const temp = path.join(data, 'temp');
fs.mkdirSync(temp);
const server = spawn(process.execPath, ['server/src/main.ts'], {
  cwd: path.join(import.meta.dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, SO_PORT: String(port), SO_DATA_DIR: data, TMPDIR: temp, TEMP: temp, TMP: temp },
});
let log = '';
server.stdout.on('data', (d) => { log += d; });
server.stderr.on('data', (d) => { log += d; });

let failed = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok    ' : 'NO    '}${name}${ok || !detail ? '' : `: ${detail}`}`);
};
const get = async <T>(url: string): Promise<T> => {
  const r = await fetch(base + url);
  if (!r.ok) throw new Error(`${url}: ${r.status} ${await r.text()}`);
  return (await r.json()) as T;
};
const grade = async (at: string, source: string): Promise<GradeReport> => {
  const r = await fetch(`${base}${at}/grade`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source }) });
  if (!r.ok) throw new Error(`${at}: ${r.status} ${await r.text()}`);
  return (await r.json()) as GradeReport;
};
const why = (r: GradeReport): string => JSON.stringify({ outcome: r.outcome, compile: r.compileOutput, checks: r.checks.filter((c) => !c.passed), stdout: r.stdout }).slice(0, 1500);

/** La soluzione di ogni esercizio deve passare. */
async function solutions(prefix: string, kind: string, pick: (e: ExerciseSummary) => boolean = () => true, limit = Infinity): Promise<void> {
  const list = (await get<ExerciseSummary[]>(`${prefix}/exercises?kind=${kind}`)).filter(pick).slice(0, limit);
  check(`${kind}: ci sono esercizi`, list.length > 0);
  // Due alla volta: di più rallenterebbero i correttori fino al limite di tempo.
  const next = list.values();
  await Promise.all([0, 1].map(async () => {
    for (const e of next) {
      const at = `${prefix}/exercises/${kind}/${e.id}`;
      const { code } = await get<SolutionView>(`${at}/solution`);
      const r = await grade(at, code);
      check(`${kind} ${e.id}: la soluzione passa (${r.durationMs} ms)`, r.outcome === 'pass', why(r));
    }
  }));
}

try {
  for (let i = 0; i < 60 && !(await fetch(`${base}/api/health`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 500));
  check('la pagina si apre', (await fetch(base)).ok, log);

  // Note: tutte le lezioni e tutte le fonti degli esercizi.
  const { vault } = await get<BundledNote>('/api/note?file=x').catch(() => ({ vault: false }));
  console.log(vault ? 'Note: dal vault' : 'Note: quelle incluse');
  for (const p of ['', '/statistica', '/fisica']) {
    const paths = await get<ChapterPath[]>(`/api${p}/study`);
    const steps = paths.flatMap((c) => c.steps.map((s) => `/api${p}/study/${c.chapter}/${encodeURIComponent(s.sezione)}`));
    const bad: string[] = [];
    for (const s of steps) await get(s).catch((e: Error) => bad.push(e.message));
    check(`lezioni${p || ' di Sistemi Operativi'}: ${steps.length} tappe`, steps.length > 0 && bad.length === 0, bad.slice(0, 3).join(' | '));
  }
  if (!vault) {
    const links = new Set<string>();
    for (const [p, kind] of [['/api', 'script'], ['/api', 'program'], ['/api', 'monitor'], ['/api/statistica', 'r']] as const) {
      for (const e of await get<ExerciseSummary[]>(`${p}/exercises?kind=${kind}`)) links.add((await get<CodeExerciseView>(`${p}/exercises/${kind}/${e.id}`)).source.note);
    }
    const bad: string[] = [];
    for (const n of links) await get(`/api/note?file=${encodeURIComponent(n)}`).catch((e: Error) => bad.push(e.message));
    check(`note citate dagli esercizi: ${links.size}`, bad.length === 0, bad.join(' | '));
  }

  await solutions('/api/statistica', 'r');
  const loop = await grade('/api/statistica/exercises/r/2026-01-22-e4', 'repeat {}');
  check('R: un ciclo infinito viene fermato', loop.outcome !== 'pass' && loop.durationMs < 40_000, why(loop));
  const wrong = await grade('/api/statistica/exercises/r/2026-01-22-e4', 'x <- "è"\nprint(x)');
  check('R: una risposta sbagliata non passa, gli accenti restano', wrong.outcome === 'fail' && JSON.stringify(wrong).includes('è'), why(wrong));

  await solutions('/api', 'program', (e) => e.id.startsWith('j'));
  await solutions('/api', 'monitor', undefined, Number(values.monitor));
  const spin = await grade('/api/exercises/program/j01-somma-posizioni', 'public class X { void f() { int perché = } }');
  check('Java: un errore di compilazione si legge', spin.outcome === 'error' && !!spin.compileOutput && !spin.infrastructure, why(spin));

  for (const [kind, id] of [['script', 's03-righe-error'], ['program', 'f02-somma-figlio']] as const) {
    if (!windows) await solutions('/api', kind, (e) => e.id === id);
    else {
      const r = await grade(`/api/exercises/${kind}/${id}`, 'x');
      check(`${kind}: su Windows si dice perché non si corregge`, r.infrastructure === true && why(r).includes('WSL'), why(r));
    }
  }
} catch (e) {
  check('prova interrotta', false, String(e));
} finally {
  const gone = new Promise((r) => { server.once('exit', r); });
  server.kill();
  await gone;
  fs.rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
if (failed > 0) console.log(`\n--- server ---\n${log}`);
console.log(failed === 0 ? '\nTutto a posto' : `\n${failed} controlli non riusciti`);
process.exit(failed === 0 ? 0 : 1);
