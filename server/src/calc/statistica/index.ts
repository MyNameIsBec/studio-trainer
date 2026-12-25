/** Gli esercizi di calcolo di Statistica: i testi sono qui, i dati e i valori attesi nei JSON scritti da R. */
import fs from 'node:fs';
import path from 'node:path';
import type { CalcExercise } from '@so/shared';
import { binomiale, discreta, poisson } from './distribuzioni.ts';
import { fromVariants, type StatExercise, type Variant } from './lib.ts';
import { mediaIgnota, mediaNota, testIgnota, testNota, varianza } from './medie.ts';
import { bayesDue, bayesTre, congiunta } from './probabilita.ts';
import { numerosita, proporzione, testProporzione } from './proporzioni.ts';

/** Nell'ordine delle note. */
const EXERCISES: StatExercise<any>[] = [
  bayesDue, bayesTre, congiunta, discreta, binomiale, poisson,
  mediaNota, mediaIgnota, proporzione, varianza, numerosita, testNota, testIgnota, testProporzione,
];
export const STATISTICA_IDS: readonly string[] = EXERCISES.map((e) => e.id);

export const variantsFile = (contentDir: string, id: string): string => path.join(contentDir, 'statistica/calcolo', `${id}.json`);

/** Un file che manca o non va toglie solo il suo esercizio: l'app si apre lo stesso. */
export function loadStatistica(contentDir: string, warn: (message: string) => void = console.error): CalcExercise[] {
  return EXERCISES.flatMap((exercise) => {
    try {
      const { varianti } = JSON.parse(fs.readFileSync(variantsFile(contentDir, exercise.id), 'utf8')) as { varianti: Variant<any>[] };
      return [fromVariants(exercise, varianti)];
    } catch (e) {
      warn(`Esercizio di calcolo «${exercise.id}» non disponibile: ${(e as Error).message}`);
      return [];
    }
  });
}
