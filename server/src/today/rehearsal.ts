/** Quando proporre una prova lunga: l'esame intero di Statistica, l'orale intero di Fisica. Funzioni pure. */
import { R_EXAM_MIN, R_SLOTS, SUBJECTS, type RehearsalItem } from '@so/shared';
import type { OralExams } from '../oral/exams.ts';
import { daysBetween } from '../rome.ts';
import { CLOSE_MIN, groupBy, MINUTES, ORAL_MINUTES, type SubjectState, type Turns } from './context.ts';

/** Le prove scritte di una materia. */
export interface WrittenExams {
  /** Gli appelli tenuti da parte come prove finali, dal più vecchio. `seen`: cominciato e poi abbandonato. */
  held: { key: string; label: string; seen?: boolean }[];
  /** Si può comporre una prova mista. */
  mixed: boolean;
  /** Il giorno (Roma) dell'ultima consegna; `null` se non ce ne sono. */
  lastDay: string | null;
  /** Il giorno (Roma) in cui è cominciata l'ultima; quelle abbandonate non contano, e possono tornare. */
  lastStart: string | null;
  /** Il giorno (Roma) in cui è cominciata l'ultima abbandonata: quel giorno non se ne propone un'altra. */
  abandonedOn?: string | null;
  /** `left`: minuti che mancano alla fine; 0 se il tempo è scaduto. `exercises`: finché è aperta non si propongono da soli. */
  open: { id: string; label: string; left: number; exercises: string[] } | null;
}

/** L'esercizio di calcolo e tre domande. */
export const ORAL_EXAM_MIN = MINUTES.calc + 3 * ORAL_MINUTES;
/** Le due prove finali: una circa 7-10 giorni prima dell'esame, una circa 3-4. L'ultimo giorno recupera una giornata saltata. */
const FINALS = [{ from: 10, to: 6 }, { from: 4, to: 2 }];
/** Fino a questo giorno la prima aspetta che si sia provato almeno un esercizio per tipo. */
const FIRST_ANYWAY = 7;
/** Con meno tipi provati una prova di tre ore insegna meno degli esercizi singoli. */
const MIN_TYPES = 2;
/** Una mista troppo vicina alle prove finali toglierebbe giornate allo studio. */
const MIXED_UNTIL = 14;
const MIXED_EVERY = 10;
/** Fra una prova e una delle due finali. */
const FINALS_EVERY = 3;
/** Fuori dalle finestre, prima di riproporre una prova non fatta. */
const OFFER_EVERY = 3;
/** Con l'altro esame più vicino, entro questi giorni, tre ore qui costerebbero troppo là. */
const OTHER_NEAR = 5;
/** Domande d'orale di almeno tanti capitoli già studiati: una prova ne pesca tre diversi. */
const ORAL_CHAPTERS = 3;

const written = (title: string, path: string, reason: string, minutes = R_EXAM_MIN): RehearsalItem => ({ type: 'rehearsal', title, path, minutes, reason });

/** Come si presenta la prova in corso. */
export function openExam(exams: WrittenExams | undefined, prefix: string): RehearsalItem | null {
  if (!exams?.open) return null;
  const { id, label, left } = exams.open;
  return written(`Riprendi la prova: ${label}`, `${prefix}/prove/${encodeURIComponent(id)}`,
    left > 0 ? 'l’hai già cominciata, e il tempo scorre' : 'il tempo dell’esame è passato: consegnala, anche se è incompleta', left > 0 ? left : CLOSE_MIN);
}

/** Come resta nell'elenco una prova in corso: consegnata, porta alla correzione. */
export const startedItem = (exams: WrittenExams, prefix: string): RehearsalItem | null =>
  exams.open && written(`Prova: ${exams.open.label}`, `${prefix}/prove/${encodeURIComponent(exams.open.id)}`, 'già cominciata', exams.open.left || CLOSE_MIN);

