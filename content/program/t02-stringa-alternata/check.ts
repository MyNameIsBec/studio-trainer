import { randInt, type ProgramChecker } from '@so/shared';
import { chk, exitZero, outLines, withFixed } from '../_lib/checks.ts';

const make = (n: number) => ({ name: `N = ${n}`, args: [String(n)] });

const checker: ProgramChecker = {
  cases: (rng, count) => withFixed(rng, count, make(10), () => make(randInt(rng, 1, 200))),
  check(c, run) {
    const n = Number(c.args[0]);
    const ls = outLines(run).map((l) => l.trim());
    const s = ls.length === 1 ? ls[0]! : '';
    const lenOk = s.length === n;
    // i caratteri sono casuali: si verifica la classe di ogni posizione, mai il valore
    const bad = [...s].findIndex((ch, i) => !(i % 2 === 0 ? /[0-9]/ : /[a-z]/).test(ch));
    return [
      chk(`${c.name}: una riga di ${n} caratteri`, lenOk, lenOk ? 'Lunghezza corretta' : `Deve essere stampata una sola riga di esattamente ${n} caratteri`,
        { expected: String(n), actual: `${s.length} caratteri (${ls.length} righe): ${run.stdout.trim().slice(0, 60)}` }),
      chk(`${c.name}: cifre e lettere alternate`, lenOk && bad === -1,
        lenOk && bad === -1 ? 'Posizioni pari cifre, dispari lettere' : `Posizioni pari (0, 2, …) cifre 0-9, dispari lettere a-z${bad >= 0 ? `: errore alla posizione ${bad}` : ''}`,
        { actual: s.slice(0, 60) }),
      exitZero(c, run),
    ];
  },
};
export default checker;
