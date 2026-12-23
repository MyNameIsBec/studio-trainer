/** Il materiale nuovo: le aree si alternano, con i ripassi del codice nel mezzo. */
import type { Attempt, StudyArea } from '@so/shared';
import { daysBetween, romeDay } from '../rome.ts';
import type { CodePart } from './plan-code.ts';
import { areaOf, AREAS, numericModule, NUMERIC_MINUTES, REVIEW_AFTER, WEIGHT, type Context } from './plan-context.ts';
import type { TheoryPart } from './plan-theory.ts';

/** Dopo quanti giorni senza materiale nuovo un'area passa davanti alle altre. */
const STALE_DAYS = 3;
/** Il C nella finale è facoltativo: può restare fermo di più. */
const STALE_DAYS_OPTIONAL = 6;
/** I numerici non sono nelle prove: ogni tanto, e solo se la giornata è abbastanza lunga da non togliere il resto. */
const NUMERIC_EVERY = 10;
const NUMERIC_FROM_BUDGET = 60;
/** Con giornate corte la teoria, che sta in pochi minuti, pesa di più. Non in itinere: lì conta di più il C. */
const SHORT_DAY = 60;
const SHORT_DAY_THEORY_WEIGHT = 4;
/** I numerici, dal più legato a un argomento d'esame. */
export const NUMERIC: readonly { module: string; chapter: number; title: string }[] = [
  { module: 'scheduling', chapter: 13, title: 'Scheduling della CPU' },
  { module: 'banker', chapter: 10, title: 'Algoritmo del banchiere' },
  { module: 'placement', chapter: 5, title: 'Strategie di posizionamento' },
  { module: 'translation', chapter: 6, title: 'Traduzione degli indirizzi' },
  { module: 'paging', chapter: 7, title: 'Sostituzione delle pagine' },
];

export function newMaterial(ctx: Context, theory: TheoryPart, code: CodePart): void {
  const { states, steps, done, attempts, today, mode, budget, inChapters } = ctx;

  const exerciseTurn = (area: StudyArea) => (): boolean => {
    const next = states.find((s) => areaOf(s.e.kind) === area && s.mastery === 'nuovo' && !s.solutionToday && !code.listed(s)
      && (!ctx.finalDays || s.e.exam !== undefined));
    if (!next || !code.withLessons(next, theory, true)) return false;
    code.markNew();
    code.add(next, next.e.exam ? `nuovo, uscito: ${next.e.exam}` : 'nuovo');
    return true;
  };

  const numericTries = new Map<string, Attempt>();
  for (const a of attempts) if (a.kind === 'numeric') numericTries.set(numericModule(a), a);
  const numericTurn = (): boolean => {
    if (ctx.numericToday.size > 0 || ctx.items.some((i) => i.type === 'numeric') || !ctx.fits(NUMERIC_MINUTES) || code.redoPending()) return false;
    const next = NUMERIC.filter((m) => inChapters(m.chapter)).flatMap((m) => {
      const last = numericTries.get(m.module);
      if (!last) return ctx.finalDays ? [] : [{ m, order: 1, reason: 'esercizio numerico non ancora provato' }];
      if (last.outcome !== 'pass') return [{ m, order: 0, reason: 'da rifare: l’ultimo tentativo non è passato' }];
      const since = daysBetween(romeDay(last.at), today);
      return since >= REVIEW_AFTER.padroneggiato ? [{ m, order: 2, reason: `ripasso: superato ${since} giorni fa` }] : [];
    }).sort((a, b) => a.order - b.order)[0];
    if (!next) return false;
    ctx.add({ type: 'numeric', module: next.m.module, title: next.m.title, minutes: NUMERIC_MINUTES, reason: next.reason });
    return true;
  };

  // Si alternano le aree: prima quelle senza niente di nuovo da giorni, poi la meno coperta per quanto pesa.
  /** L'ultimo giorno, prima di oggi, con materiale nuovo nell'area (per i numerici: con un tentativo). */
  const lastDayOf = (area: StudyArea | 'numeric'): string | undefined => {
    const days = area === 'numeric' ? attempts.filter((a) => a.kind === 'numeric').map((a) => romeDay(a.at))
      : area === 'theory' ? steps.flatMap((s) => (done(s) && s.at ? [romeDay(s.at)] : []))
        : code.firstTries.filter((t) => t.area === area).map((t) => t.day);
    return days.filter((d) => d < today).sort().at(-1);
  };
  const idle = (area: StudyArea | 'numeric'): number => {
    const last = lastDayOf(area);
    return last === undefined ? Infinity : daysBetween(last, today);
  };
  const coverage = (area: StudyArea): number => {
    if (area === 'theory') {
      const required = steps.filter((s) => inChapters(s.chapter) && !s.optional);
      return required.length ? required.filter(done).length / required.length : 0;
    }
    // Nella finale il C si misura su fork e pipe: i pthread vengono dopo, e non gli danno più turni.
    const mine = states.filter((s) => areaOf(s.e.kind) === area && !(mode === 'finale' && s.e.family === 'pthread'));
    return mine.length ? mine.filter((s) => s.mastery !== 'nuovo').length / mine.length : 1;
  };
  const weight = (area: StudyArea): number => (area === 'theory' && mode !== 'itinere' && budget < SHORT_DAY ? SHORT_DAY_THEORY_WEIGHT : WEIGHT[mode][area]);
  const turns = AREAS.filter((area) => WEIGHT[mode][area] > 0)
    .map((area) => ({
      take: area === 'theory' ? theory.turn : exerciseTurn(area),
      key: [idle(area) >= (mode === 'finale' && area === 'c' ? STALE_DAYS_OPTIONAL : STALE_DAYS) ? 0 : 1, coverage(area) / weight(area), -weight(area)],
    }))
    .sort((a, b) => a.key.reduce((r, v, i) => r || v - b.key[i]!, 0))
    .map((t) => t.take);
  if (budget >= NUMERIC_FROM_BUDGET && idle('numeric') >= NUMERIC_EVERY) turns.splice(1, 0, numericTurn);

  // Se l'ultimo giorno di studio non ha portato esercizi nuovi, oggi il nuovo passa davanti ai ripassi: ma non davanti a
  // ciò che si è appena sbagliato in una prova. Le prove non sono giorni di studio.
  const lastDay = [...attempts.filter((a) => a.simulationId === null).map((a) => romeDay(a.at)), ...steps.flatMap((s) => (done(s) && s.at ? [romeDay(s.at)] : []))]
    .filter((d) => d < today).sort().at(-1);
  const starved = !code.simulationPending && lastDay !== undefined && !code.firstTries.some((t) => t.day === lastDay);
  const addNew = (): void => {
    let active = starved ? turns.filter((take) => take !== numericTurn) : turns;
    // `numericTurn` ne mette al massimo uno: al secondo giro esce da sé.
    while (active.length > 0 && ctx.used < ctx.left) active = active.filter((take) => take());
  };

  code.simulationRedo(theory);
  if (starved) addNew();
  code.reviews();
  if (!starved) addNew();
  // Tempo avanzato senza altro di nuovo: il resto dei ripassi.
  code.reviews(Infinity);
}
