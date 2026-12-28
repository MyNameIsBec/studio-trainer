import { useEffect, useState } from 'preact/hooks';
import { ApiError, readNote } from '../api.ts';
import { NoteText } from '../components/NoteText.tsx';

/** Una nota inclusa nell'app, dove il vault non c'è. */
export function NotePage({ file }: { file: string }) {
  const [note, setNote] = useState<{ title: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setNote(null);
    setError(null);
    readNote(file).then(
      (n) => { if (live) { if (n.vault) setError('Questa nota si apre in Obsidian.'); else setNote({ title: n.title, text: readable(n.text) }); } },
      (e: unknown) => { if (live) setError(e instanceof ApiError ? e.message : 'La nota non si carica: controlla che l’app sia avviata.'); },
    );
    return () => { live = false; };
  }, [file]);
  if (error !== null) return <><h1>Nota</h1><p role="alert">{error}</p></>;
  if (!note) return <p class="hint">Carico la nota…</p>;
  return <><h1>{note.title}</h1><NoteText text={note.text} cover={false} /></>;
}

/** Senza intestazione YAML; le immagini del vault non sono incluse. */
const readable = (text: string): string => text
  .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
  .replace(/!\[\[[^\]]*\]\]/g, '*(immagine non inclusa: sta solo nel vault)*');
