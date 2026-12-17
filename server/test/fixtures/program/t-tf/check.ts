import { pick, randInt, type ProgramChecker } from '@so/shared';

const checker: ProgramChecker = {
  cases(rng, count) {
    return Array.from({ length: count }, () => {
      // almeno una 'a', così lo scheletro (conteggio 0) fallisce sempre
      const testo = 'a' + Array.from({ length: randInt(rng, 5, 30) }, () => pick(rng, ['a', 'b', 'c'])).join('');
      return { name: `testo ${testo}`, args: [testo, 'a'] };
    });
  },
  check(c, run) {
    const expected = `Occorrenze: ${[...c.args[0]!].filter((x) => x === 'a').length}`;
    const ok = run.stdout.trim() === expected;
    return [{ name: `${c.name}: conteggio`, passed: ok, severity: 'error', message: ok ? 'Conteggio corretto' : 'Conteggio errato',
      expected, actual: run.stdout.trim() }];
  },
};
export default checker;
