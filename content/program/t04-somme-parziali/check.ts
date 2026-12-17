import { randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectLine } from '../_lib/checks.ts';

const checker: ProgramChecker = {
  cases(rng, count) {
    return Array.from({ length: count }, () => {
      const t = randInt(rng, 2, 8);
      const n = randInt(rng, 100_000, 1_000_000);
      return { name: `T = ${t}, N = ${n}`, args: [String(t), String(n)] };
    });
  },
  check(c, run) {
    const n = Number(c.args[1]);
    // N(N+1)/2 ≤ 5·10^11: esatto in un double
    return [expectLine(c, run, 'somma', `Somma: ${(n * (n + 1)) / 2}`), exitZero(c, run)];
  },
};
export default checker;
