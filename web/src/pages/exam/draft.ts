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

export const markStarted = (subject: SubjectId, id: string): void => { writeText(examKey(subject, id), 'avviata'); };
export const isStarted = (subject: SubjectId, id: string): boolean => readText(examKey(subject, id)).text !== null;

export function removeDrafts(subject: SubjectId, id: string): void {
  for (const slot of R_SLOTS) {
    for (const field of FIELDS) {
      const key = fieldKey(subject, id, slot, field);
      removeKey(key); removeKey(mineKey(key));
    }
  }
  removeKey(examKey(subject, id)); // per ultima: le altre schede reagiscono a questa
}

/** Ciò che si consegna, riletto dal browser: comprende quello che si è scritto in un'altra scheda. */
export function readWork(subject: SubjectId, { spec, exercises }: ROpenExam): RExamWork {
  return Object.fromEntries(exercises.map(({ slot, starter }) => [slot, {
    code: readText(fieldKey(subject, spec.id, slot, 'codice')).text ?? starter,
    comment: readText(fieldKey(subject, spec.id, slot, 'commento')).text ?? '',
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
    const mine = readSaved(mineKey(key));
    const { text, ok } = readText(key);
    return { text: mine ?? text ?? initial, ok, conflict: mine !== null };
  });
  const [text, setText] = useState(start.text);
  const [saved, setSaved] = useState(start.ok);
  const [conflict, setConflict] = useState(start.conflict);
  // Letti da eventi che non aspettano il disegno.
  const shown = useRef(start.text);
  const clash = useRef(start.conflict);
  /** Ciò che questa scheda sa esserci nel browser. */
  const known = useRef(readSaved(key));

  const show = (t: string) => { shown.current = t; setText(t); };
  const mark = (on: boolean) => { clash.current = on; setConflict(on); };
  const save = (t: string) => {
    setSaved(writeText(key, t));
    known.current = readSaved(key);
  };

  // useLayoutEffect: in ascolto subito, senza finestra dopo la prima lettura.
  useLayoutEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || clash.current || isUnsaved(key)) return;
      known.current = readSaved(key);
      // Chiave tolta: la prova è finita altrove. Se ne occupa la pagina.
      if (known.current !== null) show(known.current);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return {
    text, saved, conflict,
    set(t) {
      if (t === shown.current) return; // l'editor ripete il testo appena ricevuto: non è lo studente che scrive
      show(t);
      if (!clash.current && !isUnsaved(key) && readSaved(key) !== known.current) mark(true);
      if (clash.current) setSaved(writeText(mineKey(key), t));
      else save(t);
    },
    resolve(keep) {
      const other = readSaved(key) ?? initial;
      mark(false);
      if (keep === 'altra') { show(other); known.current = readSaved(key); setSaved(true); } else save(shown.current);
      removeKey(mineKey(key));
    },
  };
}
