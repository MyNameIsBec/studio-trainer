import { pick, randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectLine, withFixed } from '../_lib/checks.ts';

const ALPHANUM = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
const make = (s: string) => ({ name: `stringa ${s}`, args: [s] });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make('abc123def45'), () => make(Array.from({ length: randInt(rng, 1, 40) }, () => pick(rng, ALPHANUM)).join('')));
  },
  check(c, run) {
    const s = c.args[0]!;
    const lettere = [...s].filter((ch) => /[A-Za-z]/.test(ch)).length;
    const numeri = [...s].filter((ch) => /[0-9]/.test(ch)).length;
    return [expectLine(c, run, 'conteggi', `Lettere: ${lettere}, Numeri: ${numeri}`), exitZero(c, run)];
  },
};
export default checker;
