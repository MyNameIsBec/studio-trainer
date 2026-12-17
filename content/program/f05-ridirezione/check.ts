import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pick, type ProgramChecker } from '@so/shared';
import { childCount, chk, exitZero } from '../_lib/checks.ts';

interface Cmd { cmd: string[]; file: string; stato: number }
const CMDS: Cmd[] = [
  { cmd: ['echo', 'ciao'], file: 'ciao\n', stato: 0 },
  { cmd: ['sh', '-c', 'echo uno; echo due; exit 3'], file: 'uno\ndue\n', stato: 3 },
  { cmd: ['false'], file: '', stato: 1 },
  { cmd: ['printf', '%s\\n', 'a', 'b', 'c'], file: 'a\nb\nc\n', stato: 0 },
  { cmd: ['sh', '-c', 'exit 42'], file: '', stato: 42 },
];

const checker: ProgramChecker = {
  cases(rng, count) {
    return Array.from({ length: count }, (_, i) => {
      const k = i === 0 && count > 1 ? CMDS[0]! : pick(rng, CMDS);
      return { name: `${k.cmd.join(' ')}`, args: ['out.txt', ...k.cmd] };
    });
  },
  check(c, run) {
    const k = CMDS.find((x) => x.cmd.join(' ') === c.name)!;
    let file: string | null = null;
    try { file = readFileSync(join(run.work, 'out.txt'), 'utf8'); } catch { /* non creato */ }
    const stdoutOk = run.stdout.trim() === `Stato: ${k.stato}`;
    return [
      chk(`${c.name}: contenuto di out.txt`, file === k.file,
        file === null ? 'Il file OUT non è stato creato' : file === k.file ? 'out.txt contiene l\'output del comando' : 'out.txt non contiene l\'output del comando',
        { expected: JSON.stringify(k.file), actual: file === null ? '(file assente)' : JSON.stringify(file) }),
      chk(`${c.name}: stato stampato dal padre`, stdoutOk,
        stdoutOk ? 'Stato corretto, output del comando su file e non su stdout' : 'Su stdout deve esserci solo la riga Stato: S (l\'output del comando va nel file)',
        { expected: `Stato: ${k.stato}`, actual: run.stdout.trim() }),
      childCount(c, run, 1, 'un figlio'),
      exitZero(c, run),
    ];
  },
};
export default checker;
