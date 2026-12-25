/** Rotte dell'orale, indirizzi delle pagine e bozze salvate nel browser. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { OralCard, OralExam, OralOutcome, OralOutcomeRequest, OralSummary, OralView } from '@so/shared';
import { getJson, postJson } from '../../api.ts';
import { readText, writeText } from '../../storedDraft.ts';

const url = (prefix: string, rest = ''): string => `/api${prefix}/oral${rest}`;
const query = (values: Record<string, string | number | undefined>): string => {
  const parts = Object.entries(values).flatMap(([k, v]) => (v === undefined ? [] : [`${k}=${encodeURIComponent(v)}`]));
  return parts.length > 0 ? `?${parts.join('&')}` : '';
};

export const oralApi = {
  list: (prefix: string) => getJson<OralSummary[]>(url(prefix)),
  view: (prefix: string, id: string) => getJson<OralView>(url(prefix, `/${encodeURIComponent(id)}`)),
  card: (prefix: string, id: string) => getJson<OralCard>(url(prefix, `/${encodeURIComponent(id)}/card`)),
  next: (prefix: string, chapter?: number, not?: string) => getJson<OralView>(url(prefix, `/next${query({ chapter, not })}`)),
  exam: (prefix: string) => getJson<OralExam>(url(prefix, '/exam')),
  outcome: (prefix: string, id: string, body: OralOutcomeRequest) => postJson<OralOutcome>(url(prefix, `/${encodeURIComponent(id)}/outcome`), body),
};

export const oralIndexPath = (prefix: string): string => `${prefix}/orale`;
export const oralExamPath = (prefix: string): string => `${prefix}/orale/prova`;
/** `chapter`: si continua con altre domande di quel capitolo. `step`: la tappa ("3/3.5") da cui si arriva. */
export const oralPath = (prefix: string, id: string, { chapter, step }: { chapter?: number; step?: string } = {}): string =>
  `${oralIndexPath(prefix)}/${encodeURIComponent(id)}${query({ capitolo: chapter, tappa: step })}`;

/** Una domanda in corso. Si registra una volta sola: `run` è uguale anche se l'invio si ripete. */
export interface OralDraft {
  run: string;
  text: string;
  elapsedMs: number;
  /** C'è da «Confronta» in poi. */
  card?: OralCard;
  /** Punti spuntati e approfondimenti scoperti, per posizione. */
  said: number[];
  open: number[];
  /** L'esito è partito: può essere già registrato, quindi le spunte non cambiano più. */
  sent?: boolean;
  outcome?: OralOutcome;
  /** Il giorno del confronto, poi quello in cui si è registrato l'esito. */
  day?: string;
}

const newRun = (): string => Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-');
export const newOralDraft = (): OralDraft => ({ run: newRun(), text: '', elapsedMs: 0, said: [], open: [] });
export const today = (): string => new Date().toDateString();

export function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(readText(key).text ?? 'null') as T | null;
  } catch {
    return null;
  }
}

/** Chiavi, dentro quelle della materia: l'allenamento e ogni prova hanno bozze separate. */
export const draftKey = (id: string): string => `orale:${id}`;
export const EXAM_KEY = 'orale:prova';
export const examDraftKey = (run: string, id: string): string => `orale:prova:${run}:${id}`;

/** La risposta è stata scoperta un altro giorno: riaprendo si risponde da capo, senza trovarla in vista. */
export const isOld = (d: OralDraft): boolean => d.card !== undefined && d.day !== today();

/** Un giro nuovo al posto della bozza. Si scrive, e non si cancella, perché un'altra scheda con la stessa domanda lo sappia. */
export const restart = (key: string): void => { writeText(key, JSON.stringify(newOralDraft())); };

/** Chi riceve una domanda a caso, o la successiva, vuole rispondere: una bozza con la risposta già scoperta si toglie. */
export function dropSeen(key: string): void {
  if (readJson<OralDraft>(key)?.card) restart(key);
}

