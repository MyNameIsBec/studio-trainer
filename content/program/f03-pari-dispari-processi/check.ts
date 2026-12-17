import { randInt, type ProgramChecker } from '@so/shared';
import { childCount, exitZero, expectLine, withFixed } from '../_lib/checks.ts';

const make = (nums: number[]) => ({ name: `numeri ${nums.join(' ')}`, args: nums.map(String) });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make([1, 2, 3, 4, 5, 6, 7, 8]),
      () => make(Array.from({ length: randInt(rng, 1, 12) }, () => randInt(rng, -100, 100))));
  },
  check(c, run) {
    const v = c.args.map(Number);
    const pari = v.filter((_, i) => i % 2 === 0).reduce((s, x) => s + x, 0);
    const dispari = v.filter((_, i) => i % 2 === 1).reduce((s, x) => s + x, 0);
    return [
      expectLine(c, run, 'somme', `Pari: ${pari}, Dispari: ${dispari}`),
      childCount(c, run, 2, 'due figli (uno per somma)'),
      exitZero(c, run),
    ];
  },
};
export default checker;
