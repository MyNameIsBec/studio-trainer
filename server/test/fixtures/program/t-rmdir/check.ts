import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import type { ProgramChecker } from '@so/shared';

const exists = (p: string): boolean => { try { lstatSync(p); return true; } catch { return false; } };

const checker: ProgramChecker = {
  cases: (_rng, count) => Array.from({ length: count }, () => ({ name: 'rimozione', args: [] })),
  check(c, run) {
    const gone = !exists(join(run.work, 'dati'));
    return [
      { name: `${c.name}: cartella dati rimossa`, passed: gone, severity: 'error', message: gone ? 'dati/ rimossa' : 'La cartella dati/ esiste ancora' },
      { name: `${c.name}: stdout`, passed: run.stdout.trim() === 'fatto', severity: 'error', message: 'Il padre deve stampare "fatto"', expected: 'fatto', actual: run.stdout.trim() },
    ];
  },
};
export default checker;