/** Vero se nell'allenamento la domanda è rimasta a metà. */
export function isPending(key: string): boolean {
  const draft = readJson<OralDraft>(key);
  return draft !== null && !draft.outcome && !isOld(draft) && (draft.text.trim() !== '' || draft.card !== undefined);
}

/** Chi, in questa scheda, segue un valore salvato: l'evento `storage` arriva solo alle altre schede. */
const followers = new Set<(key: string) => void>();

/**
 * Un valore che resta nel browser. `update` parte sempre dall'ultima versione, anche se la chiama un cronometro;
 * se la stessa cosa è aperta in due schede, vale ciò che si è scritto per ultimo. `stale`: ciò che era salvato non serve più.
 * A pagina chiusa `update` vale ancora, per un esito arrivato tardi, ma solo se intanto non si è ricominciato (`run` diverso).
 */
export function useStored<T extends { run: string }>(key: string, initial: () => T, stale: (saved: T) => boolean = () => false): { value: T; update(change: Change<T>): void; replace(value: T): void; saved: boolean } {
  const [value, setValue] = useState<T>(() => {
    const old = readJson<T>(key);
    return old === null || stale(old) ? initial() : old;
  });
  const [saved, setSaved] = useState(true);
  const latest = useRef(value);
  const mounted = useRef(true);
  const follow = useRef((changed: string) => {
    const other = changed === key ? readJson<T>(key) : null;
    if (other !== null) { latest.current = other; setValue(other); }
  });
  const replace = (next: T) => {
    latest.current = next;
    const ok = writeText(key, JSON.stringify(next));
    for (const f of followers) if (f !== follow.current) f(key);
    if (!mounted.current) return; // il cronometro salva anche mentre la pagina si chiude
    setSaved(ok);
    setValue(next);
  };
  const update = (change: Change<T>) => {
    if (!mounted.current) {
      const now = readJson<T>(key);
      if (now?.run !== latest.current.run) return;
      latest.current = now;
    }
    replace({ ...latest.current, ...(typeof change === 'function' ? change(latest.current) : change) });
  };
  useEffect(() => {
    // Fra il primo disegno e adesso può essere arrivato l'esito di un invio cominciato prima.
    if (readJson<T>(key)?.run === latest.current.run) follow.current(key);
    const onStorage = (e: StorageEvent) => { if (e.key !== null && e.newValue !== null) follow.current(e.key); };
    followers.add(follow.current);
    window.addEventListener('storage', onStorage);
    return () => { mounted.current = false; followers.delete(follow.current); window.removeEventListener('storage', onStorage); };
  }, []);
  return { value, saved, replace, update };
}

export type Change<T> = Partial<T> | ((now: T) => Partial<T>);

/** Col computer sospeso il tempo non passa. */
const MAX_STEP_MS = 90_000;
const SAVE_EVERY = 5;

/** Il tempo passato con la pagina aperta, in ms: riparte da `initial` e si salva ogni pochi secondi. */
export function useElapsed(initial: number, running: boolean, save: (ms: number) => void): { ms: number; reset(): void } {
  const [ms, setMs] = useState(initial);
  const total = useRef(initial);
  const last = useRef(Date.now());
  const saving = useRef(save);
  saving.current = save;
  useEffect(() => {
    if (!running) return;
    last.current = Date.now();
    const count = () => {
      const now = Date.now();
      total.current += Math.min(MAX_STEP_MS, Math.max(0, now - last.current));
      last.current = now;
    };
    let ticks = 0;
    const timer = setInterval(() => {
      count();
      setMs(total.current);
      if (++ticks % SAVE_EVERY === 0) saving.current(total.current);
    }, 1000);
    const flush = () => { count(); saving.current(total.current); };
    window.addEventListener('pagehide', flush);
    return () => { clearInterval(timer); window.removeEventListener('pagehide', flush); flush(); };
  }, [running]);
  const reset = () => { total.current = 0; last.current = Date.now(); setMs(0); saving.current(0); };
  return { ms, reset };
}

export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
