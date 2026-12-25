/** Come si dividono i minuti del giorno fra due materie. Funzione pura. */

export interface SplitSubject { label: string; daysLeft: number | null }

export interface Split {
  /** Uno per materia, nell'ordine dato; la somma è il totale, o 0 se non c'è più nessun esame da fare. */
  minutes: number[];
  /** Vigilia o giorno di un esame, con l'altro lontano: l'altra materia oggi non c'è. */
  only: boolean;
  /** La regola, in una riga; `null` se c'è una sola materia da studiare. */
  rule: string | null;
}

/** Nessuna materia scende sotto questa parte, finché il suo esame non è passato. */
const MIN_SHARE = 0.25;

/** Vigilia e giorno dell'esame: il ripasso è leggero. */
export const EVE_MINUTES = 30;
/** Se l'altro esame è entro questi giorni, alla vigilia del primo i minuti che restano vanno lì. */
const NEAR_DAYS = 5;

/** Vigilia o giorno dell'esame. */
export const isEve = (daysLeft: number | null): boolean => daysLeft === 0 || daysLeft === 1;

/** Prima il ripasso leggero di chi ha l'esame; il resto va all'altra materia solo se il suo esame è vicino. */
function eveSplit(total: number, subjects: SplitSubject[], active: SplitSubject[], eve: SplitSubject[]): Split {
  const light = Math.min(EVE_MINUTES, total);
  if (eve.length === 2) {
    const half = Math.min(EVE_MINUTES, Math.floor(total / 2));
    const [first, then] = [...eve].sort((a, b) => a.daysLeft! - b.daysLeft!) as [SplitSubject, SplitSubject];
    if (first.daysLeft === then.daysLeft) {
      return { minutes: subjects.map((s) => (eve.includes(s) ? half : 0)), only: true, rule: `Gli esami sono tutti e due ${first.daysLeft === 0 ? 'oggi' : 'domani'}: solo un ripasso leggero, al massimo ${half} minuti ciascuno.` };
    }
    // Chi ha l'esame domani usa il tempo che resta: è ancora ripasso.
    return {
      minutes: subjects.map((s) => (s === first ? half : s === then ? total - half : 0)), only: true,
      rule: `L’esame di ${first.label} è oggi, quello di ${then.label} domani: prima un ripasso leggero di ${first.label}, poi, dopo l’esame, il ripasso di ${then.label}.`,
    };
  }
  const [s] = eve;
  const today = s!.daysLeft === 0;
  const other = active.find((x) => x !== s);
  const near = other !== undefined && other.daysLeft !== null && other.daysLeft <= NEAR_DAYS && total > light;
  const intro = `L’esame di ${s!.label} è ${today ? 'oggi' : 'domani'}: `;
  return {
    minutes: subjects.map((x) => (x === s ? light : x === other && near ? total - light : 0)), only: !near,
    rule: near
      ? `${intro}prima un ripasso leggero, poi${today ? ', dopo l’esame,' : ''} il resto del tempo a ${other.label}, con l’esame fra ${other.daysLeft} giorni.`
      : `${intro}solo un ripasso leggero, niente altro.`,
  };
}

/** Al più due materie: la seconda riceve ciò che resta dalla prima. */
export function splitMinutes(total: number, subjects: SplitSubject[]): Split {
  const active = subjects.filter((s) => s.daysLeft === null || s.daysLeft >= 0);
  const share = (part: number): number[] => {
    const first = active.length === 1 ? total : Math.round(total * part);
    return subjects.map((s) => (s === active[0] ? first : s === active[1] ? total - first : 0));
  };
  const eve = active.filter((s) => isEve(s.daysLeft));
  if (eve.length > 0) return eveSplit(total, subjects, active, eve);
  if (active.length < 2) return { minutes: share(1), only: false, rule: null };
  const [a, b] = active.map((s) => s.daysLeft);
  if (a == null || b == null) return { minutes: share(0.5), only: false, rule: 'Manca almeno una data d’esame: per ora i minuti si dividono in parti uguali.' };
  if (a === b) return { minutes: share(0.5), only: false, rule: 'Gli esami sono lo stesso giorno: minuti in parti uguali.' };
  return {
    minutes: share(Math.min(1 - MIN_SHARE, Math.max(MIN_SHARE, b / (a + b)))), only: false,
    rule: 'Più minuti alla materia con l’esame più vicino, in proporzione ai giorni che mancano; mai meno di un quarto all’altra.',
  };
}
