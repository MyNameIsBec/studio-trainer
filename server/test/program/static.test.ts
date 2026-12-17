import { expect, test } from 'vitest';
import { checkRequiredCalls, checkThreadFunction, stripCComments } from '../../src/program/static.ts';

test('stripCComments e requiredCalls', () => {
  const src = '// fork()\n/* pipe() */ int main(){ printf("wait()"); pid_t p = fork (); }';
  expect(checkRequiredCalls(src, ['fork', 'pipe', 'wait']).map((c) => c.passed)).toEqual([true, false, false]);
});

test('stripCComments: escape in stringhe e char, // dentro una stringa, commenti su più righe', () => {
  const src = [
    'char q = \'\\\'\'; char d = \'"\';',
    'const char *s = "a \\" // non commento pipe()";',
    '/* riga 1',
    '   wait() */ int x = 1; // fine',
    'exit(0);',
  ].join('\n');
  const out = stripCComments(src);
  expect(out).not.toMatch(/pipe|wait|non commento|fine/);
  expect(out).toContain('int x = 1;');
  expect(out).toContain('exit(0);');
  expect(out.split('\n')).toHaveLength(5); // le righe restano
});

test('requiredCalls: nome del controllo, severity error, nessun match parziale', () => {
  const [c] = checkRequiredCalls('int main(){ myfork(); }', ['fork']);
  expect(c).toMatchObject({ name: 'usa fork()', passed: false, severity: 'error' });
  expect(checkRequiredCalls('pthread_create (&t, 0, f, 0);', ['pthread_create'])[0]!.passed).toBe(true);
});

test('checkThreadFunction: main vietato e prototipo POSIX', () => {
  const ok = checkThreadFunction('void *conta(void *arg) { return 0; }', 'conta');
  expect(ok.map((c) => [c.name, c.passed])).toEqual([
    ["nessun main (lo fornisce l'harness)", true],
    ['prototipo POSIX void *conta(void *)', true],
  ]);
  expect(checkThreadFunction('void*conta(void*){}', 'conta')[1]!.passed).toBe(true);
  expect(checkThreadFunction('void *conta(void *a){}\nint main (void) { }', 'conta')[0]!.passed).toBe(false);
  expect(checkThreadFunction('int conta(int *arg){}', 'conta')[1]!.passed).toBe(false);
  expect(checkThreadFunction('void *conta() {}', 'conta')[1]!.passed).toBe(false);
  // nei commenti non conta
  expect(checkThreadFunction('// int main()\n/* void *conta(void *a) */ void conta(void){}', 'conta').map((c) => c.passed)).toEqual([true, false]);
});
