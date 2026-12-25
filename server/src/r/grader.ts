import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CheckResult, GradeReport } from '@so/shared';
import { withWorkDir } from '../runner/workdir.ts';
import { normalizeSource } from '../script/normalize.ts';
import { execHarness, executeR, packagesAdvice, packagesUsed, readRegular, type RDeps, type RExecution } from './run.ts';

/** Un valore da controllare; le regole di confronto sono in content/statistica/r/README.md. */
export interface RCheck {
  name: string;
  /** Oggetto che il codice dello studente deve creare. */
  object: string;
  /** Altre espressioni valide, valutate dopo `solution.R`. */
  accept?: string[];
  /** Tolleranza relativa. */
  tol?: number;
  form: 'numero' | 'vettore' | 'tabella' | 'testo' | 'modello';
  ordered?: boolean;
  names?: boolean;
  /** Le etichette sono coppie di gruppi: `B-A` vale quanto `A-B`. */
  pairs?: boolean;
}

export interface RExercise {
  id: string;
  checks: RCheck[];
  /** Quanti grafici servono almeno. */
  plots?: number;
  /** Funzioni che il codice non può chiamare. */
  forbidden?: string[];
}

/** Nomi dei controlli che non vengono da `checks`. */
export const RUN_CHECK = 'esecuzione';
export const PLOTS_CHECK = 'grafici';
export const FORBIDDEN_CHECK = 'funzioni vietate';

const MAX_RESULT_BYTES = 1024 * 1024;

const check = (name: string, passed: boolean, message: string, extra: Partial<CheckResult> = {}): CheckResult =>
  ({ name, passed, severity: 'error', message, ...extra });

/** I controlli come codice R: una stringa JSON è anche una stringa R. */
function checksLiteral(checks: RCheck[]): string {
  const str = (s: string): string => JSON.stringify(s);
  const flag = (b: boolean | undefined): string => (b === undefined ? 'NA' : b ? 'TRUE' : 'FALSE');
  const items = checks.map((c) =>
    `list(object = ${str(c.object)}, form = ${str(c.form)}, accept = c(character(), ${(c.accept ?? []).map(str).join(', ') || 'NULL'}), `
    + `tol = ${c.tol ?? 'NA'}, ordered = ${flag(c.ordered)}, names = ${flag(c.names)}, pairs = ${flag(c.pairs ?? false)})`);
  return `list(\n${items.join(',\n')}\n)\n`;
}

interface Compared { passed: boolean; missing?: boolean; message: string; expected?: string; actual?: string }

/** `results`: null se di quella risposta non c'è alcun oggetto. */
interface Answer { results: Compared[] | null; forbidden: string[] }

type Comparison = { answers: Answer[] } | { broken: string };

/**
 * Confronta in un processo R nuovo: gli oggetti dello studente arrivano come dati, il suo codice no.
 * Un elemento di `answers` per ogni risposta.
 */
async function compareObjects(ex: RExercise, dir: string, sources: string[], runs: RExecution[], { executor, install }: RDeps): Promise<Comparison> {
  if (!install) return { answers: [] };
  return withWorkDir([], async (root, work) => {
    await copyFile(join(dir, 'solution.R'), join(root, 'solution.R'));
    await writeFile(join(root, 'checks.R'), checksLiteral(ex.checks));
    await writeFile(join(root, 'forbidden.txt'), (ex.forbidden ?? []).map((f) => `${f}\n`).join(''));
    await mkdir(join(root, 'code'));
    await mkdir(join(root, 'objects'));
    for (const [i, { objects }] of runs.entries()) {
      await writeFile(join(root, 'code', `${i + 1}.R`), normalizeSource(sources[i]!).source);
      if (objects) await writeFile(join(root, 'objects', `${i + 1}.rds`), objects);
    }
    const r = await execHarness('correggi', root, work, { executor, install });
    const text = await readRegular(join(root, 'check.json'), MAX_RESULT_BYTES);
    if (!text) return { broken: r.status === 'timeout' ? 'il confronto non è finito in tempo' : r.stderr.trim() || 'il confronto non è partito' };
    return JSON.parse(text.toString('utf8')) as Comparison;
  });
}

