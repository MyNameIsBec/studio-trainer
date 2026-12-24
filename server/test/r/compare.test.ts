import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const COMPARE = join(import.meta.dirname, '../../src/r/compare.R');
const hasR = existsSync('/usr/bin/Rscript');

type Form = 'numero' | 'vettore' | 'tabella' | 'testo' | 'modello';
/** `expected`: la soluzione e le alternative; `mine`: la risposta; `why`: parte del messaggio se è sbagliata. */
interface Case { it: string; form: Form; expected: string | string[]; mine: string; why?: string; opts?: string }

const SETUP = `
d <- quakes
g <- ifelse(d$depth <= mean(d$depth), "superficiale", "profondo")
h <- ifelse(d$mag >= quantile(d$mag, .75), "high", "standard")
tab <- table(g, h)
st <- data.frame(y = state.x77[, "Life Exp"], reg = state.region, low = ifelse(state.x77[, "Income"] <= quantile(state.x77[, "Income"], .25), "low", "standard"))
medie <- with(st, tapply(y, list(reg, low), mean))
conteggi <- table(st$reg, st$low)
Q <- transform(d, g = g, h = h)
pt280 <- summary(lm(mag ~ stations, d))$coefficients[2, 4]
curt <- function(x) mean((x - mean(x))^4) / mean((x - mean(x))^2)^2
yates <- function(...) unname(chisq.test(tab, ...)$statistic)
tib <- function(x) { class(x) <- c("tbl_df", "tbl", "data.frame"); x }
`;
const SD_N = 'sqrt(mean((d$mag - mean(d$mag))^2))';

