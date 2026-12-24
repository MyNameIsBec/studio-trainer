import type { CalcExercise } from '@so/shared';
import { ELETTROSTATICA } from './elettrostatica.ts';
import { GAUSS } from './gauss.ts';
import { CORRENTE } from './corrente.ts';
import { FORZE_MAGNETICHE } from './forze-magnetiche.ts';

/** Gli esercizi di calcolo di Fisica II, nell'ordine delle note. */
export const FISICA: CalcExercise[] = [...ELETTROSTATICA, ...GAUSS, ...CORRENTE, ...FORZE_MAGNETICHE];
