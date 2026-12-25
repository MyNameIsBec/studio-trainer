/**
 * Verifica gli esercizi R.
 *
 *   node scripts/verify-r.ts [--content DIR] [--only ID]
 *
 * Per ogni esercizio in `<DIR>/r` (default `content/statistica`): `solution.R` e ogni file di `corrette/` passano, ogni file
 * di `sbagliate/` fallisce esattamente i controlli della sua prima riga (`# fallisce: oggetto, ...`), `starter.R` fallisce.
 * Al più 4 processi R alla volta. Esce con 1 se qualcosa non torna, se mancano `corrette`/`sbagliate` o se non ci sono esercizi.
 */
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { GradeReport } from '@so/shared';
import { FORBIDDEN_CHECK, gradeAllR, PLOTS_CHECK, RUN_CHECK } from '../server/src/r/grader.ts';
import { loadRExercises, type RExerciseData } from '../server/src/r/module.ts';
import { detectR, NO_R } from '../server/src/r/run.ts';
import { createExecutor, type Executor } from '../server/src/runner/executor.ts';
import { detectSandbox } from '../server/src/runner/sandbox.ts';

const MIN_VARIANTS = 2;

const { values } = parseArgs({
  options: { content: { type: 'string', default: path.join(import.meta.dirname, '../content/statistica') }, only: { type: 'string' } },
});
const install = await detectR();
if (!install) {
  console.error(NO_R);
  process.exit(1);
}

/** Lo stesso esecutore con al più `limit` comandi in corso; gli altri aspettano, senza consumare il loro tempo massimo. */
function limited(executor: Executor, limit: number): Executor {
  let free = limit;
  const waiting: (() => void)[] = [];
  return {
    caps: executor.caps,
    async exec(...args) {
      if (free > 0) free--;
      else await new Promise<void>((go) => waiting.push(go));
      try {
        return await executor.exec(...args);
      } finally {
        const go = waiting.shift();
        if (go) go();
        else free++;
      }
    },
  };
}
const deps = { executor: limited(createExecutor(await detectSandbox()), Math.min(4, availableParallelism())), install };

interface Job { file: string; expect: 'passa' | 'fallisce' | Set<string> }

/** Gli oggetti (o `esecuzione`, `grafici`, `funzioni vietate`) dichiarati nella prima riga di un file sbagliato. */
function declared(text: string): Set<string> | null {
  const m = /^# fallisce: (.+)$/.exec(text.split('\n')[0]!);
  return m ? new Set(m[1]!.split(',').map((s) => s.trim())) : null;
}
const variants = (dir: string, sub: string): string[] => {
  const full = path.join(dir, sub);
  return fs.existsSync(full) ? fs.readdirSync(full).filter((f) => f.endsWith('.R')).sort().map((f) => `${sub}/${f}`) : [];
};

const problems: string[] = [];
const plans: { ex: RExerciseData; dir: string; jobs: Job[] }[] = [];
const exercises = loadRExercises(values.content).filter((e) => values.only === undefined || e.data.id === values.only);
if (exercises.length === 0) problems.push('nessun esercizio da verificare');
for (const { dir, data: ex } of exercises) {
  const jobs: Job[] = [];
  const right = variants(dir, 'corrette');
  const wrong = variants(dir, 'sbagliate');
  if (right.length < MIN_VARIANTS || wrong.length < MIN_VARIANTS) problems.push(`${ex.id}: servono almeno ${MIN_VARIANTS} file in corrette/ e in sbagliate/`);
  for (const file of ['solution.R', ...right]) jobs.push({ file, expect: 'passa' });
  for (const file of wrong) {
    const names = declared(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (names) jobs.push({ file, expect: names });
    else problems.push(`${ex.id}/${file}: la prima riga deve essere «# fallisce: oggetto, ...»`);
  }
  jobs.push({ file: 'starter.R', expect: 'fallisce' });
  plans.push({ ex, dir, jobs });
}

/** Che cosa non torna, o null. */
function problemOf(ex: RExerciseData, expect: Job['expect'], report: GradeReport): string | null {
  const failed = report.checks.filter((c) => !c.passed);
  const detail = failed.map((c) => `\n    ${c.name}: ${c.message}${c.expected === undefined ? '' : `\n      atteso   ${c.expected.replaceAll('\n', '\n               ')}\n      ottenuto ${c.actual?.replaceAll('\n', '\n               ')}`}`).join('');
  if (report.infrastructure) return `non si può correggere${detail}`;
  if (expect === 'passa') return report.outcome === 'pass' ? null : `doveva passare${detail}`;
  if (expect === 'fallisce') return report.outcome === 'fail' ? null : 'doveva fallire';
  const objectOf = new Map(ex.checks.map((c) => [c.name, c.object]));
  const got = new Set(failed.map((c) => objectOf.get(c.name) ?? c.name));
  const known = new Set([...objectOf.values(), RUN_CHECK, PLOTS_CHECK, FORBIDDEN_CHECK]);
  const unknown = [...expect].filter((n) => !known.has(n));
  if (unknown.length > 0) return `controlli inesistenti nella prima riga: ${unknown.join(', ')}`;
  const missing = [...expect].filter((n) => !got.has(n));
  const extra = [...got].filter((n) => !expect.has(n));
  if (missing.length === 0 && extra.length === 0) return null;
  return `dovevano fallire: ${[...expect].join(', ')}; sono falliti: ${[...got].join(', ') || 'nessuno'}${detail}`;
}

const started = Date.now();
await Promise.all(plans.map(async ({ ex, dir, jobs }) => {
  const reports = await gradeAllR(ex, dir, jobs.map(({ file }) => fs.readFileSync(path.join(dir, file), 'utf8')), deps);
  jobs.forEach(({ file, expect }, i) => {
    const problem = problemOf(ex, expect, reports[i]!);
    console.log(`${problem ? 'NO' : 'ok'}  ${ex.id}/${file}`);
    if (problem) problems.push(`${ex.id}/${file}: ${problem}`);
  });
}));
console.log(`\n${exercises.length} esercizi, ${plans.reduce((n, p) => n + p.jobs.length, 0)} correzioni in ${Math.round((Date.now() - started) / 1000)} s`);
for (const p of problems) console.log(`\n${p}`);
process.exitCode = problems.length === 0 ? 0 : 1;
