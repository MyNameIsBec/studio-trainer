/** Come si dividono i minuti del giorno fra due materie. Funzione pura. */

export interface SplitSubject { label: string; daysLeft: number | null }

export interface Split {
  /** Uno per materia, nell'ordine dato; la somma è il totale, o 0 se non c'è più nessun esame da fare. */
  minutes: number[];
  /** Vigilia o giorno di un esame: ciò che avanza non passa all'altra materia. */
  only: boolean;
  /** La regola, in una riga; `null` se c'è una sola materia da studiare. */
  rule: string | null;
}

/** Nessuna materia scende sotto questa parte, finché il suo esame non è passato. */
const MIN_SHARE = 0.25;

/** Vigilia o giorno dell'esame. */
export const isEve = (daysLeft: number | null): boolean => daysLeft === 0 || daysLeft === 1;

/** Al più due materie: la seconda riceve ciò che resta dalla prima. */
export function splitMinutes(total: number, subjects: SplitSubject[]): Split {
  const active = subjects.filter((s) => s.daysLeft === null || s.daysLeft >= 0);
  const eve = active.filter((s) => isEve(s.daysLeft));
  const sharing = eve.length > 0 ? eve : active;
  const give = (share: number): number[] => {
    const first = sharing.length === 1 ? total : Math.round(total * share);
    return subjects.map((s) => (s === sharing[0] ? first : s === sharing[1] ? total - first : 0));
  };
  if (active.length < 2) return { minutes: give(1), only: eve.length > 0, rule: null };
  if (eve.length > 0) {
    const [s] = eve;
    return {
      minutes: give(0.5), only: true,
      rule: eve.length === 2 ? 'Gli esami sono vicinissimi: solo ripasso, metà del tempo ciascuno.' : `L’esame di ${s!.label} è ${s!.daysLeft === 0 ? 'oggi' : 'domani'}: il tempo va tutto lì.`,
    };
  }
  const [a, b] = active.map((s) => s.daysLeft);
  if (a == null || b == null) return { minutes: give(0.5), only: false, rule: 'Manca almeno una data d’esame: per ora i minuti si dividono in parti uguali.' };
  if (a === b) return { minutes: give(0.5), only: false, rule: 'Gli esami sono lo stesso giorno: minuti in parti uguali.' };
  return {
    minutes: give(Math.min(1 - MIN_SHARE, Math.max(MIN_SHARE, b / (a + b)))), only: false,
    rule: 'Più minuti alla materia con l’esame più vicino, in proporzione ai giorni che mancano; mai meno di un quarto all’altra.',
  };
}