const CASES: Case[] = [
  // numero
  { it: 'numero: identico', form: 'numero', expected: 'cor(d$mag, d$stations)', mine: 'cor(d$stations, d$mag)' },
  { it: 'numero: con nome', form: 'numero', expected: '4.9', mine: 'quantile(d$mag, .75)' },
  { it: 'numero: matrice 1x1', form: 'numero', expected: 'cor(d$mag, d$stations)', mine: 'cor(d["mag"], d["stations"])' },
  { it: 'numero: arrotondato a 3 cifre', form: 'numero', expected: '0.851182', mine: '0.851' },
  { it: 'numero: arrotondato a 2 cifre', form: 'numero', expected: '0.851182', mine: '0.85', why: 'arrotondato troppo' },
  { it: 'numero: arrotondato male', form: 'numero', expected: '0.851182', mine: '0.852', why: 'valori diversi' },
  { it: 'numero: 1.96 al posto di qnorm(0.975)', form: 'numero', expected: '0.6 - qnorm(.975) * sqrt(.6 * .4 / 80)', mine: '0.6 - 1.96 * sqrt(.6 * .4 / 80)' },
  { it: 'numero: n al posto di n - 1, non previsto', form: 'numero', expected: 'sd(d$mag)', mine: SD_N, why: 'valori diversi' },
  { it: 'numero: n al posto di n - 1, previsto', form: 'numero', expected: ['sd(d$mag)', SD_N], mine: SD_N },
  { it: 'numero: percentuale non prevista', form: 'numero', expected: '0.0872', mine: '8.72', why: 'valori diversi' },
  { it: 'numero: percentuale prevista', form: 'numero', expected: ['0.0872', '8.72'], mine: '8.72' },
  { it: 'numero: p-value minuscolo calcolato con 1 - pt()', form: 'numero', expected: 'pt280', mine: '2 * (1 - pt(51.23, 998))' },
  { it: 'numero: curtosi in eccesso prevista', form: 'numero', expected: ['curt(d$mag)', 'curt(d$mag) - 3'], mine: 'curt(d$mag) - 3' },
  { it: 'numero: chi-quadrato senza Yates previsto', form: 'numero', expected: ['yates()', 'yates(correct = FALSE)'], mine: 'chisq.test(tab, correct = FALSE)$statistic' },
  { it: 'numero: chi-quadrato senza Yates non previsto', form: 'numero', expected: 'yates()', mine: 'yates(correct = FALSE)', why: 'valori diversi' },
  { it: 'numero: test intero', form: 'numero', expected: 'yates()', mine: 'chisq.test(tab)', why: '$statistic' },
  { it: 'numero: un conteggio non si approssima', form: 'numero', expected: '1234', mine: '1230', why: 'valori diversi' },
  { it: 'numero: tolleranza dell’esercizio', form: 'numero', expected: '1234', mine: '1230', opts: 'tol = 0.01' },
  { it: 'numero: testo', form: 'numero', expected: '1', mine: '"1"', why: 'contiene testo' },
  { it: 'numero: NULL', form: 'numero', expected: '1', mine: 'NULL', why: 'vuoto' },
  { it: 'numero: NA', form: 'numero', expected: '1', mine: 'NA_real_', why: 'valori diversi' },
  { it: 'numero: vettore', form: 'numero', expected: '1', mine: 'c(1, 2)', why: 'un solo numero' },
  // vettore
  { it: 'vettore: table e tapply, per nome', form: 'vettore', expected: 'table(g)', mine: 'c(superficiale = 556, profondo = 444)' },
  { it: 'vettore: nomi scambiati', form: 'vettore', expected: 'table(g)', mine: 'c(superficiale = 444, profondo = 556)', why: 'valori diversi' },
  { it: 'vettore: senza nomi, nell’ordine', form: 'vettore', expected: 'table(g)', mine: 'c(444, 556)' },
  { it: 'vettore: senza nomi, in un altro ordine', form: 'vettore', expected: 'table(g)', mine: 'c(556, 444)', why: 'senza nomi, l\'ordine è `profondo`, `superficiale`' },
  { it: 'vettore: nomi obbligatori', form: 'vettore', expected: 'table(g)', mine: 'c(444, 556)', opts: 'names = TRUE', why: 'i nomi' },
  { it: 'vettore: senza ordine', form: 'vettore', expected: 'c(1, 2.5, 3)', mine: 'c(3, 1, 2.5)', opts: 'ordered = FALSE' },
  { it: 'vettore: ordine obbligatorio anche con i nomi', form: 'vettore', expected: 'c(b = 2, a = 1)', mine: 'c(a = 1, b = 2)', opts: 'ordered = TRUE', why: 'l\'ordine' },
  { it: 'vettore: aggregate', form: 'vettore', expected: 'tapply(d$mag, g, mean)', mine: 'aggregate(mag ~ g, Q, mean)' },
  { it: 'vettore: aggregate su gruppi numerici', form: 'vettore', expected: 'with(airquality, tapply(Temp, Month, mean))', mine: 'aggregate(Temp ~ Month, airquality, mean)' },
  { it: 'vettore: tibble con più colonne', form: 'vettore', expected: 'tapply(d$mag, g, mean)', mine: 'tib(data.frame(g = c("superficiale", "profondo"), n = c(556L, 444L), m = rev(tapply(d$mag, g, mean))))' },
  { it: 'vettore: as.data.frame(table)', form: 'vettore', expected: 'table(g)', mine: 'as.data.frame(table(g))' },
  { it: 'vettore: lista di sapply', form: 'vettore', expected: 'c(depth = 1.5, mag = 2.5)', mine: 'list(mag = 2.5, depth = 1.5)' },
  { it: 'vettore: con il totale', form: 'vettore', expected: 'table(g)', mine: 'addmargins(table(g))' },
  { it: 'vettore: data.frame di una riga', form: 'vettore', expected: 'c(depth = 1.5, mag = 2.5)', mine: 'data.frame(mag = 2.5, depth = 1.5)' },
  { it: 'vettore: maiuscole e punti nei nomi', form: 'vettore', expected: 'c(low_income = 1, standard = 2)', mine: 'c(Standard = 2, Low.Income = 1)' },
  { it: 'vettore: lunghezza', form: 'vettore', expected: 'c(1.5, 2)', mine: 'c(1.5, 2, 3)', why: 'valori presenti: 3; attesi: 2' },
  { it: 'vettore: percentuali arrotondate previste', form: 'vettore', expected: ['prop.table(table(g))', '100 * prop.table(table(g))'], mine: 'round(100 * prop.table(table(g)), 1)' },
  { it: 'vettore: matrice 1x2 (IC)', form: 'vettore', expected: 'c(0.1, 0.2)', mine: 'matrix(c(0.1, 0.2), 1)' },
  // tabella
  { it: 'tabella: matrix', form: 'tabella', expected: 'tab', mine: 'matrix(c(86, 166, 358, 390), 2, dimnames = list(c("profondo", "superficiale"), c("high", "standard")))' },
  { it: 'tabella: trasposta', form: 'tabella', expected: 'tab', mine: 'table(h, g)' },
  { it: 'tabella: long', form: 'tabella', expected: 'tab', mine: 'as.data.frame(tab)' },
  { it: 'tabella: wide', form: 'tabella', expected: 'tab', mine: 'as.data.frame.matrix(tab)' },
  { it: 'tabella: wide con la prima colonna di etichette', form: 'tabella', expected: 'tab', mine: 'tib(data.frame(g = c("superficiale", "profondo"), standard = c(390, 358), high = c(166, 86)))' },
  { it: 'tabella: con i totali', form: 'tabella', expected: 'tab', mine: 'addmargins(tab)' },
  { it: 'tabella: ftable', form: 'tabella', expected: 'tab', mine: 'ftable(tab)' },
  { it: 'tabella: percentuali di colonna al posto di riga', form: 'tabella', expected: ['prop.table(tab, 1)', '100 * prop.table(tab, 1)'], mine: 'prop.table(tab, 2)', why: 'valori diversi' },
  { it: 'tabella: percentuali di riga', form: 'tabella', expected: ['prop.table(tab, 1)', '100 * prop.table(tab, 1)'], mine: 'round(prop.table(table(h, g), 2) * 100, 1)' },
  { it: 'tabella: classi scambiate', form: 'tabella', expected: 'tab', mine: '{ x <- tab; dimnames(x)[[1]] <- rev(dimnames(x)[[1]]); x }', why: 'valori diversi' },
  { it: 'tabella: casella vuota, aggregate', form: 'tabella', expected: 'medie', mine: 'aggregate(y ~ reg + low, st, mean)' },
  { it: 'tabella: casella vuota, conteggi', form: 'tabella', expected: 'conteggi', mine: 'subset(as.data.frame(conteggi), Freq > 0)' },
  { it: 'tabella: casella vuota, NA al posto di 0', form: 'tabella', expected: 'conteggi', mine: 'with(st, tapply(y, list(reg, low), length))' },
  { it: 'tabella: NA al posto di un conteggio', form: 'tabella', expected: 'conteggi', mine: '{ x <- unclass(conteggi); x[1, 1] <- NA; x }', why: 'valori diversi' },
  { it: 'tabella: long con due gruppi numerici e più colonne', form: 'tabella', expected: 'with(airquality, prop.table(table(Month, Temp > 79), 1))', mine: '{ x <- as.data.frame(with(airquality, table(Month, alto = as.integer(Temp > 79))), stringsAsFactors = FALSE); x$Month <- as.numeric(x$Month); x$alto <- as.numeric(x$alto); x$p <- x$Freq / ave(x$Freq, x$Month, FUN = sum); x }', opts: 'names = NA' },
  { it: 'tabella: casella non vuota mancante', form: 'tabella', expected: 'conteggi', mine: 'subset(as.data.frame(conteggi), Freq != 1)', why: 'valori diversi' },
  { it: 'tabella: summary per gruppo', form: 'tabella', expected: 'do.call(rbind, tapply(d$mag, g, summary))', mine: 'tapply(d$mag, g, summary)' },
  { it: 'tabella: summary per gruppo, sapply', form: 'tabella', expected: 'do.call(rbind, tapply(d$mag, g, summary))', mine: 'sapply(split(d$mag, g), summary)' },
  { it: 'tabella: aggregate con più valori', form: 'tabella', expected: 'do.call(rbind, tapply(d$mag, g, function(x) c(m = mean(x), s = sd(x))))', mine: 'aggregate(mag ~ g, Q, function(x) c(m = mean(x), s = sd(x)))' },
  { it: 'tabella: ANOVA da lm', form: 'tabella', expected: 'anova(aov(stations ~ g * h, Q))', mine: 'anova(lm(stations ~ g * h, Q))' },
  { it: 'tabella: ANOVA da summary(aov)', form: 'tabella', expected: 'anova(aov(stations ~ g * h, Q))', mine: 'summary(aov(stations ~ g + h + g:h, Q))' },
  { it: 'tabella: ANOVA con i fattori nell’altro ordine, previsto', form: 'tabella', expected: ['anova(aov(stations ~ g * h, Q))', 'anova(aov(stations ~ h * g, Q))'], mine: 'summary(aov(stations ~ h * g, Q))[[1]]' },
  { it: 'tabella: ANOVA con i fattori nell’altro ordine, non previsto', form: 'tabella', expected: 'anova(aov(stations ~ g * h, Q))', mine: 'anova(aov(stations ~ h * g, Q))', why: 'valori diversi' },
  { it: 'tabella: ANOVA senza interazione', form: 'tabella', expected: 'anova(aov(stations ~ g * h, Q))', mine: 'anova(aov(stations ~ g + h, Q))', why: 'attesa 4 x 5' },
  { it: 'tabella: Tukey', form: 'tabella', expected: 'TukeyHSD(aov(breaks ~ tension, warpbreaks))', mine: 'TukeyHSD(aov(breaks ~ tension, warpbreaks))$tension' },
  { it: 'tabella: etichette ignorate', form: 'tabella', expected: 'tab', mine: 'matrix(c(86, 166, 358, 390), 2)', opts: 'names = FALSE' },
  { it: 'tabella: etichette obbligatorie', form: 'tabella', expected: 'tab', mine: 'matrix(c(86, 166, 358, 390), 2)', opts: 'names = TRUE', why: 'le etichette' },
  { it: 'tabella: un modello', form: 'tabella', expected: 'tab', mine: 'lm(mag ~ stations, d)', why: 'è un modello intero' },
  // testo
  { it: 'testo: factor', form: 'testo', expected: 'g', mine: 'factor(g, levels = c("superficiale", "profondo"))' },
  { it: 'testo: cut', form: 'testo', expected: 'g', mine: 'cut(d$depth, c(-Inf, mean(d$depth), Inf), labels = c("Superficiale", "Profondo"))' },
  { it: 'testo: classi invertite', form: 'testo', expected: 'g', mine: 'ifelse(d$depth <= mean(d$depth), "profondo", "superficiale")', why: '1000 valori su 1000' },
  { it: 'testo: which.max', form: 'testo', expected: '"superficiale"', mine: 'which.max(table(g))' },
  { it: 'testo: accenti e maiuscole', form: 'testo', expected: '"asimmetria positiva"', mine: '" Asimmetria  Positiva"' },
  { it: 'testo: sbagliato', form: 'testo', expected: '"mag"', mine: '"depth"', why: 'non è la risposta attesa' },
  { it: 'testo: TRUE al posto di 1, previsto', form: 'testo', expected: ['as.integer(d$mag > 5)', 'd$mag > 5'], mine: 'd$mag > 5' },
  // modello
  { it: 'modello: scritto con $', form: 'modello', expected: 'lm(mag ~ stations, d)', mine: 'lm(quakes$mag ~ quakes$stations)' },
  { it: 'modello: summary', form: 'modello', expected: 'lm(mag ~ stations, d)', mine: 'summary(lm(mag ~ stations, d))' },
  { it: 'modello: aov, lm e ordine dei fattori', form: 'modello', expected: 'aov(stations ~ g * h, Q)', mine: 'lm(stations ~ h * g, Q)' },
  { it: 'modello: risposta scambiata', form: 'modello', expected: 'lm(mag ~ stations, d)', mine: 'lm(stations ~ mag, d)', why: 'variabile risposta' },
  { it: 'modello: esplicativa sbagliata', form: 'modello', expected: 'lm(mag ~ stations, d)', mine: 'lm(mag ~ depth, d)', why: 'a destra di ~' },
  { it: 'modello: meno osservazioni', form: 'modello', expected: 'lm(mag ~ stations, d)', mine: 'lm(mag ~ stations, d[1:900, ])', why: 'osservazioni usate: 900' },
  { it: 'modello: solo i coefficienti', form: 'modello', expected: 'lm(mag ~ stations, d)', mine: 'coef(lm(mag ~ stations, d))', why: 'deve essere un modello' },
];

