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
function launch(port: number): Promise<{ code: number | null; out: string; err: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(import.meta.dirname, '../src/main.ts')], {
      env: { PATH: path.join(tmp, 'vuota'), HOME: tmp, SO_PORT: String(port), SO_DATA_DIR: path.join(tmp, 'data') },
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