/** Esegue il codice, poi confronta gli oggetti che ha creato, anche se si è fermato a metà. */
export async function gradeR(ex: RExercise, dir: string, source: string, deps: RDeps): Promise<GradeReport> {
  return (await gradeAllR(ex, dir, [source], deps))[0]!;
}

/** Come `gradeR` per più risposte allo stesso esercizio, con un solo processo di confronto. */
export async function gradeAllR(ex: RExercise, dir: string, sources: string[], deps: RDeps): Promise<GradeReport[]> {
  const started = Date.now();
  const wanted = [...new Set(ex.checks.map((c) => c.object))];
  const runs = await Promise.all(sources.map((s) => executeR(s, wanted, deps)));
  const comparison = await compareObjects(ex, dir, sources, runs, deps);
  const missing = deps.install?.missing ?? [];
  const solution = missing.length > 0 ? await readFile(join(dir, 'solution.R'), 'utf8') : '';
  return runs.map((run, i) => {
    const report = { ...reportOf(ex, run, 'broken' in comparison ? comparison : comparison.answers[i]!), durationMs: Date.now() - started };
    // Senza un pacchetto che la risposta o la soluzione usano non si sa se la risposta è giusta: non è un fallimento.
    const lacking = report.outcome === 'pass' ? [] : packagesUsed(`${sources[i]}\n${solution}`, missing);
    return lacking.length === 0 ? report : { ...report, outcome: 'error', infrastructure: true, checks: [check(RUN_CHECK, false, packagesAdvice(lacking))] };
  });
}

function reportOf(ex: RExercise, run: RExecution, compared: Answer | { broken: string }): Omit<GradeReport, 'durationMs'> {
  const report = (outcome: GradeReport['outcome'], checks: CheckResult[], infrastructure = false): Omit<GradeReport, 'durationMs'> => ({
    exerciseId: ex.id, kind: 'r', outcome, ...(infrastructure && { infrastructure }), checks, warnings: run.notes, notices: run.notices,
    stdout: run.stdout, ...(run.stdoutTruncated && { stdoutTruncated: true }), plots: run.plots,
  });
  if (run.infrastructure) return report('error', [check(RUN_CHECK, false, run.error?.message ?? '')], true);

  const line = run.error?.line;
  const checks = [run.error
    ? check(RUN_CHECK, false, `${line === undefined ? '' : `Riga ${line}: `}${run.error.message}`)
    : check(RUN_CHECK, true, 'Il codice arriva in fondo senza errori')];
  if ('broken' in compared) {
    return report('error', [...checks, check('correttore', false, `La soluzione di riferimento non si può eseguire: ${compared.broken}`)], true);
  }
  if (compared.results === null) {
    const why = run.error ? 'R è stato interrotto prima di poterlo salvare' : 'gli oggetti creati sono troppo grandi per essere corretti';
    for (const c of ex.checks) checks.push(check(c.name, false, `\`${c.object}\` non è disponibile: ${why}`, run.error && { missing: c.object }));
  } else {
    const stopped = `il codice si è fermato prima${line === undefined ? '' : `, alla riga ${line}`}`;
    compared.results.forEach(({ missing, message, ...c }, i) =>
      checks.push({
        name: ex.checks[i]!.name, severity: 'error', ...c, message: missing && run.error ? `${message} (${stopped})` : message,
        // Con un motivo più preciso (nome quasi giusto, cancellato, troppo grande) resta un errore da leggere.
        ...(missing && message === `manca l'oggetto \`${ex.checks[i]!.object}\`` && { missing: ex.checks[i]!.object }),
      }));
  }
  if (ex.plots !== undefined) {
    checks.push(check(PLOTS_CHECK, run.plotCount >= ex.plots, `Grafici disegnati: ${run.plotCount}; ne servono almeno ${ex.plots}`));
  }
  if (ex.forbidden) {
    const names = (fs: string[]): string => fs.map((f) => `\`${f}\``).join(', ');
    const used = compared.forbidden;
    checks.push(check(FORBIDDEN_CHECK, used.length === 0, used.length === 0
      ? `Non usi ${names(ex.forbidden)}, come chiede la traccia`
      : `La traccia chiede di non usare ${names(used)}: fai i calcoli con le formule`));
  }
  return { ...report(checks.every((c) => c.passed) ? 'pass' : 'fail', checks), ...(run.interrupted && { interrupted: true }) };
}
