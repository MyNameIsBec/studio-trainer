/** Esercizi di calcolo: elenco, vista senza risposte, correzione. */
import {
  checkPart, expectedText, needsUnit,
  type CalcCheck, type CalcExercise, type CalcInstance, type CalcLawResult, type CalcSummary, type CalcView,
} from '@so/shared';
import { stillInNote } from '../study/errata.ts';

export interface CalcModule {
  list(): CalcSummary[];
  /** `null` se l'esercizio non c'è. */
  view(id: string, seed: number): CalcView | null;
  /**
   * `answers` `null`: si corregge solo la legge. `law`: indice dell'opzione scelta. Una parte vuota è sbagliata;
   * una che non si legge, o senza unità, rimanda indietro tutto senza correggere.
   */
  check(id: string, seed: number, answers: Record<string, string> | null, law?: number): CalcCheck | null;
}

function checkLaw(law: NonNullable<CalcExercise['law']>, chosen: number | undefined): CalcLawResult {
  return {
    ok: chosen === law.correct, correct: law.correct,
    chosenWhy: chosen === undefined ? null : law.why[chosen] ?? null,
    correctWhy: law.why[law.correct]!,
  };
}

function checkAnswers(exercise: CalcExercise, instance: CalcInstance, answers: Record<string, string>, chosen: number | undefined): CalcCheck {
  const results = instance.parts.map((part) => ({ part, ...checkPart(part, Object.hasOwn(answers, part.id) ? answers[part.id]! : '') }));
  const problems = results.filter((r) => r.state === 'da-riscrivere').map((r) => ({ id: r.part.id, message: r.message }));
  if (problems.length > 0) return { status: 'da-riscrivere', problems };
  const law = exercise.law && checkLaw(exercise.law, chosen);
  return {
    status: 'corretta',
    passed: results.every((r) => r.state === 'giusta') && law?.ok !== false,
    ...(law ? { law } : {}),
    parts: results.map((r) => ({ id: r.part.id, ok: r.state === 'giusta', message: r.message, expected: expectedText(r.part) })),
    steps: instance.steps,
    source: exercise.source,
  };
}

/** Un esercizio scritto male si scopre all'avvio, non davanti allo studente. */
function validate(exercises: CalcExercise[]): Map<string, CalcExercise> {
  const byId = new Map<string, CalcExercise>();
  for (const e of exercises) {
    if (byId.has(e.id)) throw new Error(`calc: id ripetuto «${e.id}»`);
    if (e.law && (e.law.why.length !== e.law.options.length || !e.law.options[e.law.correct]))
      throw new Error(`calc: in «${e.id}» la legge vuole un "why" per opzione e un indice giusto`);
    byId.set(e.id, e);
  }
  return byId;
}

/** `noteOf`: il testo della nota di un capitolo, `null` se non si legge. */
export function createCalcModule(exercises: CalcExercise[], noteOf: (chapter: number) => string | null = () => null): CalcModule {
  const byId = validate(exercises);
  const summary = ({ id, title, chapter, study }: CalcExercise): CalcSummary => ({ id, title, chapter, study });
  const warningOf = ({ chapter, studyWarning, studyQuote }: CalcExercise): string | undefined => {
    const note = studyWarning && studyQuote ? noteOf(chapter) : null;
    return note === null || stillInNote(studyQuote!, note) ? studyWarning : undefined;
  };
  return {
    list: () => exercises.map(summary),
    view(id, seed) {
      const e = byId.get(id);
      if (!e) return null;
      const { text, parts, origin } = e.instance(seed);
      const studyWarning = warningOf(e);
      // Campo per campo: ciò che si aggiunge all'esercizio non deve finire allo studente da sé.
      return {
        ...summary(e), seed, text,
        parts: parts.map((p) => ({ id: p.id, label: p.label, needsUnit: needsUnit(p) })),
        ...(e.law ? { law: { question: e.law.question, options: e.law.options } } : {}),
        ...(e.richiamo ? { richiamo: e.richiamo } : {}),
        ...(e.variants ? { variants: e.variants } : {}),
        ...(origin ? { origin } : {}),
        ...(studyWarning ? { studyWarning } : {}),
      };
    },
    check(id, seed, answers, law) {
      const e = byId.get(id);
      if (!e) return null;
      if (answers === null) return e.law ? { status: 'legge', law: checkLaw(e.law, law) } : null;
      return checkAnswers(e, e.instance(seed), answers, law);
    },
  };
}
