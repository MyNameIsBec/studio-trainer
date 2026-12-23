/** Sotto questi tentativi una percentuale dice poco. */
export const MIN_EVIDENCE = 5;

/** Percentuale di superati arrotondata, che non mente agli estremi: 100 solo se tutti, 0 solo se nessuno. */
export function passPercent(passed: number, attempts: number): number {
  const rounded = Math.round((100 * passed) / attempts);
  if (rounded === 100 && passed < attempts) return 99;
  return rounded === 0 && passed > 0 ? 1 : rounded;
}