describe.runIf(hasR)('confronto dei valori (compare.R)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'so-compare-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  let lines: string[] = [];
  beforeAll(() => {
    const list = (x: string | string[]): string => `list(${[x].flat().join(', ')})`;
    const script = [
      `source(${JSON.stringify(COMPARE)}, encoding = "UTF-8")`, SETUP,
      'run <- function(x, e, form, tol = NA, ordered = NA, names = NA) {',
      '  r <- tryCatch(compare_object(x, e, list(object = "x", form = form, tol = tol, ordered = ordered, names = names)), error = function(e) list(passed = NA, message = conditionMessage(e)))',
      '  cat("@@", r$passed, gsub("\\n", " ", r$message), "\\n") }',
      ...CASES.map((c) => `run(${c.mine}, ${list(c.expected)}, "${c.form}"${c.opts ? `, ${c.opts}` : ''})`),
    ].join('\n');
    const file = join(dir, 'cases.R');
    writeFileSync(file, script);
    const out = execFileSync('/usr/bin/Rscript', ['--vanilla', file], { encoding: 'utf8', env: { PATH: '/usr/bin', LC_ALL: 'C.UTF-8' } });
    lines = out.split('\n').filter((l) => l.startsWith('@@ '));
  }, 60_000);

  test.each(CASES.map((c, i) => ({ ...c, i })))('$it', ({ i, why }) => {
    expect(lines).toHaveLength(CASES.length);
    expect(lines[i]).toMatch(why === undefined ? /^@@ TRUE / : /^@@ FALSE /);
    if (why !== undefined) expect(lines[i]).toContain(why);
  });
});
