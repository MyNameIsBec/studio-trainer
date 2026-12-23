const TITLES = [
  'Introduzione ai Sistemi Operativi',
  'Fondamenti di Hardware e Software',
  'Processi',
  'Thread',
  'Gestione e Organizzazione della Memoria',
  'Organizzazione della Memoria Virtuale',
  'Gestione della Memoria Virtuale',
  'Linux',
  'Esecuzione Concorrente Asincrona',
  'Deadlock e Posticipazione Indefinita',
  'Programmazione Concorrente',
  'Linux Scripting',
  'Scheduling del Processo',
] as const;

export const CHAPTERS: readonly { n: number; title: string; note: string }[] = TITLES.map((title, i) => {
  const n = i + 1;
  return { n, title, note: `Sistemi Operativi/Teoria/${String(n).padStart(2, '0')} - ${title}.md` };
});

/** Nota di laboratorio che continua il capitolo 3: le sue sezioni si citano come "lab.1"…"lab.9". */
export const LAB_CHAPTER = 3;
export const LAB_NOTE = 'Sistemi Operativi/Laboratorio/Programmazione dei Processi in C.md';

export function obsidianLink(notePath: string): string {
  const file = notePath.replace(/\.md$/, '');
  return `obsidian://open?vault=AppuntiObsidian&file=${encodeURIComponent(file)}`;
}

export function chapterTitle(n: number): string {
  const c = CHAPTERS[n - 1];
  if (!c) throw new RangeError(`capitolo inesistente: ${n}`);
  return c.title;
}
