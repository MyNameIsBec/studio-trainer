/** Rimuove BOM UTF-8 e CRLF dal sorgente incollato, segnalando cosa è stato tolto. */
export function normalizeSource(src: string): { source: string; notices: string[] } {
  const notices: string[] = [];
  let source = src;
  if (source.startsWith('﻿')) {
    source = source.slice(1);
    notices.push('Rimosso il BOM UTF-8');
  }
  if (source.includes('\r\n')) {
    source = source.replaceAll('\r\n', '\n');
    notices.push('Rimossi i caratteri di fine riga Windows (CRLF)');
  }
  return { source, notices };
}

/** CRLF→LF, spazi finali di ogni riga tolti, righe vuote finali tolte; con `ignoreOrder` righe ordinate. */
export function normalizeOutput(text: string, ignoreOrder: boolean): string {
  const lines = text.replaceAll('\r\n', '\n').split('\n').map((l) => l.trimEnd());
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  if (ignoreOrder) lines.sort();
  return lines.join('\n');
}
