/** La logica di Windows provata da qualunque sistema: cartelle finte al posto di `C:\Program Files`. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { envValue, javacOptions, javaOptions, resolveJavaBin, resolveRscript, startWith, windowsEnv } from '../../src/runner/platform.ts';

let tmp: string;
beforeEach(() => { tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'so piattaforma '))); });
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

const put = (dir: string, ...names: string[]): string => {
  const d = path.join(tmp, dir);
  fs.mkdirSync(d, { recursive: true });
  for (const n of names) fs.writeFileSync(path.join(d, n), '', { mode: 0o755 });
  return d;
};

test('Windows: JDK fuori dal PATH, trovato dove lo mette l’installatore; vince il più recente', () => {
  put('Eclipse Adoptium/jdk-9/bin', 'java.exe', 'javac.exe');
  const jdk = put('Eclipse Adoptium/jdk-21.0.4/bin', 'java.exe', 'javac.exe');
  put('Eclipse Adoptium/jre-25/bin', 'java.exe');
  expect(resolveJavaBin('', { ProgramFiles: tmp }, 'win32')).toBe(jdk);
});

test('Windows: PATH con punti e virgola e virgolette; un JRE nel PATH non basta', () => {
  const jre = put('jre', 'java.exe');
  const jdk = put('mio jdk', 'java.exe', 'javac.exe');
  expect(resolveJavaBin(`${jre};"${jdk}"`, {}, 'win32')).toBe(jdk);
  expect(resolveJavaBin(jre, { ProgramFiles: path.join(tmp, 'vuota') }, 'win32')).toBeNull();
});

test('JAVA_HOME dopo il PATH, poi le versioni installate: un JDK che non è quello predefinito si trova', () => {
  const home = put('casa/bin', 'java', 'javac');
  const jre = put('jre', 'java');
  const jvms = path.join(tmp, 'jvm');
  const newest = put('jvm/java-27-openjdk/bin', 'java', 'javac');
  put('jvm/java-8-openjdk/bin', 'java');
  expect(resolveJavaBin(jre, { JAVA_HOME: path.dirname(home) }, 'linux', jvms)).toBe(home);
  expect(resolveJavaBin(jre, {}, 'linux', jvms)).toBe(newest);
  expect(resolveJavaBin(`${jre}:${home}`, {}, 'linux', jvms)).toBe(home);
});

test('Windows: Rscript nella versione più recente installata; su Linux il percorso di sempre', () => {
  put('R/R-4.9.1/bin', 'Rscript.exe');
  const r = put('R/R-4.10.0/bin', 'Rscript.exe');
  expect(resolveRscript({ ProgramFiles: tmp }, 'win32')).toBe(path.join(r, 'Rscript.exe'));
  expect(resolveRscript({ ProgramFiles: path.join(tmp, 'vuota') }, 'win32')).toBe('Rscript.exe');
  const local = put('locale/Programs/R/R-4.5.0/bin', 'Rscript.exe');
  expect(resolveRscript({ ProgramFiles: path.join(tmp, 'vuota'), LOCALAPPDATA: path.join(tmp, 'locale') }, 'win32')).toBe(path.join(local, 'Rscript.exe'));
  expect(resolveRscript({ ProgramFiles: tmp }, 'linux')).toBe('/usr/bin/Rscript');
});

test('Windows: ambiente minimo, senza variabili del server', () => {
  const env = windowsEnv('C:\\lavoro', { Path: 'C:\\altro', SystemRoot: 'D:\\Win', TOKEN: 'segreto' }, 'C:\\jdk\\bin');
  expect(env).toMatchObject({ SystemRoot: 'D:\\Win', PATH: 'D:\\Win\\System32;D:\\Win;C:\\jdk\\bin', TEMP: 'C:\\lavoro', HOME: 'C:\\lavoro', LC_COLLATE: 'C' });
  expect(JSON.stringify(env)).not.toMatch(/segreto|altro/);
});

test('nomi delle variabili, opzioni di Java e comandi per sistema', () => {
  expect(envValue({ Path: 'x' }, 'PATH')).toBe('x');
  expect(envValue({}, 'PATH')).toBeUndefined();
  expect([javaOptions(false), javacOptions(false)]).toEqual([[], []]);
  expect(javacOptions(true)).toContain('-J-Dstdout.encoding=UTF-8');
  expect(startWith('SO_PORT', 5280, false)).toBe('SO_PORT=5280 npm start');
  expect(startWith('SO_PORT', 5280, true)).toContain('set SO_PORT=5280');
});

test('nei contenuti nessun nome che Windows confonde o rifiuta', () => {
  const root = path.join(import.meta.dirname, '../../../content');
  const names = fs.readdirSync(root, { recursive: true, encoding: 'utf8' });
  const lower = names.map((n) => n.toLowerCase());
  expect(names.filter((_, i) => lower.indexOf(lower[i]!) !== i)).toEqual([]);
  expect(names.filter((n) => n.split(path.sep).some((p) => /[<>:"|?*\\]|[. ]$|^(con|nul|aux|prn)(\.|$)/i.test(p)))).toEqual([]);
});
