import { randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectLine, withFixed } from '../_lib/checks.ts';

const make = (nums: number[]) => ({ name: `array [${nums.join(', ')}]`, args: nums.map(String) });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make([1, 2, 3, 4, 5, 6, 7, 8]),
      () => make(Array.from({ length: randInt(rng, 1, 50) }, () => randInt(rng, -100, 100))));
  },
  check(c, run) {
    const v = c.args.map(Number);
    const sum = (r: number) => v.filter((_, i) => i % 2 === r).reduce((s, x) => s + x, 0);
    return [expectLine(c, run, 'somme', `Pari: ${sum(0)}, Dispari: ${sum(1)}`), exitZero(c, run)];
  },
};
export default checker;
