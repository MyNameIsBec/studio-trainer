/** I pacchetti di R che mancano, detti allo studente: nel terminale, nelle pagine e nella correzione. */
const joined = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`);

/** "Mancano i pacchetti R dplyr e moments". */
export const missingPackages = (names: string[]): string => `${names.length === 1 ? 'Manca il pacchetto R' : 'Mancano i pacchetti R'} ${joined(names)}`;

/** Il comando da dare in R. */
export const installCommand = (names: string[]): string => {
  const quoted = names.map((n) => `"${n}"`).join(', ');
  return `install.packages(${names.length === 1 ? quoted : `c(${quoted})`})`;
};
