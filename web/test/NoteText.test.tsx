import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CHAPTERS } from '@so/shared';
import { memoryStorage } from './storage.ts';

const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn((_id: string, src: string) =>
    src.includes('rotto') ? Promise.reject(new Error('Parse error')) : Promise.resolve({ svg: `<svg data-src="${src.length}"></svg>` })),
}));
vi.mock('mermaid', () => ({ default: mermaid }));

import { NoteText } from '../src/components/NoteText.tsx';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

const show = (text: string) => render(<NoteText text={text} />).container;
const covers = () => screen.queryAllByRole('button', { name: /Termine coperto/ });

describe('termini coperti', () => {
  test('solo il grassetto nel testo: non in titoli, tabelle, codice, formule', () => {
    const c = show([
      '### Il **titolo**', 'Una **sezione critica** nel testo.', '- voce con **attesa limitata**',
      '| **intestazione** | b |\n|---|---|\n| **cella** | x |', '```c\nint **pp;\n```', 'Il comando **`grep -c`** e la base **$b$**.', '**Prima versione**',
    ].join('\n\n'));
    expect(covers()).toHaveLength(2);
    expect(c.textContent).not.toContain('sezione critica');
    expect(c.textContent).not.toContain('attesa limitata');
    for (const visible of ['Il titolo', 'intestazione', 'cella', 'int **pp;', 'grep -c', 'Prima versione']) expect(c.textContent).toContain(visible);
  });

  test('etichette e parole senza contenuto restano leggibili', () => {
    const c = show('**(a)** **Attenzione:** unsafe **non** significa **deadlock**.');
    expect(covers()).toHaveLength(1);
    expect(c.textContent).toContain('(a) Attenzione: unsafe non significa');
  });

  test('una frase intera in grassetto non è un termine: resta leggibile', () => {
    const c = show('**Maggiore è la dimensione media dei blocchi, minori sono le informazioni**, ma **cresce** lo spreco.');
    expect(covers()).toHaveLength(1);
    expect(c.textContent).toContain('Maggiore è la dimensione');
  });

  test('si scopre un termine alla volta, il focus resta sul termine', async () => {
    const c = show('Il **primo** e il **secondo**.');
    expect(covers()[0]!.tagName).toBe('BUTTON'); // Invio, Spazio e Tab funzionano da soli
    fireEvent.click(covers()[0]!);
    await waitFor(() => expect(covers()).toHaveLength(1));
    expect(c.textContent).toContain('primo');
    expect(c.textContent).not.toContain('secondo');
    expect(document.activeElement?.textContent).toBe('primo');
  });

  test('tutti insieme, e di nuovo coperti', async () => {
    const c = show('Il **primo** e il **secondo**.');
    fireEvent.click(screen.getByRole('button', { name: 'Scopri tutti (2)' }));
    await waitFor(() => expect(covers()).toHaveLength(0));
    expect(c.textContent).toContain('secondo');
    fireEvent.click(screen.getByRole('button', { name: 'Copri di nuovo' }));
    await waitFor(() => expect(covers()).toHaveLength(2));
  });

  test('l’interruttore vale anche per la lezione dopo', async () => {
    show('Il **primo**.');
    const toggle = screen.getByRole('checkbox', { name: 'Copri i termini chiave' }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    await waitFor(() => expect(covers()).toHaveLength(0));
    cleanup();
    show('Un **secondo**.');
    expect(covers()).toHaveLength(0);
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  });

  test('cover={false}: testo in chiaro senza comandi', () => {
    const c = render(<NoteText text="Il **primo**." cover={false} />).container;
    expect(c.textContent).toBe('Il primo.');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('testo', () => {
  test('niente HTML dalle note: si vede come testo', () => {
    const c = show('Usa <stdio.h> se a < b e <=>.\n\n<img src=x onerror="alert(1)">\n\n<script>alert(1)</script>\n\n[clic](javascript:alert(1))');
    expect(c.querySelector('img, script')).toBeNull();
    expect(c.textContent).toContain('Usa <stdio.h> se a < b e <=>.');
    expect(c.textContent).toContain('<script>alert(1)</script>');
    expect(c.querySelector('a')).toBeNull();
    expect(c.textContent).toContain('clic');
  });

  test('tabelle con `\\|` nel codice, elenchi numerati, citazioni', () => {
    const c = show('| a | b |\n|---|---|\n| `(x\\|y)+` | uno |\n\n3. tre\n4. quattro\n\n> nota');
    expect(c.querySelector('td code')!.textContent).toBe('(x|y)+');
    expect(c.querySelectorAll('th')).toHaveLength(2);
    expect(c.querySelector('ol')!.getAttribute('start')).toBe('3');
    expect(c.querySelector('blockquote')!.textContent).toBe('nota');
  });

  test('wikilink: teoria nell’app, il resto in Obsidian', () => {
    show([
      '[[Sistemi Operativi/Teoria/03 - Processi|03 - Processi, sezione 3.3]]', '[[Sistemi Operativi/Teoria/12 - Linux Scripting|Linux Scripting]]',
      '[[Sistemi Operativi/Esercizi/Esercizi - Monitor|Esercizi]]',
    ].join(' '));
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href('03 - Processi, sezione 3.3')).toBe('/studia/3/3.3?passo=leggi');
    expect(href('Linux Scripting')).toBe('/studia/12');
    expect(href('Esercizi')).toBe('obsidian://open?vault=AppuntiObsidian&file=Sistemi%20Operativi%2FEsercizi%2FEsercizi%20-%20Monitor');
  });
});

describe('formule e diagrammi', () => {
  test('formule in riga, in tabella e a blocco; il $ del codice e dei prezzi no', async () => {
    const c = show('Con $v = (b, d)$ e `$NF` e $5 o $6.\n\n| max($P_i$) |\n|---|\n| 1 |\n\n$$a = t - \\sum_{i=1}^{n} loan(P_i)$$');
    await waitFor(() => expect(c.querySelectorAll('.katex')).toHaveLength(3));
    expect(c.querySelectorAll('.katex-display')).toHaveLength(1);
    expect(c.querySelector('code')!.textContent).toBe('$NF');
    expect(c.textContent).toContain('$5 o $6');
  });

  test('formula non valida: resta il sorgente e il resto della pagina', async () => {
    const c = show('Prima $\\frac{a$ dopo, poi $x$.');
    await waitFor(() => expect(c.querySelectorAll('.katex')).toHaveLength(1));
    expect(c.textContent).toContain('$\\frac{a$');
    expect(c.textContent).toContain('dopo');
  });

  test('Mermaid: disegno al posto del sorgente, in modalità sicura', async () => {
    const c = show('```mermaid\nflowchart LR\n A --> B\n```');
    await waitFor(() => expect(c.querySelector('svg')).toBeTruthy());
    expect(c.querySelector('pre')).toBeNull();
    expect(mermaid.initialize).toHaveBeenCalledWith(expect.objectContaining({ securityLevel: 'strict', startOnLoad: false }));
  });

  test('Mermaid non valido: si vede il sorgente, la pagina resta', async () => {
    const c = show('```mermaid\nrotto -->\n```\n\nIl resto.');
    expect(await screen.findByText(/Diagramma non disegnabile/)).toBeTruthy();
    expect(c.querySelector('pre')!.textContent).toContain('rotto -->');
    expect(c.textContent).toContain('Il resto.');
  });
});

test('le 13 note reali si leggono senza token sconosciuti né formule rotte', async () => {
  for (const { n, note } of CHAPTERS) {
    const text = fs.readFileSync(path.join(os.homedir(), 'Documents/AppuntiObsidian', note), 'utf8');
    const { container: c, unmount } = render(<NoteText text={text} />);
    await waitFor(() => expect(c.querySelector('.formula-pending'), `cap. ${n}`).toBeNull(), { timeout: 5000 });
    expect([...c.querySelectorAll('.formula-source')].map((e) => e.textContent), `cap. ${n}`).toEqual([]);
    expect(c.querySelector('[data-unknown]'), `cap. ${n}`).toBeNull();
    const prose = [...c.querySelectorAll('p, li, td, th')].filter((e) => !e.querySelector('code, .katex')).map((e) => e.textContent).join('\n');
    expect(prose, `cap. ${n}`).not.toMatch(/\[\[|\*\*/);
    unmount();
  }
}, 30_000);
