import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ProgramChecker } from '@so/shared';
import { childCount, chk, exitZero } from '../_lib/checks.ts';

const checker: ProgramChecker = {
  cases: (_rng, count) => Array.from({ length: count }, () => ({ name: 'rimozione di mydirectory', args: [] })),
  check(c, run) {
    const gone = !existsSync(join(run.work, 'mydirectory'));
    const other = existsSync(join(run.work, 'altro.txt'));
    return [
      chk(`${c.name}: directory e contenuto rimossi`, gone, gone ? 'mydirectory non esiste più' : 'mydirectory esiste ancora: P deve cancellarla insieme al contenuto (rm -r)'),
      chk(`${c.name}: il resto è intatto`, other, other ? 'altro.txt è ancora presente' : 'altro.txt è stato cancellato: va rimossa solo mydirectory'),
      childCount(c, run, 1, 'un figlio (F1)'),
      exitZero(c, run),
    ];
  },
};
export default checker;
