import { readNote } from './api.ts';

const fileOf = (href: string): string | null => {
  if (!href.startsWith('obsidian://open?')) return null;
  return new URLSearchParams(href.slice(href.indexOf('?') + 1)).get('file');
};

/**
 * I collegamenti a Obsidian: dove il vault c'è si aprono lì, altrimenti nella pagina che mostra la nota inclusa. Lo sa
 * il server, che si interroga al clic.
 */
export function openNotes(go: (url: string) => void, leave: (url: string) => void): (e: MouseEvent) => void {
  return (e) => {
    const link = e.target instanceof Element ? e.target.closest('a') : null;
    const href = link?.getAttribute('href') ?? '';
    const file = fileOf(href);
    if (file === null || e.defaultPrevented || e.button !== 0) return;
    e.preventDefault();
    const page = (prefix: string): string => `${prefix}/nota?file=${encodeURIComponent(file)}`;
    // Se la nota non è inclusa, la pagina lo dice; se il server non risponde resta il collegamento di sempre.
    readNote(file).then((n) => (n.vault ? leave(href) : go(page(n.prefix))), (err: { status?: number }) => (err.status === 404 ? go(page('')) : leave(href)));
  };
}
