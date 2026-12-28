import { copyFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import type { CheckResult, GradeReport } from '@so/shared';
import { didNotStart, type Executor } from '../runner/executor.ts';
import { COMPILE_TIMEOUT_MS, JAVA_TIMEOUT_MS, MAX_OUTPUT_BYTES } from '../runner/limits.ts';
import { truncateUtf8, type RunResult } from '../runner/process.ts';
import { javacOptions, javaOptions } from '../runner/platform.ts';
import { JAVA_BIN, neverStarted } from '../runner/sandbox.ts';
import { withWorkDir } from '../runner/workdir.ts';
import { newHarnessKey, readHarnessResult, type HarnessResult } from './harness-result.ts';

export type { HarnessResult } from './harness-result.ts';

export interface MonitorExercise {
  id: string;
  title: string;
  chapter: 11;
  family: 'monitor';
  exam?: string;
  className: string;
  testClass: string;
  /** Tipi di evento che ogni round di stress emette di sicuro: passati al harness come `-Dso.eventi` (F22). */
  requiredEvents: string[];
  source: { note: string; section: string };
  originalTrace: string;
  notes: string[];
  errata: string[];
  study?: string[];
}

/** Libreria comune del harness (Traccia, Harness). */
export const MONITOR_LIB_DIR = join(import.meta.dirname, '../../../content/monitor/_lib');

export interface MonitorDeps {
  executor: Executor;
  seed: number;
  /** Cartella del JDK (java e javac); default JAVA_BIN, null = Java non disponibile. */
  javaBin?: string | null;
  /** Cartella di Traccia.java e Harness.java; default MONITOR_LIB_DIR. */
  libDir?: string;
  /** Proprietà `-D` aggiuntive per la JVM del harness (es. marcatori dei test); non possono sostituire quelle del correttore. */
  jvmProperties?: Record<string, string>;
}

/** Dipendenze di compileMonitor/runHarness, con Java già risolto. */
export interface MonitorRunDeps {
  executor: Executor;
  javaBin: string;
  libDir?: string;
  jvmProperties?: Record<string, string>;
  /** Round di stress; default 5. Con 0 si eseguono solo gli scenari (per i test dei contenuti). */
  rounds?: number;
}

const ROUNDS = 5;
const STDERR_SHOWN = 2000;
const TIMEOUT_CHECK = `tempo scaduto (${JAVA_TIMEOUT_MS / 1000} s)`;
const RESULT_CHECK = 'risultato del harness';
const SIGNATURE_CHECK = 'firme dello scheletro';
const STDERR_LABEL = '--- System.err ---\n';
const PACKAGE_NOTICE = 'Rimuovi la dichiarazione package: la classe del monitor deve stare nel package di default (come Traccia).';

const check = (name: string, passed: boolean, message: string): CheckResult => ({ name, passed, severity: 'error', message });

/** Dichiarazione `package` vera (a inizio riga, fuori dai commenti di riga). */
const hasPackage = (source: string): boolean => /^\s*package\s+[\w.]+\s*;/m.test(source);

const javaFiles = async (d: string): Promise<string[]> => (await readdir(d)).filter((f) => f.endsWith('.java')).sort();
const classFiles = async (d: string): Promise<string[]> => (await readdir(d)).filter((f) => f.endsWith('.class'));

/**
 * Compila lo scheletro in `<build>/skel`, poi in `<build>/lib` il codice fidato (libreria + `<testClass>.java`) con
 * `-cp skel`; quindi il sorgente dello studente in `<build>/work` con `-cp lib`. Nessuna classe dello scheletro (nemmeno
 * quelle ausiliarie) finisce in `lib`, che nell'esecuzione viene prima di `work`: oscurerebbe quella dello studente. Il
 * sorgente dello studente non è mai compilato insieme al codice fidato: una sua classe `System` (o `String`…) nel package di default
 * oscurerebbe java.lang anche nel harness. `<build>` è la root di un `withWorkDir` (montata nella sandbox).
 * Un errore nella libreria è un errore interno (eccezione), non dello studente.
 */
export async function compileMonitor(build: string, ex: MonitorExercise, exDir: string, source: string, deps: MonitorRunDeps):
  Promise<{ ok: true } | { ok: false; output: string; infrastructure?: boolean }> {
  const javac = join(deps.javaBin, 'javac');
  const libSrc = deps.libDir ?? MONITOR_LIB_DIR;
  const [trusted, skel, lib, work] = ['src', 'skel', 'lib', 'work'].map((d) => join(build, d)) as [string, string, string, string];
  for (const d of [trusted, skel, lib]) await mkdir(d);
  const libFiles = await javaFiles(libSrc);
  for (const f of libFiles) await copyFile(join(libSrc, f), join(trusted, f));
  for (const f of [`${ex.testClass}.java`, `${ex.className}.java`]) await copyFile(join(exDir, f), join(trusted, f));
  const compileTrusted = async (args: string[]): Promise<void> => {
    const r = await deps.executor.exec(javac, [...javacOptions(), '-encoding', 'UTF-8', '-proc:none', ...args],
      { root: build, cwd: trusted, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
    if (r.status !== 'ok' || r.exitCode !== 0) {
      throw new Error(`${ex.id}: compilazione della libreria del harness fallita (${r.status}): ${r.stderr || r.stdout}`);
    }
  };
  await compileTrusted(['-d', skel, ...libFiles, `${ex.className}.java`]);
  await compileTrusted(['-cp', skel, '-d', lib, ...libFiles, `${ex.testClass}.java`]);

  const file = `${ex.className}.java`;
  await writeFile(join(work, file), source);
  const r = await deps.executor.exec(javac, [...javacOptions(), '-encoding', 'UTF-8', '-proc:none', '-cp', lib, file],
    { root: build, cwd: work, profile: 'java', timeoutMs: COMPILE_TIMEOUT_MS });
  const output = [r.stdout, r.stderr].filter((s) => s.trim() !== '').join('\n');
  if (r.status === 'timeout') return { ok: false, output: `${output}\nCompilazione interrotta: oltre ${COMPILE_TIMEOUT_MS / 1000} s`.trim() };
  if (r.status !== 'ok' || r.exitCode !== 0) {
    return { ok: false, output: output || 'Compilazione fallita', ...(neverStarted(r) && { infrastructure: true }) };
  }
  return { ok: true };
}

/**
 * Esegue il harness su quanto compilato da compileMonitor in `<build>`, in una directory nuova (le classi vengono
 * copiate: esecuzioni concorrenti sulla stessa build non si vedono). La chiave HMAC viaggia solo sullo stdin; il
 * risultato è scritto fuori da `work/` e letto con readHarnessResult (null = mancante, scaduto o alterato).
 */
export async function runHarness(build: string, ex: MonitorExercise, seed: number, deps: MonitorRunDeps):
  Promise<{ h: HarnessResult | null; run: RunResult }> {
  return withWorkDir([], async (root, work) => {
    const lib = join(root, 'lib');
    await mkdir(lib);
    for (const f of await classFiles(join(build, 'lib'))) await copyFile(join(build, 'lib', f), join(lib, f));
    for (const f of await classFiles(join(build, 'work'))) await copyFile(join(build, 'work', f), join(work, f));
    const key = newHarnessKey();
    const resultPath = join(root, 'harness-result.json');
    const extra = Object.entries(deps.jvmProperties ?? {}).map(([k, v]) => `-D${k}=${v}`);
    const run = await deps.executor.exec(join(deps.javaBin, 'java'), [
      ...javaOptions(), '-Xmx256m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1',
      // proprietà del correttore dopo quelle aggiuntive: a parità di nome vince l'ultima
      ...extra, `-Dso.risultato=${resultPath}`, `-Dso.eventi=${ex.requiredEvents.join(',')}`,
      '-cp', `${lib}${delimiter}.`, ex.testClass, String(seed), String(deps.rounds ?? ROUNDS),
    ], { root, cwd: work, profile: 'java', timeoutMs: JAVA_TIMEOUT_MS, stdin: `${key}\n` });
    return { h: await readHarnessResult(resultPath, key), run };
  });
}

/**
 * Dump dei thread ridotto alle chiamate del codice dell'esercizio: via i frame del JDK (`Object.wait`…) e della
 * libreria (`Harness$…`), restano lo stato del thread e i metodi del monitor (e del test) in cui è fermo.
 */
function monitorDump(dump: string): string {
  return dump.split('\n').filter((l) => !/^\s+at (java\.base\/|Harness\w*[$.])/.test(l)).join('\n').trimEnd();
}

/**
 * Errori di linkage della JVM → cosa manca nel sorgente dello studente. Il test è compilato contro lo scheletro: un
 * metodo rinominato o con altri tipi non dà un errore di compilazione ma un NoSuchMethodError all'esecuzione. `text` è
 * il messaggio dell'eccezione o lo stderr della JVM; null se non è un errore di questo tipo su una classe dell'esercizio.
 */
function explainLinkage(ex: MonitorExercise, text: string): string | null {
  const m = /\bjava\.lang\.(NoSuchMethodError|NoSuchFieldError|NoClassDefFoundError|IllegalAccessError|AbstractMethodError|InstantiationError|IncompatibleClassChangeError): (.+)/.exec(text);
  if (!m) return null;
  const [, error, detail] = m as unknown as [string, string, string];
  // solo classi del package di default che deve fornire lo studente (il monitor e le ausiliarie dello scheletro)
  const own = (cls: string): boolean => !/^(Harness\w*|Traccia)$/.test(cls.split('$')[0]!) && cls.split('$')[0] !== ex.testClass;
  const explain = (): string | null => {
    if (error === 'NoClassDefFoundError') {
      return /^[\w$]+$/.test(detail) && own(detail) ? `Il sorgente deve definire la classe ${detail.replaceAll('$', '.')}` : null;
    }
    const sig = /'(\S+) ([\w$]+)\.([\w$]+|<init>)\((.*?)\)'/.exec(detail);
    if (sig && own(sig[2]!)) {
      const short = (t: string): string => t.replace(/\b(?:\w+\.)+/g, '').replaceAll('$', '.');
      const [ret, cls, name, params] = [short(sig[1]!), sig[2]!.replaceAll('$', '.'), sig[3]!, short(sig[4]!)];
      const what = name === '<init>' ? `il costruttore \`${cls}(${params})\`` : `il metodo \`${ret} ${name}(${params})\` in ${cls}`;
      const keep = `non cambiare nome, parametri o tipo di ritorno dello scheletro`;
      if (error === 'NoSuchMethodError' || error === 'AbstractMethodError') return `Manca ${what}: ${keep}`;
      const which = name === '<init>' ? `Il costruttore \`${cls}(${params})\`` : `Il metodo \`${ret} ${name}(${params})\` di ${cls}`;
      if (error === 'IllegalAccessError') return `${which} non è accessibile: deve restare public come nello scheletro`;
      return `${which} è dichiarato in modo diverso dallo scheletro (static aggiunto o tolto?)`;
    }
    if (!new RegExp(`\\b${ex.className}\\b`).test(detail)) return null;
    if (error === 'InstantiationError') return `La classe ${ex.className} non deve essere abstract né un'interfaccia`;
    return `La classe ${ex.className} non corrisponde allo scheletro: non cambiarne la dichiarazione, i metodi o i campi già presenti`;
  };
  const why = explain();
  return why === null ? null : `${why}\n(errore della JVM: ${error}: ${detail})`;
}

/** Eccezioni tipiche di un errore di sincronizzazione → causa probabile; null per le altre. */
function explainException(message: string): string | null {
  const first = message.split('\n')[0]!;
  if (/IllegalMonitorStateException/.test(first)) {
    return 'Causa probabile: `wait()`, `notify()` o `notifyAll()` chiamati fuori da un metodo `synchronized` dello stesso oggetto (con `Lock`/`Condition`: senza avere il lock, o `wait()` al posto di `await()`).';
  }
  // `"this.coda" is null` o `"this.code[<local1>]" is null`: il campo, o un elemento del suo array, non è mai stato creato
  const missing = /NullPointerException.*"(?:this|\w+)\.(\w+)((?:\[[^"]*\])*)" is null/.exec(first);
  if (missing) {
    return missing[2] === ''
      ? `Causa probabile: il campo \`${missing[1]}\` non è mai stato inizializzato. Assegnalo nella dichiarazione o nel costruttore (attenzione a non dichiarare lì una variabile locale con lo stesso nome).`
      : `Causa probabile: gli elementi dell'array \`${missing[1]}\` non sono mai stati creati: dopo \`new Tipo[n]\` valgono tutti \`null\`.`;
  }
  if (/IndexOutOfBoundsException|NoSuchElementException|NullPointerException|NegativeArraySize/.test(first)) {
    return 'Causa probabile: `if` al posto di `while` attorno a `wait()`. Al risveglio la condizione può essere di nuovo falsa (un altro thread ha già preso il posto o svuotato la coda): va ricontrollata.';
  }
  if (/ConcurrentModificationException/.test(first)) {
    return 'Causa probabile: la stessa collezione è modificata mentre la si scorre, o da un metodo non `synchronized`.';
  }
  return null;
}

