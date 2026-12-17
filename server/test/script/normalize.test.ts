import { expect, test } from 'vitest';
import { normalizeOutput, normalizeSource } from '../../src/script/normalize.ts';

test('normalizeSource', () => {
  expect(normalizeSource('﻿echo a\r\necho b\r\n')).toEqual({
    source: 'echo a\necho b\n',
    notices: ['Rimosso il BOM UTF-8', 'Rimossi i caratteri di fine riga Windows (CRLF)'],
  });
});

test('normalizeSource: sorgente pulito, nessun avviso', () => {
  expect(normalizeSource('echo a\n')).toEqual({ source: 'echo a\n', notices: [] });
});

test('normalizeOutput', () => {
  expect(normalizeOutput('b  \r\na\n\n\n', false)).toBe('b\na');
  expect(normalizeOutput('b\na\n', true)).toBe('a\nb');
});
