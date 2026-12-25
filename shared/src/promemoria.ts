import type { CodeKind } from './api.ts';

/** Schede di sintassi in `content/promemoria/<chiave>.md`. */
export const PROMEMORIA_KEYS = ['bash', 'grep-awk', 'c-processi', 'c-pthread', 'java-monitor'] as const;
export type PromemoriaKey = (typeof PROMEMORIA_KEYS)[number];

export interface Promemoria { title: string; markdown: string }

/** Le schede utili a un esercizio, dal tipo e dalla famiglia. */
export function promemoriaFor(kind: CodeKind, family: string): PromemoriaKey[] {
  if (kind === 'r') return [];
  if (kind === 'script') return ['bash', 'grep-awk'];
  if (family === 'fork-pipe') return ['c-processi'];
  if (family === 'pthread') return ['c-pthread'];
  return ['java-monitor'];
}
