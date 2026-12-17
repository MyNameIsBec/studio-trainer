import { randInt, type ProgramChecker } from '@so/shared';
import { chk, exitZero, outLines, withFixed } from '../_lib/checks.ts';

const make = (n: number) => ({ name: `N = ${n}`, args: [String(n)] });

const checker: ProgramChecker = {
  cases: (rng, count) => withFixed(rng, count, make(10), () => make(randInt(rng, 1, 300))),
  check(c, run) {
    const n = Number(c.args[0]);
    const expected = Array.from({ length: n }, (_, i) => `Consumato: ${i + 1}`);
    const got = outLines(run).map((l) => l.trim());
    const ok = got.length === expected.length && expected.every((l, i) => got[i] === l);
    return [
      chk(`${c.name}: ${n} righe in ordine`, ok,
        ok ? 'Consumati tutti i valori, in ordine' : `Servono esattamente ${n} righe "Consumato: i", per i = 1..${n}, in ordine (nessun'altra stampa)`,
        { expected: `Consumato: 1 … Consumato: ${n}`, actual: `${got.length} righe, prima: ${got[0] ?? '(nessuna)'}` }),
      exitZero(c, run),
    ];
  },
};
export default checker;
