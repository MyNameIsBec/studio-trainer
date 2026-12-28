/** L'app vera avviata come processo: porta occupata e strumenti che mancano. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';

let tmp: string;
beforeAll(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-main-'));
  fs.mkdirSync(path.join(tmp, 'vuota'));
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** Avvia l'app con una PATH senza alcun comando; la ferma quando è partita. */
function launch(port: number | string, dataDir = path.join(tmp, 'data')): Promise<{ code: number | null; out: string; err: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(import.meta.dirname, '../src/main.ts')], {
      env: { SO_JVM_DIR: '/nessuna', PATH: path.join(tmp, 'vuota'), HOME: tmp, SO_PORT: String(port), SO_DATA_DIR: dataDir },
    });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; if (out.includes('Studio Trainer: http')) child.kill(); });
    child.stderr.on('data', (d) => { err += d; });
    child.once('close', (code) => resolve({ code, out, err }));
  });
}

test('porta occupata: una frase su cosa fare, uscita 1, nessuno stack', async () => {
  const busy = createServer().listen(0, '127.0.0.1');
  await new Promise((r) => busy.once('listening', r));
  const { port } = busy.address() as AddressInfo;
  try {
    const r = await launch(port);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(new RegExp(`^La porta ${port} è già occupata.*http://localhost:${port}.*SO_PORT=\\d+ npm start\\.\\n`, 'm'));
    expect(r.err).not.toMatch(/^\s+at |EADDRINUSE/m);
  } finally { busy.close(); }
});

test('senza gcc né JDK l’app parte, e nel terminale dice cosa manca e cosa fare', async () => {
  const r = await launch(0);
  expect(r.out).toContain('Studio Trainer: http://localhost:');
  expect(r.err).toMatch(/^Manca gcc: .*installa gcc e riavvia l’app\.$/m);
  expect(r.err).toMatch(/^Manca il JDK: .*installa un JDK .*e riavvia l’app\.$/m);
  expect(r.err).not.toMatch(/^\s+at /m);
});

test.each(['ottanta', '70000', '-1', '51.5', ' '])('SO_PORT=«%s»: una frase e uscita 1, nessuno stack', async (port) => {
  const r = await launch(port);
  expect(r.code).toBe(1);
  expect(r.err).toMatch(/^SO_PORT non valida: .*da 0 a 65535.*npm start\.$/m);
  expect(r.err).not.toMatch(/^\s+at /m);
});

test('cartella dei dati non scrivibile: si dice quale e che cosa fare', async () => {
  const dir = path.join(tmp, 'sola-lettura');
  fs.mkdirSync(dir, { mode: 0o555 });
  for (const target of [dir, path.join(dir, 'dentro')]) {
    const r = await launch(0, target);
    expect(r.code).toBe(1);
    expect(r.err).toContain(target);
    expect(r.err).toMatch(/permessi.*SO_DATA_DIR/s);
    expect(r.err).not.toMatch(/^\s+at /m);
  }
});

test('archivio di Sistemi Operativi guasto: percorso e che cosa fare, uscita 1, file intatto', async () => {
  const dir = path.join(tmp, 'so-guasto');
  fs.mkdirSync(dir);
  const file = path.join(dir, 'progress.sqlite');
  fs.writeFileSync(file, 'x'.repeat(5000));
  const r = await launch(0, dir);
  expect(r.code).toBe(1);
  expect(r.err).toMatch(/I progressi di Sistemi Operativi non si leggono/);
  expect(r.err).toContain(file);
  expect(r.err).not.toMatch(/^\s+at /m);
  expect(fs.readFileSync(file, 'utf8')).toBe('x'.repeat(5000));
});

test('archivio di un’altra materia guasto: l’app parte e lo dice', async () => {
  const dir = path.join(tmp, 'fisica-guasta');
  fs.mkdirSync(path.join(dir, 'fisica'), { recursive: true });
  const file = path.join(dir, 'fisica', 'progress.sqlite');
  fs.writeFileSync(file, 'x'.repeat(5000));
  const r = await launch(0, dir);
  expect(r.out).toContain('Studio Trainer: http://localhost:');
  expect(r.err).toContain(file);
  expect(r.err).not.toMatch(/^\s+at /m);
  expect(fs.readFileSync(file, 'utf8')).toBe('x'.repeat(5000));
});
