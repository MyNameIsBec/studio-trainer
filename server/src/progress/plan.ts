/**
 * Piano di studio del giorno: funzioni pure e deterministiche, senza orologio né I/O. Qui l'ordine delle parti; il
 * contesto è in `plan-context.ts`, la teoria in `plan-theory.ts`, il codice in `plan-code.ts`, il materiale nuovo in
 * `plan-turns.ts`. L'elenco salvato del giorno è in `daily.ts`.
 */
import { EXAM_MODES, type StudyPlan } from '@so/shared';
import { daysBetween, romeDay } from '../rome.ts';
import { codePart } from './plan-code.ts';
import { createContext, type PlanInput } from './plan-context.ts';
import { theoryPart } from './plan-theory.ts';
import { newMaterial } from './plan-turns.ts';

export { daysBetween, romeDay };
export { masteryOf, type PlanInput, type PlanQuestion, type PlanSimulation } from './plan-context.ts';

const SIMULATION_FROM = 14;

/** Giorni fra una prova e l'altra: almeno 3, e tanti da far pesare una prova non più di metà del tempo. */
export const simulationEvery = (durationMin: number, minutesPerDay: number): number => Math.max(3, Math.ceil((2 * durationMin) / minutesPerDay));

export function buildPlan(input: PlanInput, now: string): StudyPlan {
  const ctx = createContext(input, now);
  const { daysLeft, mode, today } = ctx;
  const theory = theoryPart(ctx);
  const result = (): StudyPlan => ({
    settings: input.settings, daysLeft, day: today, notices: notices(input, daysLeft), reread: ctx.reviewOnly ? theory.reread() : [],
    items: ctx.items, doneMinutes: ctx.spent, readiness: ctx.readiness(),
  });

  const last = input.simulations.flatMap((s) => (s.submittedAt === null ? [] : [romeDay(s.submittedAt)])).sort().at(-1);
  const spec = EXAM_MODES[mode];
  if (daysLeft !== null && daysLeft >= 2 && daysLeft <= SIMULATION_FROM && input.simulationAvailable
    && (last === undefined || daysBetween(last, today) >= simulationEvery(spec.durationMin, ctx.budget))) {
    ctx.add({
      type: 'simulation', mode, minutes: spec.durationMin,
      reason: `mancano ${daysLeft} giorni: ${last === undefined ? 'non hai ancora fatto una prova' : `l’ultima prova è di ${daysBetween(last, today)} giorni fa`}`,
    });
    // La prova supera da sola il budget: accanto resta solo il ripasso di teoria.
    theory.review(ctx.theoryCap, false);
    return result();
  }

  // Dopo una prova consegnata oggi il ripasso di teoria resta, anche se la prova ha usato tutto il tempo.
  theory.review(ctx.theoryCap, ctx.simulatedToday === 0);
  const code = codePart(ctx, theory.topicSteps);
  code.retries();
  if (ctx.reviewOnly) {
    code.eve();
    theory.review(Infinity, true);
    return result();
  }
  newMaterial(ctx, theory, code);
  return result();
}

function notices(input: PlanInput, daysLeft: number | null): string[] {
  const out: string[] = [];
  if (!input.simulationAvailable && daysLeft !== null && daysLeft >= 2) {
    const why = input.simulationMissing?.length ? ` (${input.simulationMissing.join('; ')})` : '';
    out.push(`La simulazione «${EXAM_MODES[input.settings.mode].label}» non viene proposta: mancano contenuti${why}.`);
  }
  return [...out, ...(input.lessonProblems ?? [])];
}
