/**
 * Affidabilità del harness monitor (spec: < 1% di falsi negativi su 100 esecuzioni, obiettivo 0/100).
 *
 *   node scripts/verify-monitors.ts [--runs N] [--content DIR]
 *
 * Per ogni esercizio in `<DIR>/monitor` (default `content/`) compila una volta `solution/` e `alt/` e li esegue N volte
 * (default 100) con seed diversi, max(1, CPU/2) esecuzioni alla volta. Stampa `id/variante: passati/N` ed esce con 1
 * se una variante non passa N volte su N senza avvisi, non compila o manca (`alt/` è obbligatoria), o se non ci sono esercizi.
 */
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { compileMonitor, harnessToReport, runHarness, type MonitorRunDeps } from '../server/src/monitor/grader.ts';
import { loadMonitorExercises } from '../server/src/monitor/module.ts';
import { createExecutor } from '../server/src/runner/executor.ts';
import { JAVA_BIN, detectSandbox } from '../server/src/runner/sandbox.ts';
import { withWorkDir } from '../server/src/runner/workdir.ts';

const VARIANTS = ['solution', 'alt'] as const;
const FAILURES_SHOWN = 3;

const { values } = parseArgs({
  options: { runs: { type: 'string', default: '100' }, content: { type: 'string', default: path.join(import.meta.dirname, '..', 'content') } },
});
const runs = Number(values.runs);
if (!Number.isInteger(runs) || runs < 1) throw new Error(`--runs: intero positivo atteso, non ${values.runs}`);
if (JAVA_BIN === null) {
  console.error('Java non disponibile: serve un JDK con java e javac nella stessa cartella nel PATH');
  process.exit(1);
}

const concurrency = Math.max(1, Math.floor(availableParallelism() / 2));
// libreria del harness: sempre quella dell'app (content/monitor/_lib), anche con --content
const deps: MonitorRunDeps = { executor: createExecutor(await detectSandbox()), javaBin: JAVA_BIN };
// seed distanti: il harness usa seed..seed+4 per i 5 round, così nessun round si ripete tra esecuzioni
const seeds = Array.from({ length: runs }, (_, i) => (i + 1) * 1000);

/** Esegue `fn` su ogni elemento con al più `limit` chiamate in corso. */
async function pool<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const exercises = loadMonitorExercises(path.join(values.content, 'monitor'));
console.log(`${exercises.length} esercizi monitor, ${runs} esecuzioni per variante, ${concurrency} alla volta`);
let ok = exercises.length > 0; // niente da verificare non è un successo
for (const { dir, ex } of exercises) {
  for (const variant of VARIANTS) {
    const label = `${ex.id}/${variant}`;
    const file = path.join(dir, variant, `${ex.className}.java`);
    if (!fs.existsSync(file)) {
      console.log(`${label}: manca ${variant}/${ex.className}.java`);
      ok = false;
      continue;
    }
    const source = fs.readFileSync(file, 'utf8');
    await withWorkDir([], async (build) => {
      const comp = await compileMonitor(build, ex, dir, source, deps);
      if (!comp.ok) {
        console.log(`${label}: errore di compilazione\n${comp.output}`);
        ok = false;
        return;
      }
      const reports = await pool(seeds, concurrency, async (seed) => {
        const { h, run } = await runHarness(build, ex, seed, deps);
        return { seed, report: harnessToReport(ex, h, run) };
      });
      // anche un avviso conta: la soluzione deve evitare la posticipazione indefinita con ogni seed
      const failed = reports.filter((r) => r.report.outcome !== 'pass' || r.report.warnings.length > 0);
      console.log(`${label}: ${runs - failed.length}/${runs}`);
      for (const { seed, report } of failed.slice(0, FAILURES_SHOWN)) {
        const c = report.checks.find((k) => !k.passed);
        console.log(`  seed ${seed}: ${report.outcome}${c ? ` — ${c.name}: ${c.message.split('\n')[0]}` : report.warnings.map((w) => ` — avviso: ${w}`).join('')}`);
      }
      if (failed.length > 0) ok = false;
    });
  }
}
process.exitCode = ok ? 0 : 1;
