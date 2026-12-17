import { pick, randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectOutput, withFixed } from '../_lib/checks.ts';

const ALPHABET = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_+=.,#@'];
const make = (s: string) => ({ name: `stringa ${s}`, args: [s] });

export const trasforma = (s: string): string =>
  [...s].map((ch) => (ch >= 'a' && ch <= 'l' ? ch.toUpperCase() : ch >= 'M' && ch <= 'Z' ? ch.toLowerCase() : ch)).join('');

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make('Hello_World42'), () => {
      const s = Array.from({ length: randInt(rng, 1, 40) }, () => pick(rng, ALPHABET)).join('');
      return make(`x${s}`); // prefisso: la stringa non inizia mai con '-' ed è sempre non vuota
    });
  },
  check(c, run) {
    return [expectOutput(c, run, 'stringa trasformata', trasforma(c.args[0]!)), exitZero(c, run)];
  },
};
export default checker;
