import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CheckResult, GradeReport } from '@so/shared';
import { withWorkDir } from '../runner/workdir.ts';
import { execHarness, executeR, readRegular, type RDeps, type RExecution } from './run.ts';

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
}

export interface RExercise {
  id: string;
  checks: RCheck[];
  /** Quanti grafici servono almeno. */
  plots?: number;
}

/** Nomi dei controlli che non vengono da `checks`. */
export const RUN_CHECK = 'esecuzione';
export const PLOTS_CHECK = 'grafici';

const MAX_RESULT_BYTES = 1024 * 1024;

const check = (name: string, passed: boolean, message: string, extra: Partial<CheckResult> = {}): CheckResult =>
  ({ name, passed, severity: 'error', message, ...extra });

/** I controlli come codice R: una stringa JSON è anche una stringa R. */
function checksLiteral(checks: RCheck[]): string {
  const str = (s: string): string => JSON.stringify(s);
  const flag = (b: boolean | undefined): string => (b === undefined ? 'NA' : b ? 'TRUE' : 'FALSE');
  const items = checks.map((c) =>
    `list(object = ${str(c.object)}, form = ${str(c.form)}, accept = c(character(), ${(c.accept ?? []).map(str).join(', ') || 'NULL'}), `
    + `tol = ${c.tol ?? 'NA'}, ordered = ${flag(c.ordered)}, names = ${flag(c.names)})`);
  return `list(\n${items.join(',\n')}\n)\n`;
}

interface Compared { passed: boolean; missing?: boolean; message: string; expected?: string; actual?: string }

type Comparison = { answers: Compared[][] } | { broken: string };

/**
 * Confronta in un processo R nuovo: gli oggetti dello studente arrivano come dati, il suo codice no.
 * Un elemento di `answers` per ogni elemento di `objects`.
 */
async function compareObjects(ex: RExercise, dir: string, objects: Buffer[], { executor, install }: RDeps): Promise<Comparison> {
  if (objects.length === 0 || !install) return { answers: [] };
  return withWorkDir([], async (root, work) => {
    await copyFile(join(dir, 'solution.R'), join(root, 'solution.R'));
    await writeFile(join(root, 'checks.R'), checksLiteral(ex.checks));
    await mkdir(join(root, 'objects'));
    for (const [i, bytes] of objects.entries()) await writeFile(join(root, 'objects', `${i + 1}.rds`), bytes);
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
  const comparison = await compareObjects(ex, dir, runs.flatMap((r) => r.objects ?? []), deps);
  let next = 0;
  return runs.map((run) => {
    const compared = run.objects && ('broken' in comparison ? comparison : comparison.answers[next++]!);
    return { ...reportOf(ex, run, compared), durationMs: Date.now() - started };
  });
}

function reportOf(ex: RExercise, run: RExecution, compared: Compared[] | { broken: string } | null): Omit<GradeReport, 'durationMs'> {
  const report = (outcome: GradeReport['outcome'], checks: CheckResult[], infrastructure = false): Omit<GradeReport, 'durationMs'> => ({
    exerciseId: ex.id, kind: 'r', outcome, ...(infrastructure && { infrastructure }), checks, warnings: run.notes, notices: run.notices,
    stdout: run.stdout, ...(run.stdoutTruncated && { stdoutTruncated: true }), plots: run.plots,
  });
  if (run.infrastructure) return report('error', [check(RUN_CHECK, false, run.error?.message ?? '')], true);

  const line = run.error?.line;
  const checks = [run.error
    ? check(RUN_CHECK, false, `${line === undefined ? '' : `Riga ${line}: `}${run.error.message}`)
    : check(RUN_CHECK, true, 'Il codice arriva in fondo senza errori')];
  if (compared === null) {
    for (const c of ex.checks) checks.push(check(c.name, false, `\`${c.object}\` non è disponibile: R è stato interrotto o gli oggetti sono troppo grandi`));
  } else if ('broken' in compared) {
    return report('error', [...checks, check('correttore', false, `La soluzione di riferimento non si può eseguire: ${compared.broken}`)], true);
  } else {
    const stopped = `il codice si è fermato prima${line === undefined ? '' : `, alla riga ${line}`}`;
    compared.forEach(({ missing, message, ...c }, i) =>
      checks.push({ name: ex.checks[i]!.name, severity: 'error', ...c, message: missing && run.error ? `${message} (${stopped})` : message }));
  }
  if (ex.plots !== undefined) {
    checks.push(check(PLOTS_CHECK, run.plotCount >= ex.plots, `Grafici disegnati: ${run.plotCount}; ne servono almeno ${ex.plots}`));
  }
  return report(checks.every((c) => c.passed) ? 'pass' : 'fail', checks);
}
