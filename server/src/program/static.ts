import type { CheckResult } from '@so/shared';

/**
 * Rimuove commenti (`//`, `/* *\/`) e svuota i letterali stringa e carattere (restano `""` e `''`),
 * conservando gli a capo: i controlli strutturali non vedono chiamate scritte in commenti o stringhe.
 * Vale anche per i sorgenti Java.
 */
export function stripCComments(src: string): string {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i]!;
    const next = src[i + 1];
    if (ch === '/' && next === '/') {
      while (i < n && src[i] !== '\n') i++;
      out += ' ';
    } else if (ch === '/' && next === '*') {
      i += 2;
      out += ' ';
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
    } else if (ch === '"' || ch === '\'') {
      i++;
      while (i < n && src[i] !== ch && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
      i++;
      out += ch + ch;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const check = (name: string, passed: boolean, message: string): CheckResult => ({ name, passed, severity: 'error', message });

/** Un controllo "usa <call>()" per chiamata, cercata come `\b<call>\s*(` nel sorgente senza commenti né stringhe (F12). */
export function checkRequiredCalls(src: string, calls: string[]): CheckResult[] {
  const code = stripCComments(src);
  return calls.map((call) => {
    const ok = new RegExp(`\\b${escapeRe(call)}\\s*\\(`).test(code);
    return check(`usa ${call}()`, ok, ok ? `${call}() presente` : `Il programma deve usare ${call}()`);
  });
}

/** Modalità "solo thread function": niente `main` e prototipo POSIX `void *<name>(void *)`. */
export function checkThreadFunction(src: string, name: string): CheckResult[] {
  const code = stripCComments(src);
  const hasMain = /\bmain\s*\(/.test(code);
  const proto = new RegExp(`\\bvoid\\s*\\*\\s*${escapeRe(name)}\\s*\\(\\s*void\\s*\\*\\s*\\w*\\s*\\)`).test(code);
  return [
    check("nessun main (lo fornisce l'harness)", !hasMain,
      hasMain ? "Il sorgente non deve definire main: lo fornisce l'harness" : 'Nessun main nel sorgente'),
    check(`prototipo POSIX void *${name}(void *)`, proto,
      proto ? 'Prototipo corretto' : `La thread function deve avere il prototipo void *${name}(void *arg)`),
  ];
}
