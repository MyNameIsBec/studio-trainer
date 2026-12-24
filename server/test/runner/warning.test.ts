/** Senza bwrap il codice può scrivere nella home vera: ogni report di codice lo dice. */
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { createMonitorModule } from '../../src/monitor/module.ts';
import { createProgramModule } from '../../src/program/module.ts';
import type { Executor } from '../../src/runner/executor.ts';
import { createScriptModule } from '../../src/script/module.ts';

const fixtures = join(import.meta.dirname, '../fixtures');
/** Ogni comando esce con 1: script fallito, codice che non compila. */
const executor = (bwrap: boolean): Executor => ({
  caps: { bwrap, systemdRun: false, prlimit: false },
  exec: async () => ({ status: 'ok', exitCode: 1, signal: null, stdout: '', stderr: 'errore', stdoutTruncated: false, stderrTruncated: false, durationMs: 0 }),
});

test.each([true, false])('avviso in ogni report di codice solo se bwrap non funziona (bwrap: %s)', async (bwrap) => {
  const ex = executor(bwrap);
  const reports = [
    await createScriptModule(fixtures, ex).grade('t-eco', 'true'),
    await (await createProgramModule(fixtures, { executor: ex, helpers: { reaper: '', fdcheck: '' } })).grade('t-figlio', 'x'),
    await createMonitorModule(fixtures, ex, { javaBin: null }).grade('t-mutex', 'x'),
  ];
  for (const r of reports) {
    const warned = r.warnings.filter((w) => /bubblewrap/.test(w));
    expect(warned, r.kind).toEqual(bwrap ? [] : [expect.stringMatching(/può modificare i tuoi file.*[Ii]nstalla bubblewrap/)]);
  }
});
