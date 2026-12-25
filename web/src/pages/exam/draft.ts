/**
 * Il lavoro della prova nel browser: una chiave per esercizio e per campo, così due schede su esercizi diversi non si
 * toccano. Le bozze degli esercizi singoli restano a parte: la prova comincia sempre dallo scheletro.
 */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { R_SLOTS, type RExamWork, type ROpenExam, type RSlot, type SubjectId } from '@so/shared';
import { isUnsaved, readSaved, readText, removeKey, writeText } from '../../storedDraft.ts';
import { subjectKey, useSubject } from '../../subject.ts';

type FieldName = 'codice' | 'commento';
const FIELDS: FieldName[] = ['codice', 'commento'];

/** Dice che la prova si svolge in questo browser; se un'altra scheda la toglie, la prova è consegnata o abbandonata. */
export const examKey = (subject: SubjectId, id: string): string => subjectKey(subject, `prova:${id}`);
const fieldKey = (subject: SubjectId, id: string, slot: RSlot, field: FieldName): string => `${examKey(subject, id)}:${slot}:${field}`;
/** Il testo di questa scheda finché non si è scelto fra i due. */
const mineKey = (key: string): string => `${key}:conflitto`;

/**
 * Copia di ciò che questa pagina ha mostrato o scritto, con le stesse chiavi del browser: se i dati del sito vengono
 * cancellati a prova aperta, vale questa. Resta anche passando a un'altra pagina dell'app.
 */
const memory = new Map<string, string>();

const put = (key: string, text: string): boolean => { memory.set(key, text); return writeText(key, text); };
const drop = (key: string): void => { memory.delete(key); removeKey(key); };
const read = (key: string): string | null => readText(key).text ?? memory.get(key) ?? null;
/** Legge e ricorda. */
const take = (key: string): string | null => {
  const text = read(key);
  if (text !== null) memory.set(key, text);
  return text;
};
const draftKeys = (subject: SubjectId, id: string): { slot: RSlot; field: FieldName; key: string }[] =>
  R_SLOTS.flatMap((slot) => FIELDS.flatMap((field) => {
    const key = fieldKey(subject, id, slot, field);
    return [{ slot, field, key }, { slot, field, key: mineKey(key) }];
  }));

export function markStarted(subject: SubjectId, id: string): void {
  for (const { key } of draftKeys(subject, id)) memory.delete(key);
  writeText(examKey(subject, id), 'avviata');
}
export const isStarted = (subject: SubjectId, id: string): boolean =>
  readText(examKey(subject, id)).text !== null || draftKeys(subject, id).some(({ key }) => memory.has(key));

/** A prova aperta: rimette nel browser ciò che è sparito e che questa pagina ha ancora. */
function restore(subject: SubjectId, id: string): void {
  const lost = draftKeys(subject, id).filter(({ key }) => memory.has(key) && !isUnsaved(key) && readSaved(key) === null);
  if (lost.length === 0) return;
  for (const { key } of lost) writeText(key, memory.get(key)!);
  writeText(examKey(subject, id), 'avviata');
}

/** Solo se lo studente abbandona la prova: a consegna fatta si usa `settleDrafts`. */
export function removeDrafts(subject: SubjectId, id: string): void {
  for (const { key } of draftKeys(subject, id)) drop(key);
  removeKey(examKey(subject, id)); // per ultima: le altre schede reagiscono a questa
}

/** Un testo di qui che non è fra ciò che il server ha ricevuto. */
export interface Leftover { key: string; slot: RSlot; field: FieldName; text: string }

/**
 * A prova consegnata: toglie le bozze uguali a ciò che è arrivato e restituisce le altre, che restano nel browser. La prova
 * può essere stata consegnata altrove: un altro browser, o 127.0.0.1 al posto di localhost, che ha una memoria a parte.
 * `received` è null se la prova non c'è più.
 */
export function settleDrafts(subject: SubjectId, id: string, received: RExamWork | null): Leftover[] {
  const left = draftKeys(subject, id).flatMap(({ slot, field, key }): Leftover[] => {
    const text = read(key);
    if (text === null) return [];
    const sent = received?.[slot];
    if (text.trim() !== '' && text !== (field === 'codice' ? sent?.code : sent?.comment)) return [{ key, slot, field, text }];
    drop(key);
    return [];
  });
  removeKey(examKey(subject, id));
  return left;
}
export const discardLeftover = ({ key }: Leftover): void => drop(key);

/** Ciò che si consegna, riletto dal browser: comprende quello che si è scritto in un'altra scheda. */
export function readWork(subject: SubjectId, { spec, exercises }: ROpenExam): RExamWork {
  restore(subject, spec.id);
  return Object.fromEntries(exercises.map(({ slot, starter }) => [slot, {
    code: read(fieldKey(subject, spec.id, slot, 'codice')) ?? starter,
    comment: read(fieldKey(subject, spec.id, slot, 'commento')) ?? '',
  }]));
}

/** Il primo esercizio con due versioni fra cui scegliere, anche se la scelta è rimasta aperta in un'altra scheda. */
export const pendingChoice = (subject: SubjectId, id: string): RSlot | undefined =>
  R_SLOTS.find((slot) => FIELDS.some((field) => readSaved(mineKey(fieldKey(subject, id, slot, field))) !== null));

export interface Field {
  text: string;
  set(text: string): void;
  /** Falso se il browser non riesce a salvare. */
  saved: boolean;
  /** Il testo salvato è cambiato in un'altra scheda senza che questa lo sapesse: finché non si sceglie restano tutti e due. */
  conflict: boolean;
  resolve(keep: 'questa' | 'altra'): void;
}

export function useField(examId: string, slot: RSlot, field: FieldName, initial: string): Field {
  const { id: subject } = useSubject();
  const key = fieldKey(subject, examId, slot, field);
  const [start] = useState(() => {
    const { ok } = readText(key);
    const saved = take(key);
    const mine = take(mineKey(key));
    return { text: mine ?? saved ?? initial, ok, conflict: mine !== null };
  });
  const [text, setText] = useState(start.text);
  const [saved, setSaved] = useState(start.ok);
  const [conflict, setConflict] = useState(start.conflict);
  // Letti da eventi che non aspettano il disegno.
  const shown = useRef(start.text);
  const clash = useRef(start.conflict);

  const show = (t: string) => { shown.current = t; setText(t); };
  const mark = (on: boolean) => { clash.current = on; setConflict(on); };

  // useLayoutEffect: in ascolto subito, senza finestra dopo la prima lettura.
  useLayoutEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null) { restore(subject, examId); return; } // cancellato tutto
      if (e.key !== key || clash.current || isUnsaved(key)) return;
      const now = readSaved(key);
      // Chiave tolta: la prova è finita altrove. Se ne occupa la pagina.
      if (now === null) return;
      memory.set(key, now);
      show(now);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return {
    text, saved, conflict,
    set(t) {
      if (t === shown.current) return; // l'editor ripete il testo appena ricevuto: non è lo studente che scrive
      show(t);
      restore(subject, examId);
      const now = readSaved(key);
      if (!clash.current && !isUnsaved(key) && now !== null && now !== memory.get(key)) { memory.set(key, now); mark(true); }
      setSaved(put(clash.current ? mineKey(key) : key, t));
    },
    resolve(keep) {
      mark(false);
      if (keep === 'altra') { show(take(key) ?? initial); setSaved(true); } else setSaved(put(key, shown.current));
      drop(mineKey(key));
    },
  };
}
