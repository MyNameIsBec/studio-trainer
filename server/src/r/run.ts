import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFile, lstat, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { installCommand, missingPackages, type RRunView } from '@so/shared';
import { NO_BWRAP_WARNING } from '../exercises/sandbox-warning.ts';
import { resolveRscript, WINDOWS } from '../runner/platform.ts';
import { didNotStart, type Executor } from '../runner/executor.ts';
import { MAX_OUTPUT_BYTES, R_TIMEOUT_MS } from '../runner/limits.ts';
import type { RunResult } from '../runner/process.ts';
import { withWorkDir } from '../runner/workdir.ts';
import { normalizeSource } from '../script/normalize.ts';

const RSCRIPT = resolveRscript(process.env);
const DETECT_TIMEOUT_MS = 20000;
const MAX_PLOTS_SHOWN = 12;
const MAX_PLOT_BYTES = 1024 * 1024;
const MAX_OBJECTS_BYTES = 16 * 1024 * 1024;
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** I pacchetti usati dagli esercizi e dagli appelli. */
export const NEEDED_PACKAGES = ['MASS', 'dplyr', 'labstatR', 'moments'];
const MISSING_MARK = 'manca ';
const LIB_MARK = 'cartella ';
const DETECT = `writeLines(paste0("${LIB_MARK}", .libPaths()))
for (p in c(${NEEDED_PACKAGES.map((p) => `"${p}"`).join(', ')})) if (!length(find.package(p, quiet = TRUE))) writeLines(paste0("${MISSING_MARK}", p))`;

export const NO_R = WINDOWS ? 'Manca R: installalo e riavvia l’app' : 'Manca R (/usr/bin/Rscript): installalo e riprova';

/** R del computer: le cartelle dei pacchetti, comprese quelle dell'utente (nella sandbox HOME è un'altra). */
export interface RInstall {
  libs: string[];
  /** Pacchetti fra quelli di `NEEDED_PACKAGES` che non ci sono. */
  missing?: string[];
}
export interface RDeps { executor: Executor; install: RInstall | null }

