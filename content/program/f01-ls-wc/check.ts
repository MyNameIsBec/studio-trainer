import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pick, type ProgramChecker } from '@so/shared';
import { childCount, chk, exitZero, expectOutput, withFixed } from '../_lib/checks.ts';

// fixtures/: docs (file, una sottocartella, un file nascosto) e vuota (solo .keep, nascosto)
const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, { name: 'DIR docs', args: ['docs'] }, () => {
      const dir = pick(rng, ['docs', 'vuota', 'docs']);
      return { name: `DIR ${dir}`, args: [dir] };
    });
  },
  check(c, run) {
    // ls senza -a: i nomi che iniziano con '.' non compaiono
    const n = readdirSync(join(run.work, c.args[0]!)).filter((f) => !f.startsWith('.')).length;
    return [
      expectOutput(c, run, 'numero di voci', String(n)),
      childCount(c, run, 2, 'due figli (ls e wc)'),
      exitZero(c, run),
      chk(`${c.name}: stdout`, run.stdout.trim().split('\n').length === 1, 'Su stdout deve comparire solo il numero stampato da wc -l (l\'output di ls va nella pipe)'),
    ];
  },
};
export default checker;
