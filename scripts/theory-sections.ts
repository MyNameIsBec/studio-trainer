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

export function extractSections(markdown: string): NoteSection[] {
  const sections: { sezione: string; title: string; lines: string[] }[] = [];
  let current: (typeof sections)[number] | null = null;
  for (const { text, level, heading } of parseLines(markdown)) {
    // "## 7.5", "### 7.5.3" e il titolo di capitolo "## 3 Processi" (solo di livello 2).
    const numbered = level >= 2 ? /^(\d+(?:\.\d+)+)\s+(.*)$/.exec(heading) ?? (level === 2 ? /^(\d+)\s+(.*)$/.exec(heading) : null) : null;
    if (numbered) current = { sezione: numbered[1]!, title: numbered[2]!, lines: [] };
    else if (level >= 2 && heading.startsWith('Approfondimenti')) current = { sezione: 'approfondimenti', title: heading, lines: [] };
    // Un titolo non numerato di livello ≤ 2 chiude la sezione; quelli più profondi ne fanno parte.
    else if (level === 1 || level === 2) current = null;
    else {
      current?.lines.push(text);
      continue;
    }
    if (current) sections.push(current);
  }
  return sections.map(({ sezione, title, lines }) => ({ sezione, title, text: lines.join('\n').trim() }));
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