const POLLING_WARNING = 'Attesa attiva a intervalli: i thread si svegliano da soli (`wait(ms)` o `sleep`) e nessun metodo chiama `notifyAll()` o `signalAll()`. '
  + 'Il risultato è giusto, ma non è il modo in cui funziona un monitor: chi cambia lo stato deve svegliare chi attende. All\'esame perderesti punti.';

const TIMED_WAIT_WARNING = 'Attesa a tempo: un\'attesa come `wait(ms)` fa ripartire i thread da soli, quindi può nascondere un `notifyAll()` o un `signalAll()` mancante, che questa correzione non vedrebbe. '
  + 'Chi cambia lo stato deve svegliare chi attende: togli il tempo (`wait()`, `await()`) e correggi di nuovo. Il tempo serve solo a un aging che legge l\'orologio.';

/**
 * Avviso per un sorgente che attende a tempo: polling se nessuno segnala mai, oppure possibile segnale mancante coperto dal
 * tempo. Si guarda il sorgente e non lo stato dei thread (TIMED_WAITING), che è lo stesso con un aging a tempo legittimo:
 * quello però legge l'orologio, o usa il valore reso da `await`.
 */
export function timedWaitWarning(source: string): string | null {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$|"(?:\\.|[^"\\\n])*"/gm, ' ');
  const timed = /\bwait\s*\(\s*[^)\s]|\bawait(?:Nanos|Until)?\s*\(\s*[^)\s]|\bsleep\s*\(|\bparkNanos\s*\(|\bonSpinWait\s*\(|\byield\s*\(/.test(code);
  if (!timed) return null;
  if (!/\b(?:notify|notifyAll|signal|signalAll|release|unpark|countDown)\s*\(/.test(code)) return POLLING_WARNING;
  const readsTime = /\b(?:nanoTime|currentTimeMillis)\s*\(|\bInstant\s*\.\s*now\s*\(|(?:=|!|\breturn\b|\bif\s*\()\s*[\w.[\]]+\.await(?:Nanos|Until)?\s*\(\s*[^)\s]/.test(code);
  return readsTime ? null : TIMED_WAIT_WARNING;
}

/** Gli scenari che cercano un risveglio mancante dopo un ingresso agiscono sul lock dell'oggetto, non su un `Lock`. */
const LOCK_NOTICE = 'Con Lock e Condition questo controllo non trova un signal mancante dopo un ingresso: ricontrollalo a mano.';
const LOST_WAKEUP_SCENARIO = /^scenario: .* insieme: /;

/**
 * stdout dello studente con in coda, sotto un'etichetta, il suo stderr (`System.err.println` di debug), entro 64 KB in
 * tutto. Se non ci stanno entrambi, allo stderr spetta fino a metà dello spazio.
 */
function studentOutput(run: RunResult): { text: string; truncated: boolean } {
  const cut = run.stdoutTruncated || run.stderrTruncated;
  if (run.stderr.trim() === '') return { text: run.stdout, truncated: cut };
  const out = Buffer.from(run.stdout), err = Buffer.from(run.stderr);
  const room = MAX_OUTPUT_BYTES - STDERR_LABEL.length - 1; // 1: eventuale a capo dopo stdout
  const outMax = Math.max(room - err.length, Math.floor(room / 2));
  const o = truncateUtf8(out, outMax);
  const e = truncateUtf8(err, room - Buffer.byteLength(o.text));
  const sep = o.text === '' || o.text.endsWith('\n') ? '' : '\n';
  return { text: `${o.text}${sep}${STDERR_LABEL}${e.text}`, truncated: cut || o.truncated || e.truncated };
}

const tail = (s: string, n: number): string => (s.length > n ? `…${s.slice(-n)}` : s);

/**
 * Esito del harness → GradeReport. Risultato mancante (null) non è mai pass: sempre un controllo fallito esplicito.
 * `notStarted`: la JVM non è partita per un guasto del computer (vedi `didNotStart`).
 */
export function harnessToReport(ex: MonitorExercise, h: HarnessResult | null, run: RunResult, notStarted = run.status === 'spawn-error'): GradeReport {
  const output = studentOutput(run);
  const base = {
    exerciseId: ex.id, kind: 'monitor' as const, notices: [] as string[], durationMs: run.durationMs,
    stdout: output.text, ...(output.truncated && { stdoutTruncated: true }),
  };
  const outputWarnings = output.truncated ? [`output troncato a ${MAX_OUTPUT_BYTES / 1024} KB`] : [];

  const timeoutCheck = check(TIMEOUT_CHECK, false,
    `Il harness non ha terminato entro ${JAVA_TIMEOUT_MS / 1000} s: thread bloccati per sempre (deadlock) o che non terminano mai?`);

  if (h === null) {
    if (notStarted) {
      return { ...base, outcome: 'error', infrastructure: true, warnings: outputWarnings, checks: [check(RESULT_CHECK, false, 'Impossibile avviare java')] };
    }
    if (run.status === 'timeout') return { ...base, outcome: 'fail', warnings: outputWarnings, checks: [timeoutCheck] };
    const linkage = explainLinkage(ex, run.stderr);
    if (linkage !== null) return { ...base, outcome: 'error', warnings: outputWarnings, checks: [check(SIGNATURE_CHECK, false, linkage)] };
    const msg = [
      `Il harness non ha prodotto un risultato valido (JVM terminata in modo anomalo, risultato mancante o alterato; codice d'uscita ${run.exitCode ?? run.signal ?? '?'}).`,
      ...(run.stderr.trim() ? [`stderr:\n${tail(run.stderr.trim(), STDERR_SHOWN)}`] : []),
    ].join('\n');
    return { ...base, outcome: 'error', warnings: outputWarnings, checks: [check(RESULT_CHECK, false, msg)] };
  }

  let windowGiven = false;
  const checks = h.checks.map((c): CheckResult => {
    if (c.passed) return check(c.name, true, c.message);
    const linkage = c.name === 'eccezione' ? explainLinkage(ex, c.message.split('\n')[0]!) : null;
    if (linkage !== null) return check(SIGNATURE_CHECK, false, linkage);
    const cause = c.name === 'eccezione' ? explainException(c.message) : null;
    const parts = [c.name === 'deadlock' ? `Deadlock: ${c.message}` : cause ? `${c.message.split('\n')[0]}\n${cause}\n${c.message.split('\n').slice(1).join('\n')}`.trimEnd() : c.message];
    if ((c.name === 'deadlock' || c.name === 'terminazione') && h.dump.trim()) {
      const head = c.name === 'deadlock' ? 'Thread fermi' : 'Thread non terminati';
      parts.push(`${head} (stato e chiamate in corso):\n${monitorDump(h.dump)}`);
    }
    if (!windowGiven && h.eventi.length > 0) {
      parts.push(`Ultimi eventi (#seq thread TIPO id dati):\n${h.eventi.join('\n')}`);
      windowGiven = true;
    }
    return check(c.name, false, parts.join('\n'));
  });
  const anyFailed = checks.some((c) => !c.passed);
  // un'eccezione nel monitor è un difetto del codice dello studente: `error` resta per ciò che non si è potuto correggere
  const wrongSignature = checks.some((c) => c.name === SIGNATURE_CHECK);
  let outcome: GradeReport['outcome'] = wrongSignature ? 'error' : h.esito === 'pass' && !anyFailed ? 'pass' : 'fail';
  if (outcome !== 'pass' && !anyFailed) checks.push(check(RESULT_CHECK, false, `Esito del harness "${h.esito}" senza controlli falliti`));
  // Il harness finisce sempre con halt(0): scaduto o ucciso dopo aver scritto il risultato non è mai un pass.
  // Nella sandbox un SIGKILL può arrivare come codice 137, quindi conta qualunque uscita diversa da 0.
  if (run.status === 'timeout') {
    checks.unshift(timeoutCheck);
    if (outcome === 'pass') outcome = 'fail';
  } else if (run.status !== 'ok' || run.exitCode !== 0) {
    checks.unshift(check(RESULT_CHECK, false,
      `La JVM è terminata in modo anomalo (codice d'uscita ${run.exitCode ?? run.signal ?? '?'}) dopo aver scritto il risultato`));
    if (outcome === 'pass') outcome = 'error';
  }
  return { ...base, outcome, checks, warnings: [...h.avvisi, ...outputWarnings] };
}

/**
 * Correttore monitor: compilazione in due passi (libreria fidata, poi sorgente dello studente) → harness con stress
 * e scenari nella sandbox → risultato firmato → GradeReport.
 */
export async function gradeMonitor(ex: MonitorExercise, exDir: string, source: string, deps: MonitorDeps): Promise<GradeReport> {
  const started = Date.now();
  const notices = hasPackage(source) ? [PACKAGE_NOTICE] : [];
  const done = (r: Omit<GradeReport, 'exerciseId' | 'kind' | 'notices' | 'durationMs'>): GradeReport =>
    ({ exerciseId: ex.id, kind: 'monitor', notices, ...r, durationMs: Date.now() - started });

  const javaBin = deps.javaBin === undefined ? JAVA_BIN : deps.javaBin;
  if (javaBin === null) {
    return done({
      outcome: 'error', infrastructure: true, warnings: [],
      checks: [check('java disponibile', false, 'Java non disponibile: serve un JDK con java e javac nella stessa cartella, raggiungibile dal PATH del server')],
    });
  }
  const runDeps: MonitorRunDeps = { executor: deps.executor, javaBin, libDir: deps.libDir, jvmProperties: deps.jvmProperties };
  return withWorkDir([], async (build) => {
    const comp = await compileMonitor(build, ex, exDir, source, runDeps);
    if (!comp.ok) {
      // javac suggerirebbe di rinominare il file, che lo studente non può fare
      const hint = /should be declared in a file named/.test(comp.output) ? `; nel file ${ex.className}.java l'unica classe public deve essere ${ex.className}` : '';
      return done({ outcome: 'error', ...(comp.infrastructure && { infrastructure: true }), compileOutput: comp.output, warnings: [], checks: [check('compilazione', false, `Errore di compilazione${hint}`)] });
    }
    const { h, run } = await runHarness(build, ex, deps.seed, runDeps);
    const { exerciseId: _id, kind: _kind, notices: _n, durationMs: _d, ...rest } = harnessToReport(ex, h, run, h === null && await didNotStart(run, deps.executor, 'java'));
    if (rest.outcome !== 'pass') return done(rest);
    if (/\bnewCondition\s*\(/.test(source) && rest.checks.some((c) => LOST_WAKEUP_SCENARIO.test(c.name))) notices.push(LOCK_NOTICE);
    const warning = timedWaitWarning(source);
    return done(warning === null ? rest : { ...rest, warnings: [warning, ...rest.warnings] });
  });
}
