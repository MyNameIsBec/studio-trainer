import { pick, type ProgramChecker } from '@so/shared';
import { childPids, chk, didExec, exitZero, mainPid, outLines } from '../_lib/checks.ts';

const SCRIPTS = ['saluta.sh', 'benvenuto.sh'];

const checker: ProgramChecker = {
  cases(rng, count) {
    return Array.from({ length: count }, (_, i) => {
      const s = i === 0 && count > 1 ? SCRIPTS[0]! : pick(rng, SCRIPTS);
      return { name: `file ${s}`, args: [], stdin: `${s}\n` };
    });
  },
  check(c, run) {
    const kids = childPids(run);
    const m = outLines(run).map((l) => /^ciao da (\d+)$/.exec(l.trim())).find((x) => x !== null);
    const x = m ? Number(m[1]) : null;
    const ok = x !== null && kids.includes(x) && didExec(run, x);
    return [
      chk(`${c.name}: script eseguito da F1`, ok,
        ok ? 'Lo script è stato eseguito da un figlio di P' : 'Deve comparire "ciao da X" con X = PID di un figlio di P che ha eseguito bash <nome> con exec',
        { actual: run.stdout.trim() }),
      chk(`${c.name}: due figli`, mainPid(run) !== undefined && kids.length === 2, 'P deve generare soltanto due figli (F1 e F2)',
        { expected: '2', actual: String(kids.length) }),
      exitZero(c, run),
    ];
  },
};
export default checker;
