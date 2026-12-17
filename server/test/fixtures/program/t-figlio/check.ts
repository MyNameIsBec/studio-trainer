import { randInt, type ProgramChecker } from '@so/shared';

const checker: ProgramChecker = {
  cases(rng, count) {
    return Array.from({ length: count }, () => {
      const args = Array.from({ length: randInt(rng, 2, 5) }, () => String(randInt(rng, -50, 100)));
      return { name: `numeri ${args.join(' ')}`, args };
    });
  },
  check(c, run) {
    const expected = `Somma: ${c.args.reduce((s, a) => s + Number(a), 0)}`;
    const ok = run.stdout.split('\n').some((l) => l.trim() === expected);
    return [
      { name: `${c.name}: somma`, passed: ok, severity: 'error', message: ok ? 'Somma corretta' : 'Il figlio deve stampare la somma dei numeri ricevuti',
        expected, actual: run.stdout.trim() },
      { name: `${c.name}: codice d'uscita`, passed: run.exitCode === 0, severity: 'error',
        message: run.exitCode === 0 ? 'Terminato con codice 0' : 'Il programma deve terminare con codice 0', expected: '0', actual: String(run.exitCode) },
    ];
  },
};
export default checker;
