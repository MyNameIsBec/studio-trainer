import type { ProgramChecker } from '@so/shared';
import { chk, childPids, exitZero, mainPid, outLines } from '../_lib/checks.ts';

const checker: ProgramChecker = {
  cases: (_rng, count) => Array.from({ length: count }, () => ({ name: 'scambio dei PID', args: [] })),
  check(c, run) {
    // le due righe sono stampate da processi diversi: l'ordine è libero
    const find = (re: RegExp): number | null => {
      for (const l of outLines(run)) { const m = re.exec(l.trim()); if (m) return Number(m[1]); }
      return null;
    };
    const padre = find(/^Figlio: PID del padre = (\d+)$/);
    const figlio = find(/^Padre: PID del figlio = (\d+)$/);
    const p = mainPid(run);
    const kids = childPids(run);
    const okPadre = p !== undefined && padre === p;
    const okFiglio = kids.length === 1 && figlio === kids[0];
    return [
      chk(`${c.name}: PID del padre letto dal figlio`, okPadre,
        okPadre ? 'Il figlio stampa il PID del padre' : 'Il figlio deve stampare "Figlio: PID del padre = X" con X = PID del padre ricevuto dalla pipe',
        { expected: p === undefined ? undefined : String(p), actual: padre === null ? run.stdout.trim() : String(padre) }),
      chk(`${c.name}: PID del figlio letto dal padre`, okFiglio,
        okFiglio ? 'Il padre stampa il PID del figlio' : 'Il padre deve stampare "Padre: PID del figlio = Y" con Y = PID del figlio ricevuto dalla pipe',
        { expected: kids[0] === undefined ? undefined : String(kids[0]), actual: figlio === null ? run.stdout.trim() : String(figlio) }),
      chk(`${c.name}: un solo figlio`, kids.length === 1, 'Il programma deve generare due processi in tutto (padre e un figlio)',
        { expected: '1', actual: String(kids.length) }),
      exitZero(c, run),
    ];
  },
};
export default checker;
