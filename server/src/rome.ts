/** Giorni di calendario a Roma: tutto ciò che è «oggi», «ieri» o «fra tre giorni» si conta così. */
const rome = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' });
/** YYYY-MM-DD a Roma. */
export const romeDay = (iso: string): string => rome.format(new Date(iso));
/** Differenza fra due giorni di calendario (YYYY-MM-DD). */
export const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;