function writtenExam(state: SubjectState, exams: WrittenExams, offered: Turns['rehearsal'], other: number | null, skip: boolean): RehearsalItem | null {
  const { daysLeft, exercises, pending, input, today, unreadable } = state;
  const { prefix } = SUBJECTS[input.id];
  const open = openExam(exams, prefix);
  if (open) return open;
  if (skip || exams.abandonedOn === today || unreadable || (other !== null && other <= OTHER_NEAR && (daysLeft === null || other < daysLeft))) return null;
  // Contano le prove cominciate; quelle solo proposte tornano.
  const last = exams.lastStart === null ? null : daysBetween(exams.lastStart, today);
  const since = offered ? daysBetween(offered.day, today) : null;
  const path = `${prefix}/prove`;
  const [next] = exams.held;
  const final = (reason: string) => (next ? written(`Prova intera: ${next.label}`, path, next.seen ? `${reason}; gli esercizi li hai già visti` : reason) : exams.mixed ? written('Prova mista', path, reason) : null);

  const types = [...groupBy(exercises.filter((e) => e.kind === 'r' && !e.held), (e) => e.group).values()];
  const tried = types.filter((t) => t.some((e) => e.mastery !== 'nuovo')).length;
  const everyTried = types.length >= R_SLOTS.length && tried === types.length;
  const almostAll = types.some((t) => t.filter((e) => e.mastery === 'nuovo').length <= 1);

  if (daysLeft !== null) {
    const window = FINALS.find((f) => daysLeft <= f.from && daysLeft >= f.to);
    if (window) {
      const early = tried < MIN_TYPES || (window === FINALS[0] && daysLeft > FIRST_ANYWAY && !everyTried);
      // Le finali sono due: fatta la prima, l'altra aspetta il suo momento.
      const had = window === FINALS[0] && last !== null && daysLeft + last <= window.from;
      // Proposta per due giorni di fila e non fatta: un giorno per il resto, poi torna.
      const rest = since === 1 && offered!.again;
      return early || had || rest || (last !== null && last < FINALS_EVERY) ? null : final(`mancano ${daysLeft} giorni: tutta di seguito, come all’esame`);
    }
    if (daysLeft < MIXED_UNTIL) return null;
  }
  if ((last !== null && last < MIXED_EVERY) || (since !== null && since < OFFER_EVERY)) return null;
  // Senza data le prove finali aspettano che non resti altro di nuovo.
  if (daysLeft === null && pending.length === 0 && !exercises.some((e) => !e.held && e.mastery === 'nuovo')) return final('hai finito percorso ed esercizi: tutta di seguito, come all’esame');
  return exams.mixed && everyTried && almostAll ? written('Prova mista', path, 'di un tipo di esercizio hai già provato quasi tutto: prova l’insieme') : null;
}

export const oralExamItem = (prefix: string, halfway: boolean, reason: string): RehearsalItem =>
  ({ type: 'rehearsal', title: halfway ? 'Continua la prova d’orale' : 'Prova d’orale', path: `${prefix}/orale/prova`, minutes: ORAL_EXAM_MIN, reason });

function oralExam({ daysLeft, pending, input, oral, unreadable }: SubjectState, { lastDay }: OralExams, last: number | null): RehearsalItem | null {
  const finished = pending.length === 0;
  if (unreadable || oral.chapters < ORAL_CHAPTERS) return null;
  if (daysLeft === null ? !finished : daysLeft < 2 || daysLeft > 14 || (!finished && daysLeft > 7)) return null;
  // Più spesso negli ultimi giorni.
  const every = daysLeft === null ? 7 : daysLeft <= 5 ? 2 : 4;
  if (last !== null && last < every) return null;
  return oralExamItem(SUBJECTS[input.id].prefix, false, lastDay === null ? 'un esercizio e tre domande: non ne hai ancora fatta una' : 'un esercizio e tre domande, come all’esame');
}

/** La prova di oggi, se tocca. Mai alla vigilia né il giorno dell'esame. `other`: giorni all'esame dell'altra materia. `skip`: oggi niente prova scritta nuova. */
export function rehearsalItem(state: SubjectState, turns: Turns, other: number | null, skip = false): RehearsalItem | null {
  const { input: { exams, oral }, daysLeft, today } = state;
  if (daysLeft !== null && daysLeft < 2) return null;
  if (exams) return exams.lastDay === today && !exams.open ? null : writtenExam(state, exams, turns.rehearsal, other, skip);
  if (!oral || oral.exams.lastDay === today) return null;
  const day = [oral.exams.lastDay, turns.rehearsal?.day].filter((d) => d != null).sort().at(-1);
  return oralExam(state, oral.exams, day === undefined ? null : daysBetween(day, today));
}
