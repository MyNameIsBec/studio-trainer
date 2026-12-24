import { execFile } from 'node:child_process';
import { copyFile, lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RRunView } from '@so/shared';
import { NO_BWRAP_WARNING } from '../exercises/sandbox-warning.ts';
import { didNotStart, type Executor } from '../runner/executor.ts';
import { MAX_OUTPUT_BYTES, R_TIMEOUT_MS } from '../runner/limits.ts';
import type { RunResult } from '../runner/process.ts';
import { withWorkDir } from '../runner/workdir.ts';
import { normalizeSource } from '../script/normalize.ts';

const RSCRIPT = '/usr/bin/Rscript';
const DETECT_TIMEOUT_MS = 20000;
const MAX_PLOTS_SHOWN = 12;
const MAX_PLOT_BYTES = 1024 * 1024;
const MAX_OBJECTS_BYTES = 16 * 1024 * 1024;
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

export const NO_R = 'Manca R (/usr/bin/Rscript): installalo e riprova';

/** R del computer: le cartelle dei pacchetti, comprese quelle dell'utente (nella sandbox HOME è un'altra). */
export interface RInstall { libs: string[] }
export interface RDeps { executor: Executor; install: RInstall | null }

/** Chiede a R, fuori dalla sandbox, dove sono i pacchetti; null se R non c'è. */
export function detectR(): Promise<RInstall | null> {
  return new Promise((resolve) => {
    execFile(RSCRIPT, ['--vanilla', '-e', 'writeLines(.libPaths())'], { timeout: DETECT_TIMEOUT_MS }, (err, stdout) =>
      resolve(err ? null : { libs: stdout.split('\n').filter((l) => l.startsWith('/')) }));
  });
}

/** Avvia il harness in `root`, dove deve già esserci ciò che `mode` legge. */
export async function execHarness(mode: 'esegui' | 'correggi', root: string, work: string, deps: { executor: Executor; install: RInstall }): Promise<RunResult> {
  // copiati: dentro bwrap /tmp è un tmpfs nuovo, la root invece è montata
  for (const f of ['harness.R', 'compare.R']) await copyFile(join(import.meta.dirname, f), join(root, f));
  return deps.executor.exec(RSCRIPT, ['--vanilla', join(root, 'harness.R'), mode, root], {
    root, cwd: work, profile: 'r', timeoutMs: R_TIMEOUT_MS,
    env: {
      R_LIBS_USER: deps.install.libs.join(':'),
      // oltre, R dà un errore normale invece di essere ucciso con tutti gli oggetti
      R_MAX_VSIZE: '512Mb', OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1',
    },
  });
}

/** Legge solo file regolari (lstat) e non enormi: li ha potuti scrivere il codice dello studente. */
export async function readRegular(path: string, maxBytes: number): Promise<Buffer | null> {
  const st = await lstat(path).catch(() => null);
  if (!st?.isFile() || st.size > maxBytes) return null;
  return readFile(path).catch(() => null);
}

async function readPlots(dir: string): Promise<string[]> {
  const names = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.png')).sort();
  const plots: string[] = [];
  for (const name of names.slice(0, MAX_PLOTS_SHOWN)) {
    const png = await readRegular(join(dir, name), MAX_PLOT_BYTES);
    // un'immagine a metà (R ucciso mentre la scriveva) non ha il blocco finale
    if (png?.subarray(0, 4).equals(PNG_START) && png.subarray(-12).includes('IEND')) plots.push(`data:image/png;base64,${png.toString('base64')}`);
  }
  return plots;
}

export interface RExecution {
  stdout: string;
  stdoutTruncated: boolean;
  error?: RRunView['error'];
  infrastructure?: true;
  plots: string[];
  /** Grafici disegnati: più delle immagini se una ne contiene diversi (`par(mfrow = ...)`). */
  plotCount: number;
  /** Avvisi per lo studente. */
  notes: string[];
  notices: string[];
  /** Oggetti chiesti in `wanted`, serializzati da R: se è stato ucciso, quelli di prima dell'ultima istruzione. */
  objects: Buffer | null;
  durationMs: number;
}

interface RunMeta { error?: { message: string; line: number }; quit?: number; plots: number }

async function readJson<T>(path: string): Promise<T | null> {
  const text = await readRegular(path, MAX_OUTPUT_BYTES);
  try { return text && JSON.parse(text.toString('utf8')) as T; } catch { return null; }
}

/** Esegue il codice nella sandbox; `wanted`: gli oggetti da conservare per la correzione. */
export async function executeR(source: string, wanted: string[], deps: RDeps): Promise<RExecution> {
  const { source: code, notices } = normalizeSource(source);
  const empty = { stdout: '', stdoutTruncated: false, plots: [], plotCount: 0, notes: [], notices, objects: null, durationMs: 0 };
  const { install, executor } = deps;
  if (!install) return { ...empty, error: { message: NO_R }, infrastructure: true };
  return withWorkDir([], async (root, work): Promise<RExecution> => {
    await mkdir(join(root, 'plots'));
    await writeFile(join(root, 'code.R'), code);
    await writeFile(join(root, 'wanted.txt'), wanted.map((w) => `${w}\n`).join(''));
    const r = await execHarness('esegui', root, work, { executor, install });
    if (await didNotStart(r, executor, 'r')) return { ...empty, error: { message: 'Impossibile avviare R nella sandbox' }, infrastructure: true };

    const meta = await readJson<RunMeta>(join(root, 'run.json'));
    const pages = (await readdir(join(root, 'plots')).catch(() => [])).length;
    const notes = [
      ...(r.stdoutTruncated ? [`Uscita troncata a ${MAX_OUTPUT_BYTES / 1024} KB`] : []),
      ...(pages > MAX_PLOTS_SHOWN ? [`Si vedono solo le prime ${MAX_PLOTS_SHOWN} immagini su ${pages}`] : []),
    ];
    const out = {
      stdout: r.stdout, stdoutTruncated: r.stdoutTruncated, plots: await readPlots(join(root, 'plots')), notices, durationMs: r.durationMs,
      objects: await readRegular(join(root, 'objects.rds'), MAX_OBJECTS_BYTES),
    };
    if (!meta) {
      const message = r.status === 'timeout'
        ? `tempo scaduto: R non ha finito entro ${R_TIMEOUT_MS / 1000} s`
        : 'R si è interrotto all’improvviso (memoria esaurita?)';
      const last = await readJson<{ line: number; plots: number }>(join(root, 'progress.json'));
      return { ...out, plotCount: Math.max(last?.plots ?? 0, out.plots.length), notes, error: { message, ...(last && { line: last.line }) } };
    }
    if (meta.quit !== undefined) notes.push(`\`quit()\` alla riga ${meta.quit} chiude R: ciò che segue non è stato eseguito`);
    return {
      ...out, plotCount: meta.plots, notes, ...(meta.error && { error: meta.error }) };
  });
}

/** «Esegui»: nessuna correzione. Gli avvisi vanno in coda all'uscita, tra parentesi quadre. */
export async function runR(source: string, deps: RDeps): Promise<RRunView> {
  const r = await executeR(source, [], deps);
  const tail = [...(deps.executor.caps.bwrap ? [] : [NO_BWRAP_WARNING]), ...r.notes].map((n) => `[${n}]\n`).join('');
  return {
    stdout: r.stdout + (tail && r.stdout && !r.stdout.endsWith('\n') ? '\n' : '') + tail,
    ...(r.error && { error: r.error }), plots: r.plots, durationMs: r.durationMs, ...(r.infrastructure && { infrastructure: true }),
  };
}
