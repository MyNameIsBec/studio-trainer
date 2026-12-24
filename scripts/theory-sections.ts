/** Estrae da una nota di teoria le sezioni numerate e le voci dell'Autoverifica. */
export interface NoteSection {
  sezione: string;
  title: string;
  text: string;
}

interface Line {
  text: string;
  /** Livello del titolo markdown; 0 per le righe normali e per quelle dentro un blocco di codice. */
  level: number;
  heading: string;
}

function parseLines(markdown: string): Line[] {
  let fenced = false;
  return markdown.split(/\r?\n/).map((text) => {
    if (/^\s*(```|~~~)/.test(text)) fenced = !fenced;
    const m = fenced ? null : /^(#{1,6})\s+(.*?)\s*$/.exec(text);
    return { text, level: m ? m[1]!.length : 0, heading: m ? m[2]! : '' };
  });
}

export interface NoteBlock {
  /** null: testo prima di ogni sezione, o sotto un titolo senza numero. */
  sezione: string | null;
  /** Titolo del blocco; vuoto per il testo che precede il primo titolo. */
  title: string;
  level: number;
  text: string;
}

/**
 * Divide tutta la nota in blocchi, senza perdere testo: anche quello sotto i titoli non numerati.
 * `chapter`: la nota numera le sezioni da 1 ("## 5. Titolo"), e nel capitolo 3 quella è la sezione "3.5". Lì contano solo
 * i titoli di livello 2: "### 8.3 …" resta testo della sua sezione, perché quel numero non è affidabile.
 */
export function splitNote(markdown: string, chapter?: number): NoteBlock[] {
  type Open = Omit<NoteBlock, 'text'> & { lines: string[] };
  let current: Open = { sezione: null, title: '', level: 0, lines: [] };
  const blocks: Open[] = [current];
  for (const { text, level, heading } of parseLines(markdown)) {
    // "## 7.5", "### 7.5.3" e il titolo di capitolo "## 3 Processi" (solo di livello 2).
    const own = chapter !== undefined && level === 2 ? /^(\d+)\.\s+(.*)$/.exec(heading) : null;
    const numbered = chapter !== undefined ? own && [heading, `${chapter}.${own[1]!}`, own[2]!] : level >= 2 ? /^(\d+(?:\.\d+)+)\s+(.*)$/.exec(heading) ?? (level === 2 ? /^(\d+)\s+(.*)$/.exec(heading) : null) : null;
    if (numbered) current = { sezione: numbered[1]!, title: numbered[2]!, level, lines: [] };
    else if (level >= 2 && heading.startsWith('Approfondimenti')) current = { sezione: 'approfondimenti', title: heading, level, lines: [] };
    // Un titolo non numerato di livello ≤ 2 chiude la sezione; quelli più profondi ne fanno parte.
    else if (level === 1 || level === 2) current = { sezione: null, title: heading, level, lines: [] };
    else {
      current.lines.push(text);
      continue;
    }
    blocks.push(current);
  }
  return blocks.map(({ lines, ...b }) => ({ ...b, text: lines.join('\n').trim() }));
}

export function extractSections(markdown: string): NoteSection[] {
  return splitNote(markdown).flatMap(({ sezione, title, text }) => (sezione === null ? [] : [{ sezione, title, text }]));
}

export function extractAutoverifica(markdown: string): string[] {
  const items: string[] = [];
  let inside = false;
  for (const { text, level, heading } of parseLines(markdown)) {
    if (level > 0) {
      inside = heading === 'Autoverifica';
      continue;
    }
    if (!inside) continue;
    const item = /^\d+\.\s+(.*)$/.exec(text);
    if (item) items.push(item[1]!.trim());
    else if (items.length > 0 && /^\s+\S/.test(text)) items[items.length - 1] += ` ${text.trim()}`;
  }
  return items;
}