/** Chiede a R, fuori dalla sandbox, dove sono i pacchetti e quali mancano; null se R non c'è. */
export async function detectR(): Promise<RInstall | null> {
  // Da un file: su Windows `Rscript -e` perde le virgolette e gli a capo.
  const dir = await mkdtemp(join(tmpdir(), 'so-r-'));
  try {
    const script = join(dir, 'pacchetti.R');
    await writeFile(script, DETECT);
    return await new Promise((resolve) => {
      execFile(RSCRIPT, ['--vanilla', script], { timeout: DETECT_TIMEOUT_MS, windowsHide: true }, (err, stdout) => {
        if (err) return resolve(null);
        const after = (mark: string): string[] => stdout.split(/\r?\n/).filter((l) => l.startsWith(mark)).map((l) => l.slice(mark.length));
        resolve({ libs: after(LIB_MARK), missing: after(MISSING_MARK) });
      });
    });
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

/** Quali di questi pacchetti nomina il codice: `library(p)`, `p::f`, `data(d, package = "p")`. I commenti non contano. */
export function packagesUsed(source: string, among: string[]): string[] {
  const code = source.replace(/#.*/g, '');
  return among.filter((p) => new RegExp(`\\b(?:library|require|requireNamespace|loadNamespace)\\s*\\(\\s*["']?${p}(?![\\w.])|(?<![\\w.])${p}::|\\bpackage\\s*=\\s*["']${p}["']`).test(code));
}

/** Che cosa installare, se al codice manca un pacchetto. */
export const packagesAdvice = (names: string[]): string => `${missingPackages(names)}: in R dai ${installCommand(names)} e riprova. Non dipende dal tuo codice.`;

/** Avvia il harness in `root`, dove deve già esserci ciò che `mode` legge. */
export async function execHarness(mode: 'esegui' | 'correggi', root: string, work: string, deps: { executor: Executor; install: RInstall }): Promise<RunResult> {
  // copiati: dentro bwrap /tmp è un tmpfs nuovo, la root invece è montata
  for (const f of ['harness.R', 'compare.R']) await copyFile(join(import.meta.dirname, f), join(root, f));
  return deps.executor.exec(RSCRIPT, ['--vanilla', join(root, 'harness.R'), mode, root], {
    root, cwd: work, profile: 'r', timeoutMs: R_TIMEOUT_MS,
    env: {
      R_LIBS_USER: deps.install.libs.join(delimiter),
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

async function readPlots(dir: string, names: string[]): Promise<string[]> {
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
  beforeError?: RRunView['beforeError'];
  skippedFrom?: number;
  unclosed?: true;
  ran?: RRunView['ran'];
  next?: number;
  infrastructure?: true;
  /** Fermato dal tempo o ucciso (memoria?): può dipendere dal computer carico, non solo dal codice. */
  interrupted?: true;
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

interface Located { message: string; line: number }
interface RunMeta { error?: Located; late?: true; quit?: number; plots: number; before?: boolean; before_errors?: Located[]; skipped?: number; unclosed?: true }
interface Span { from: number; to: number; next?: number }
interface Progress { line: number; plots: number; before: boolean }

/** Ciò che precede una selezione, dall'inizio del file. `cut`: la selezione comincia in mezzo a una riga di codice. */
interface Before { text: string; cut: boolean; lines: number }

function beforeOf(before: string | undefined, code: string): Before | null {
  if (!before) return null;
  const { source: text } = normalizeSource(before);
  const rows = text.split('\n');
  // se dopo c'è solo un commento o la fine della riga, l'istruzione prima della selezione è finita
  return { text, cut: rows.at(-1)!.trim() !== '' && !/^\s*(#|\n|$)/.test(code), lines: rows.length - 1 };
}

/**
 * Quale parte del file eseguire: `before` precede una selezione e `after` la segue; `line` è la riga del cursore, e allora
 * il sorgente è tutto il file.
 */
export interface RPart { before?: string; after?: string; line?: number }

/** Il primo errore, in ordine di riga, e quanti altri; con `stopped` conta quello che ha fermato tutto. */
function beforeErrorOf(errors: Located[], stopped?: { message: string; line?: number }): RRunView['beforeError'] {
  const first = stopped ?? [...errors].sort((a, b) => a.line - b.line)[0];
  if (!first) return undefined;
  const more = stopped ? 0 : errors.length - 1;
  return { ...first, ...(more > 0 && { more }), ...(stopped && { stopped: true as const }) };
}

async function readJson<T>(path: string): Promise<T | null> {
  const text = await readRegular(path, MAX_OUTPUT_BYTES);
  try { return text && JSON.parse(text.toString('utf8')) as T; } catch { return null; }
}

/**
 * Esegue il codice nella sandbox; `wanted`: gli oggetti da conservare per la correzione. Ciò che precede la parte da
 * eseguire gira prima, in silenzio; le righe degli errori si contano dall'inizio del file.
 */
export async function executeR(source: string, wanted: string[], deps: RDeps, part: RPart = {}): Promise<RExecution> {
  const { source: code, notices } = normalizeSource(source);
  const before = beforeOf(part.before, code);
  const selection = before !== null || part.line !== undefined;
  const empty = { stdout: '', stdoutTruncated: false, plots: [], plotCount: 0, notes: [], notices, objects: null, durationMs: 0 };
  const { install, executor } = deps;
  if (!install) return { ...empty, error: { message: NO_R }, infrastructure: true };
  return withWorkDir([], async (root, work): Promise<RExecution> => {
    await mkdir(join(root, 'plots'));
    await writeFile(join(root, 'code.R'), '\n'.repeat(before?.lines ?? 0) + code);
    if (before) {
      await writeFile(join(root, 'before.R'), before.text);
      if (before.cut) await writeFile(join(root, 'cut'), '');
      // unito come testo: il taglio può cadere a metà riga
      if (part.after !== undefined) await writeFile(join(root, 'whole'), before.text + code + normalizeSource(part.after).source);
    }
    if (part.line !== undefined) await writeFile(join(root, 'line'), `${part.line}\n`);
    const mark = `studio-trainer-${randomUUID()}`;
    if (selection) await writeFile(join(root, 'mark'), `${mark}\n`);
    await writeFile(join(root, 'wanted.txt'), wanted.map((w) => `${w}\n`).join(''));
    const r = await execHarness('esegui', root, work, { executor, install });
    if (await didNotStart(r, executor, 'r')) return { ...empty, error: { message: 'Impossibile avviare R nella sandbox' }, infrastructure: true };

    const meta = await readJson<RunMeta>(join(root, 'run.json'));
    const progress = meta ? null : await readJson<Progress>(join(root, 'progress.json'));
    // R si è fermato prima di arrivare alla selezione
    const early = selection && (meta ? meta.before === true : progress?.before !== false);
    const hidden = selection ? (await readRegular(join(root, 'hidden.txt'), MAX_OUTPUT_BYTES))?.toString('utf8').split(/\r?\n/) ?? [] : [];
    const images = early ? [] : (await readdir(join(root, 'plots')).catch(() => []))
      .filter((f) => f.endsWith('.png') && !hidden.includes(f)).sort();
    const pages = images.length;
    const notes = [
      ...(r.stdoutTruncated ? [`Uscita troncata a ${MAX_OUTPUT_BYTES / 1024} KB`] : []),
      ...(pages > MAX_PLOTS_SHOWN ? [`Si vedono solo le prime ${MAX_PLOTS_SHOWN} immagini su ${pages}`] : []),
    ];
    const span = part.line === undefined ? null : await readJson<Span>(join(root, 'span.json'));
    // senza il segno (uscita troncata prima) non si sa che cosa sia della selezione: non si mostra nulla
    const marked = r.stdout.indexOf(`${mark}\n`);
    const stdout = !selection ? r.stdout : marked < 0 ? '' : r.stdout.slice(marked + mark.length + 1);
    const out = {
      stdout, stdoutTruncated: r.stdoutTruncated, plots: await readPlots(join(root, 'plots'), images), notices, durationMs: r.durationMs,
      objects: await readRegular(join(root, 'objects.rds'), MAX_OBJECTS_BYTES),
      ...(meta?.skipped !== undefined && { skippedFrom: meta.skipped }),
      ...(meta?.unclosed && { unclosed: true as const }),
      ...(span && { ran: { from: span.from, to: span.to }, ...(span.next !== undefined && { next: span.next }) }),
    };
    if (!meta) {
      const message = r.status === 'timeout'
        ? `tempo scaduto: R non ha finito entro ${R_TIMEOUT_MS / 1000} s`
        : 'R si è interrotto all’improvviso (memoria esaurita?)';
      const error = { message, ...(progress && { line: progress.line }) };
      if (early) return { ...out, stdout: '', plotCount: 0, notes: [], beforeError: beforeErrorOf([], error)! };
      return { ...out, plotCount: Math.max(progress?.plots ?? 0, out.plots.length), notes, error, interrupted: true };
    }
    const errors = meta.before_errors ?? [];
    if (early) {
      const stopped = meta.quit === undefined ? errors.at(-1)! : { message: '`quit()` chiude R: la selezione non è stata eseguita', line: meta.quit };
      return { ...out, stdout: '', plotCount: 0, notes: [], beforeError: beforeErrorOf(errors, stopped)! };
    }
    const beforeError = beforeErrorOf(errors);
    if (meta.quit !== undefined) notes.push(`quit() alla riga ${meta.quit} chiude R: ciò che segue non è stato eseguito`);
    return { ...out, plotCount: meta.plots, notes, ...(meta.error && { error: meta.error }), ...(meta.late && { interrupted: true as const }), ...(beforeError && { beforeError }) };
  });
}

/** «Esegui»: nessuna correzione. Gli avvisi vanno in coda all'uscita, tra parentesi quadre. `part`: quale parte del file. */
export async function runR(source: string, deps: RDeps, before?: string, part: Omit<RPart, 'before'> = {}): Promise<RRunView> {
  const r = await executeR(source, [], deps, { before, ...part });
  const lacking = r.error || r.beforeError ? packagesUsed([before, source].join('\n'), deps.install?.missing ?? []) : [];
  const tail = [...(deps.executor.caps.bwrap ? [] : [NO_BWRAP_WARNING]), ...r.notes, ...(lacking.length > 0 ? [packagesAdvice(lacking)] : [])].map((n) => `[${n}]\n`).join('');
  return {
    stdout: r.stdout + (tail && r.stdout && !r.stdout.endsWith('\n') ? '\n' : '') + tail,
    ...(r.error && { error: r.error }), ...(r.beforeError && { beforeError: r.beforeError }),
    ...(r.skippedFrom !== undefined && { skippedFrom: r.skippedFrom }), ...(r.unclosed && { unclosed: r.unclosed }),
    ...(r.ran && { ran: r.ran }), ...(r.next !== undefined && { next: r.next }), plots: r.plots, durationMs: r.durationMs, ...(r.infrastructure && { infrastructure: true }),
  };
}
