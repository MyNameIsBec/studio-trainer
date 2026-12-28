/** Ciò che cambia fra Linux e Windows. Le funzioni ricevono la piattaforma, così si provano anche dall'altra. */
import { accessSync, constants, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

export type Platform = NodeJS.Platform;
type Env = Record<string, string | undefined>;

export const WINDOWS = process.platform === 'win32';

/** Bash, fork, pipe e processi POSIX su Windows non ci sono: quegli esercizi si correggono solo dentro WSL. */
export const LINUX_ONLY = 'Su Windows gli script bash e gli esercizi in C non si possono correggere: avvia l’app dentro WSL (come si fa: LEGGIMI-WINDOWS.md). Tutto il resto funziona anche qui.';

/** Come si avvia l'app con un'impostazione diversa, per i messaggi. */
export const startWith = (name: string, value: string | number, windows = WINDOWS): string =>
  (windows ? `«set ${name}=${value}» e poi «npm start» nel Prompt dei comandi` : `${name}=${value} npm start`);

/** Una variabile d'ambiente: su Windows il nome può essere scritto `Path` o `PATH`. */
export function envValue(env: Env, name: string): string | undefined {
  return env[name] ?? env[Object.keys(env).find((k) => k.toUpperCase() === name) ?? name];
}

const isExecutable = (p: string): boolean => {
  try {
    accessSync(p, constants.X_OK);
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

const subdirs = (dir: string): string[] => {
  try {
    // La versione più recente per prima: jdk-21 prima di jdk-9.
    return readdirSync(dir).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).map((d) => path.join(dir, d));
  } catch {
    return [];
  }
};

const exe = (name: string, platform: Platform): string => (platform === 'win32' ? `${name}.exe` : name);

/** Le cartelle in cui gli installatori per Windows mettono i programmi. */
const programDirs = (env: Env): string[] => {
  const local = envValue(env, 'LOCALAPPDATA');
  return [envValue(env, 'PROGRAMFILES') ?? 'C:\\Program Files', envValue(env, 'PROGRAMW6432'), local && path.join(local, 'Programs')]
    .filter((d): d is string => !!d);
};

const JDK_VENDORS = ['Java', 'Eclipse Adoptium', 'Microsoft', 'Amazon Corretto', 'Zulu', 'BellSoft'];

/**
 * Cartella di un JDK usabile dalla sandbox: per ogni cartella del PATH (in ordine) che contiene `java`, si prende
 * il realpath di `java` e si accetta la sua cartella solo se contiene anche `javac`. Così si scartano gli shim
 * (es. mise, che nella sandbox girerebbe con HOME=<root> e fallirebbe) e i JRE senza compilatore. Se nel PATH non c'è si
 * guarda in JAVA_HOME e dove di solito si installa: un JDK appena installato può non essere quello predefinito.
 */
export function resolveJavaBin(pathEnv: string, env: Env = {}, platform: Platform = process.platform, linuxJvms?: string): string | null {
  const windows = platform === 'win32';
  const jdkIn = (dir: string): string | null => {
    const java = path.join(dir, exe('java', platform));
    if (!isExecutable(java)) return null;
    let real: string;
    try { real = realpathSync(java); } catch { return null; }
    const bin = path.dirname(real);
    return isExecutable(path.join(bin, exe('java', platform))) && isExecutable(path.join(bin, exe('javac', platform))) ? bin : null;
  };
  const home = envValue(env, 'JAVA_HOME');
  const installed = windows
    ? programDirs(env).flatMap((d) => JDK_VENDORS.flatMap((v) => subdirs(path.join(d, v))))
    : linuxJvms ? subdirs(linuxJvms) : [];
  // Su Windows una cartella del PATH può essere fra virgolette.
  const dirs = [
    ...pathEnv.split(windows ? ';' : ':').map((d) => (windows ? d.replaceAll('"', '') : d)).filter((d) => d !== ''),
    ...(home ? [home, ...installed] : installed).map((d) => path.join(d, 'bin')),
  ];
  for (const d of dirs) {
    const found = jdkIn(d);
    if (found) return found;
  }
  return null;
}

/** Il comando di R. Su Windows l'installatore non lo mette nel PATH: si cerca dove si installa, la versione più recente. */
export function resolveRscript(env: Env, platform: Platform = process.platform): string {
  if (platform !== 'win32') return '/usr/bin/Rscript';
  const dirs = [
    ...(envValue(env, 'PATH') ?? '').split(';').map((d) => d.replaceAll('"', '')).filter((d) => d !== ''),
    ...(envValue(env, 'R_HOME') ? [path.join(envValue(env, 'R_HOME')!, 'bin')] : []),
    ...programDirs(env).flatMap((d) => subdirs(path.join(d, 'R'))).map((d) => path.join(d, 'bin')),
  ];
  return dirs.map((d) => path.join(d, 'Rscript.exe')).find(isExecutable) ?? 'Rscript.exe';
}

/** Ciò che serve a Windows per avviare un programma; con le lingue fissate come su Linux, dove messaggi e ordinamento sono quelli di C. */
export function windowsEnv(root: string, env: Env, extraPath: string | null): Record<string, string> {
  const system = envValue(env, 'SYSTEMROOT') ?? 'C:\\Windows';
  return {
    SystemRoot: system,
    ComSpec: `${system}\\System32\\cmd.exe`,
    PATH: [`${system}\\System32`, system, ...(extraPath ? [extraPath] : [])].join(';'),
    TEMP: root, TMP: root, TMPDIR: root, HOME: root, USERPROFILE: root,
    LANGUAGE: 'en', LC_COLLATE: 'C', LC_TIME: 'C',
  };
}

/** Su Windows Java scrive con la codifica e nella lingua del sistema: così scrive come su Linux. */
const JAVA_LIKE_LINUX = ['-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-Dfile.encoding=UTF-8', '-Duser.language=en'];
export const javaOptions = (windows = WINDOWS): string[] => (windows ? JAVA_LIKE_LINUX : []);
export const javacOptions = (windows = WINDOWS): string[] => (windows ? JAVA_LIKE_LINUX.map((o) => `-J${o}`) : []);
