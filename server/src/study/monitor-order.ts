/**
 * L'ordine in cui si propongono i monitor, scelto leggendo le soluzioni: prima quelli di preparazione, dal più
 * semplice (una sola attesa, una coda, due contatori) al più delicato, poi quelli d'esame. Il percorso di studio
 * e il piano del giorno usano questo.
 */
export const MONITOR_ORDER: readonly string[] = [
  'm04-biblioteca', 'm06-cinema', 'm07-checkin', 'm01-aeroporto', 'm05-pizzeria', 'm02-barbiere', 'm03-chiuse',
  'm13-scambio', 'm09-ospedale', 'm10-ponte', 'm11-autonoleggio', 'm12-autonoleggio-riconsegna', 'm08-piscina',
];

/** Posizione nell'ordine; un monitor che l'elenco non conosce va in coda. */
export const monitorRank = (id: string): number => {
  const i = MONITOR_ORDER.indexOf(id);
  return i < 0 ? MONITOR_ORDER.length : i;
};
