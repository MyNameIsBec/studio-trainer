import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { WINDOWS } from '../runner/platform.ts';

export interface NativeHelpers { reaper: string; fdcheck: string }

const run = promisify(execFile);
const NATIVE_DIR = join(import.meta.dirname, '../../native');

const HELPERS = [
  { key: 'reaper', src: 'reaper.c', out: 'reaper', flags: ['-O2', '-Wall'] },
  { key: 'fdcheck', src: 'fdcheck.c', out: 'fdcheck.so', flags: ['-O2', '-Wall', '-shared', '-fPIC', '-pthread'] },
] as const;

const exists = (p: string): Promise<boolean> => stat(p).then(() => true, () => false);

/**
 * Compila gli helper nativi (reaper, fdcheck.so) in `<dataDir>/bin`, solo se manca il binario o se
 * l'impronta sha256 del sorgente è cambiata. Compila su un nome temporaneo e poi rinomina (atomico).
 * null se manca gcc (anche con gli helper già pronti: servirebbe comunque per il codice dello studente).
 */
export async function ensureNativeHelpers(dataDir: string): Promise<NativeHelpers | null> {
  // Un gcc per Windows (MinGW) non ha fork, wait e pipe POSIX.
  if (WINDOWS) return null;
  try {
    await run('gcc', ['--version']);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
  const bin = join(dataDir, 'bin');
  await mkdir(bin, { recursive: true });
  const paths: Record<string, string> = {};
  for (const h of HELPERS) {
    const srcPath = join(NATIVE_DIR, h.src);
    const out = join(bin, h.out);
    const stampPath = join(bin, `${h.out.replace(/\.so$/, '')}.sha256`);
    const hash = createHash('sha256').update(await readFile(srcPath)).digest('hex');
    const stamp = await readFile(stampPath, 'utf8').then((s) => s.trim(), () => '');
    if (stamp !== hash || !(await exists(out))) {
      const tmp = `${out}.tmp-${randomUUID()}`;
      try {
        await run('gcc', [...h.flags, '-o', tmp, srcPath], { timeout: 60_000 });
        await rename(tmp, out);
      } catch (e) {
        await rm(tmp, { force: true });
        const err = e as { stderr?: string; message: string };
        throw new Error(`compilazione di ${h.src} fallita: ${err.stderr || err.message}`);
      }
      await writeFile(stampPath, `${hash}\n`);
    }
    paths[h.key] = out;
  }
  return { reaper: paths.reaper!, fdcheck: paths.fdcheck! };
}
