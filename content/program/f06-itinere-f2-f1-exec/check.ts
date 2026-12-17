import { pick, type ProgramChecker, type ProgramRun } from '@so/shared';
import { childPids, chk, didExec, exitZero, mainPid, outLines } from '../_lib/checks.ts';

const SCRIPTS = ['./saluta', './strumenti/saluta2'];

function pidOf(run: ProgramRun, re: RegExp): number | null {
  for (const l of outLines(run)) {
    const m = re.exec(l.trim());
    if (m) return Number(m[1]);
  }
  return null;
}

const checker: ProgramChecker = {
  cases(rng, count) {
    return Array.from({ length: count }, (_, i) => {
      const s = i === 0 && count > 1 ? SCRIPTS[0]! : pick(rng, SCRIPTS);
      return { name: `path ${s}`, args: [], stdin: `${s}\n` };
    });
  },
  check(c, run) {
    const kids = childPids(run);
    const x = pidOf(run, /^ciao da (\d+)$/);
    const n = pidOf(run, /^PID di F2: (\d+)$/);
    const xOk = x !== null && kids.includes(x) && didExec(run, x);
    const nOk = n !== null && kids.includes(n) && !didExec(run, n) && n !== x;
    return [
      chk(`${c.name}: programma eseguito da F1`, xOk,
        xOk ? 'Lo script è stato eseguito con exec da un figlio di P' : 'Deve comparire "ciao da X" con X = PID di un figlio di P che ha eseguito lo script con la famiglia exec (non system)',
        { actual: run.stdout.trim() }),
      chk(`${c.name}: PID di F2`, nOk,
        nOk ? 'P ha stampato il PID di F2' : 'P deve stampare "PID di F2: N" con N = PID del figlio che ha letto da tastiera (diverso da F1)',
        { actual: run.stdout.trim() }),
      chk(`${c.name}: due figli`, mainPid(run) !== undefined && kids.length === 2, 'P deve generare soltanto due figli (F1 e F2)',
        { expected: '2', actual: String(kids.length) }),
      exitZero(c, run),
    ];
  },
};
export default checker;
