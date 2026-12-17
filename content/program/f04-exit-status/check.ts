import { randInt, type ProgramChecker } from '@so/shared';
import { childCount, chk, exitZero, outLines, withFixed } from '../_lib/checks.ts';

const make = (n: number) => ({ name: `N = ${n}`, args: [String(n)] });

const checker: ProgramChecker = {
  cases: (rng, count) => withFixed(rng, count, make(3), () => make(randInt(rng, 1, 10))),
  check(c, run) {
    const n = Number(c.args[0]);
    const expected = Array.from({ length: n }, (_, i) => `Figlio ${i + 1} terminato con stato ${i + 1}`);
    const got = outLines(run).map((l) => l.trim());
    const ok = got.length === expected.length && expected.every((l, i) => got[i] === l);
    return [
      chk(`${c.name}: righe in ordine di creazione`, ok,
        ok ? 'Righe corrette e in ordine' : 'Servono N righe "Figlio i terminato con stato i" in ordine di creazione (attendi i figli con waitpid sul loro PID)',
        { expected: expected.join('\n'), actual: run.stdout.trim() }),
      childCount(c, run, n, `${n} figli`),
      exitZero(c, run),
    ];
  },
};
export default checker;
