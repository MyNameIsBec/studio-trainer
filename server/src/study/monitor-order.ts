/**
 * L'ordine in cui si propongono i monitor, scelto leggendo le soluzioni: tre semplici per cominciare (una sola attesa,
 * una coda, due contatori), poi quelli d'esame dal più semplice, con m01 a preparare le precedenze; in fondo gli altri.
 * Non prima tutti i semplici: con 90 minuti al giorno i monitor d'esame non farebbero in tempo a uscire tutti
 * (`plan-simulation.test.ts`). Il percorso di studio e il piano del giorno usano questo.
 */
export const MONITOR_ORDER: readonly string[] = [
  'm04-biblioteca', 'm06-cinema', 'm07-checkin', 'm13-scambio', 'm01-aeroporto', 'm09-ospedale', 'm10-ponte',
  'm11-autonoleggio', 'm08-piscina', 'm12-autonoleggio-riconsegna', 'm05-pizzeria', 'm02-barbiere', 'm03-chiuse',
];

/** Posizione nell'ordine; un monitor che l'elenco non conosce va in coda. */
export const monitorRank = (id: string): number => {
  const i = MONITOR_ORDER.indexOf(id);
  return i < 0 ? MONITOR_ORDER.length : i;
};
