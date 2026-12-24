/** Il codice da rifare e da ripassare, e quanto tempo può ancora prendere. */
import { areaOf, byTime, CODE_MINUTES, keyOf, REVIEW_AFTER, type Context, type ExerciseState, type Step } from './plan-context.ts';
import type { TheoryPart } from './plan-theory.ts';
import { romeDay } from '../rome.ts';

/** Quota massima della giornata per rifare e ripassare il codice, finché c'è materiale nuovo. */
const REVIEW_SHARE = 0.5;

export type CodePart = ReturnType<typeof codePart>;

export function codePart(ctx: Context, topicSteps: Set<Step>) {
  const { states, today, codeToday } = ctx;
  /** Esercizi conosciuti fuori da una simulazione, con il giorno: il materiale nuovo davvero studiato. */
  const firstTries = states.flatMap((s) =>
    s.first && s.first.simulationId === null ? [{ area: areaOf(s.e.kind), key: keyOf(s.e.kind, s.e.id), day: romeDay(s.first.at) }] : []);
  let newCode = firstTries.some((t) => t.day === today);

  const listed = new Set<string>();
  const isListed = (s: ExerciseState) => listed.has(keyOf(s.e.kind, s.e.id));
  // Il primo esercizio del giorno entra anche se sfora, se no un monitor non uscirebbe mai con pochi minuti; e il primo
  // nuovo, se ci sta almeno per metà, se no i ripassi lo terrebbero fuori.
  const fits = (s: ExerciseState, fresh = false): boolean => {
    const minutes = CODE_MINUTES[s.e.kind];
    return ctx.fits(minutes) || (ctx.used < ctx.left && (
      (codeToday.size === 0 && !ctx.items.some((i) => i.type === 'code')) || (fresh && !newCode && ctx.left - ctx.used >= minutes / 2)));
  };
  const add = (s: ExerciseState, reason: string): void => {
    listed.add(keyOf(s.e.kind, s.e.id));
    const { kind, id, title, exam } = s.e;
    ctx.add({ type: 'code', kind, exerciseId: id, title, minutes: CODE_MINUTES[kind], reason, ...(exam && { exam }) });
  };
  /** Le lezioni che l'esercizio chiede, poi l'esercizio. Negli ultimi giorni solo le tappe che sono materiale d'esame. */
  const withLessons = (s: ExerciseState, theory: TheoryPart, fresh: boolean): boolean => {
    const prepares = { kind: s.e.kind, exerciseId: s.e.id, title: s.e.title };
    for (const step of ctx.lessonsFor(s.e, theory.pending)) {
      if (ctx.finalDays && s.e.exam === undefined && !topicSteps.has(step)) continue;
      if (!theory.addLesson(step, `serve per «${s.e.title}»`, prepares)) return false;
    }
    if (!fits(s, fresh)) return false;
    theory.claimLessons(s.e, prepares);
    return true;
  };

  const age = (a: ExerciseState, b: ExerciseState) => byTime(a.last!, b.last!);
  // Superato oggi, anche se con la soluzione davanti: se ne riparla un altro giorno.
  const redo = states.filter((s) => s.mastery === 'da-rifare' && !s.solutionToday && !(s.last!.outcome === 'pass' && s.since === 0)).sort(age);
  /** Sbagliati in una simulazione e non ancora rifatti: passano davanti a tutto e fuori dal tetto. */
  const simulationFailures = redo.filter((s) => s.last!.simulationId !== null && s.last!.outcome !== 'pass');
  const dueCode = states
    .filter((s) => (s.mastery === 'con-aiuto' || s.mastery === 'padroneggiato') && !s.solutionToday && s.since >= REVIEW_AFTER[s.mastery])
    .sort((a, b) => Number(a.mastery !== 'con-aiuto') - Number(b.mastery !== 'con-aiuto') || age(a, b));
  const toReview = [
    ...redo.filter((s) => !simulationFailures.includes(s)).map((s) => ({
      s, reason: s.last!.outcome === 'pass' ? 'da rifare: l’avevi superato guardando la soluzione' : 'da rifare: l’ultimo tentativo non è passato',
    })),
    ...dueCode.map((s) => ({
      s, reason: s.mastery === 'con-aiuto' ? 'ripasso: l’avevi fatto con un suggerimento' : `ripasso: superato ${s.since} giorni fa`,
    })),
  ];
  // Il tetto vale per la giornata: quello che oggi è già andato in ripassi conta.
  const fresh = new Set(firstTries.filter((t) => t.day === today).map((t) => t.key));
  let reviewMinutes = [...codeToday].reduce((n, [key, minutes]) => n + (fresh.has(key) ? 0 : minutes), 0);
  const cap = Math.floor(ctx.budget * REVIEW_SHARE);

  return {
    listed: isListed,
    firstTries,
    simulationPending: simulationFailures.length > 0,
    redoPending: () => redo.some((s) => !isListed(s)),
    withLessons,
    add,
    markNew: () => { newCode = true; },
    /** Ciò che oggi non è ancora passato resta in elenco finché non riesce: il suo tempo è già contato. */
    retries(): void {
      for (const s of redo) {
        if (s.last!.simulationId !== null || romeDay(s.last!.at) !== today) continue;
        add(s, 'da rifare: oggi non è ancora passato, riprovalo');
        ctx.used -= CODE_MINUTES[s.e.kind];
      }
    },
    simulationRedo(theory: TheoryPart): void {
      for (const s of simulationFailures) {
        if (!isListed(s) && fits(s) && withLessons(s, theory, false)) add(s, 'da rifare: sbagliato in simulazione');
      }
    },
    reviews(limit: number = cap): void {
      for (const { s, reason } of toReview) {
        const minutes = CODE_MINUTES[s.e.kind];
        if (isListed(s) || !fits(s) || (reviewMinutes > 0 && reviewMinutes + minutes > limit)) continue;
        reviewMinutes += minutes;
        add(s, reason);
      }
    },
    /** Vigilia: tutto ciò che è da rifare o scaduto, poi quello che è acquisito. */
    eve(): void {
      for (const s of simulationFailures) if (!isListed(s) && fits(s)) add(s, 'da rifare: sbagliato in simulazione');
      this.reviews(Infinity);
      for (const s of states.filter((x) => (x.mastery === 'padroneggiato' || x.mastery === 'con-aiuto') && x.since >= 2)) {
        if (!isListed(s) && ctx.fits(CODE_MINUTES[s.e.kind])) add(s, 'ripasso prima dell’esame');
      }
    },
  };
}
