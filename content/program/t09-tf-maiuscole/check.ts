import { pick, randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectLine, withFixed } from '../_lib/checks.ts';
import { trasforma } from '../t06-maiuscole-minuscole/check.ts';

const ALPHABET = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_+=.,#@'];
const make = (s: string) => ({ name: `stringa ${s}`, args: [s] });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make('Hello_World42'), () =>
      make(`a${Array.from({ length: randInt(rng, 1, 40) }, () => pick(rng, ALPHABET)).join('')}`)); // 'a' iniziale: c'è sempre almeno un carattere da cambiare
  },
  check(c, run) {
    const s = c.args[0]!;
    const aL = [...s].filter((ch) => ch >= 'a' && ch <= 'l').length;
    const mZ = [...s].filter((ch) => ch >= 'M' && ch <= 'Z').length;
    return [
      expectLine(c, run, 'stringa trasformata', `Stringa: ${trasforma(s)}`),
      expectLine(c, run, 'caratteri cambiati (a-l)', `Modificati (a-l): ${aL}`),
      expectLine(c, run, 'caratteri cambiati (M-Z)', `Modificati (M-Z): ${mZ}`),
      exitZero(c, run),
    ];
  },
};
export default checker;
