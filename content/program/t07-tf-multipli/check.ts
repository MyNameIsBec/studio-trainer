import { randInt, type ProgramChecker } from '@so/shared';
import { exitZero, expectLine, withFixed } from '../_lib/checks.ts';

const make = (nums: number[]) => ({ name: `array [${nums.join(', ')}]`, args: nums.map(String) });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make([30, 9, 7, 0, -45, 6, 10, 15, -3, 1]), () => {
      const v = Array.from({ length: randInt(rng, 1, 60) }, () => randInt(rng, -100, 100));
      v[0] = 3 * randInt(rng, -33, 33); // almeno un multiplo di 3: lo scheletro (che non modifica nulla) fallisce sempre
      return make(v);
    });
  },
  check(c, run) {
    const v = c.args.map(Number);
    const m15 = v.filter((x) => x % 15 === 0).length;
    const m3 = v.filter((x) => x % 3 === 0 && x % 15 !== 0).length;
    const finale = v.map((x) => (x % 15 === 0 ? -1 : x % 3 === 0 ? 1 : x));
    return [
      expectLine(c, run, 'array finale', `Array: ${finale.join(' ')}`),
      expectLine(c, run, 'conteggio multipli di 15', `Modificati (15): ${m15}`),
      expectLine(c, run, 'conteggio multipli di 3', `Modificati (3): ${m3}`),
      exitZero(c, run),
    ];
  },
};
export default checker;
