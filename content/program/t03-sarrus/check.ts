import { randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectLine, withFixed } from '../_lib/checks.ts';

const make = (m: number[]) => ({ name: `matrice ${m.join(' ')}`, args: m.map(String) });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make([1, 2, 3, 4, 5, 6, 7, 8, 9]),
      () => make(Array.from({ length: 9 }, () => randInt(rng, -9, 9))));
  },
  check(c, run) {
    const [a, b, cc, d, e, f, g, h, i] = c.args.map(Number) as [number, number, number, number, number, number, number, number, number];
    const det = a * e * i + b * f * g + cc * d * h - cc * e * g - b * d * i - a * f * h;
    return [expectLine(c, run, 'determinante', `Determinante: ${det}`), exitZero(c, run)];
  },
};
export default checker;
