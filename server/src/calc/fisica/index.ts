import type { CalcExercise } from '@so/shared';
import { ELETTROSTATICA } from './elettrostatica.ts';
import { GAUSS } from './gauss.ts';

/** Gli esercizi di calcolo di Fisica II, nell'ordine delle note. */
export const FISICA: CalcExercise[] = [...ELETTROSTATICA, ...GAUSS];
