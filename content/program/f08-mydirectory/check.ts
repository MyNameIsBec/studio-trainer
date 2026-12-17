import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ProgramChecker } from '@so/shared';
import { childPids, chk, exitZero, mainPid } from '../_lib/checks.ts';

const checker: ProgramChecker = {
  cases: (_rng, count) => Array.from({ length: count }, () => ({ name: 'rimozione di mydirectory', args: [] })),
  check(c, run) {
    const gone = !existsSync(join(run.work, 'mydirectory'));
    const other = existsSync(join(run.work, 'altro.txt'));
    return [
      chk(`${c.name}: directory e contenuto rimossi`, gone, gone ? 'mydirectory non esiste più' : 'mydirectory esiste ancora: P deve cancellarla insieme al contenuto (rm -r)'),
      chk(`${c.name}: il resto è intatto`, other, other ? 'altro.txt è ancora presente' : 'altro.txt è stato cancellato: va rimossa solo mydirectory'),
      // F1, più eventualmente un secondo figlio che esegue rm (fork + exec + waitpid, come suggeriscono le note)
      chk(`${c.name}: figli`, mainPid(run) !== undefined && [1, 2].includes(childPids(run).length),
        'P deve generare F1 e, al massimo, un secondo figlio per eseguire rm',
        { expected: '1 o 2', actual: String(childPids(run).length) }),
      exitZero(c, run),
    ];
  },
};
export default checker;
