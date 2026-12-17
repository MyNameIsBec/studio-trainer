import { randInt, type ProgramChecker } from '@so/shared';
import { childCount, chk, exitZero, outLines, withFixed } from '../_lib/checks.ts';

const make = (nums: number[]) => ({ name: `numeri ${nums.join(' ')}`, args: nums.map(String) });

const checker: ProgramChecker = {
  cases(rng, count) {
    return withFixed(rng, count, make([1, 2, 3, 4]),
      () => make(Array.from({ length: randInt(rng, 1, 6) }, () => randInt(rng, -50, 100))));
  },
  check(c, run) {
    const somma = c.args.reduce((s, a) => s + Number(a), 0);
    const ls = outLines(run).map((l) => l.trim());
    const iSomma = ls.indexOf(`Somma: ${somma}`);
    const iStato = ls.indexOf('Figlio terminato con stato 0');
    return [
      chk(`${c.name}: riga del figlio`, iSomma >= 0, iSomma >= 0 ? 'Somma corretta' : 'Il figlio deve stampare Somma: X con la somma dei numeri ricevuti dalla pipe',
        { expected: `Somma: ${somma}`, actual: run.stdout.trim() }),
      chk(`${c.name}: riga del padre`, iStato >= 0, iStato >= 0 ? 'Stato del figlio stampato' : 'Il padre deve stampare Figlio terminato con stato S (S = stato di uscita del figlio)',
        { expected: 'Figlio terminato con stato 0', actual: run.stdout.trim() }),
      chk(`${c.name}: ordine delle righe`, iSomma >= 0 && iStato >= 0 && iSomma < iStato,
        'La riga del figlio deve precedere quella del padre: il padre stampa solo dopo wait()'),
      childCount(c, run, 1, 'un figlio'),
      exitZero(c, run),
    ];
  },
};
export default checker;
