import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const COMPARE = join(import.meta.dirname, '../../src/r/compare.R');
const hasR = existsSync('/usr/bin/Rscript');

type Form = 'numero' | 'vettore' | 'tabella' | 'testo' | 'modello';
/** `expected`: la soluzione e le alternative; `mine`: la risposta; `why`: parte del messaggio se è sbagliata; `shows`: l'atteso mostrato. */
interface Case { it: string; form: Form; expected: string | string[]; mine: string; why?: string; opts?: string; shows?: string }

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
w <- warpbreaks
celle <- with(w, tapply(breaks, list(wool, tension), mean))
tk <- TukeyHSD(aov(breaks ~ tension, w))$tension
tkr <- TukeyHSD(aov(breaks ~ factor(tension, levels = c("H", "M", "L")), w))[[1]]
tkc <- TukeyHSD(aov(breaks ~ wool * tension, w))[[3]]
tkcr <- TukeyHSD(aov(breaks ~ tension * wool, transform(w, wool = factor(wool, levels = c("B", "A")))))[[3]]
hy <- transform(w, t = factor(c(L = "Medio-basso", M = "Medio-alto", H = "Alto")[as.character(tension)]))
hya <- TukeyHSD(aov(breaks ~ t, hy))$t
hyb <- TukeyHSD(aov(breaks ~ t, transform(hy, t = factor(t, levels = c("Medio-basso", "Medio-alto", "Alto")))))$t
cv <- c(depth = .69221443, mag = .08717275, stations = .655347)
classi <- c(profondo = 444, superficiale = 556)
tib <- function(x) { class(x) <- c("tbl_df", "tbl", "data.frame"); x }
`;
const SD_N = 'sqrt(mean((d$mag - mean(d$mag))^2))';

const CASES: Case[] = [
  // numero
  { it: 'numero: identico', form: 'numero', expected: 'cor(d$mag, d$stations)', mine: 'cor(d$stations, d$mag)' },
  { it: 'numero: con nome', form: 'numero', expected: '4.9', mine: 'quantile(d$mag, .75)' },
  { it: 'numero: matrice 1x1', form: 'numero', expected: 'cor(d$mag, d$stations)', mine: 'cor(d["mag"], d["stations"])' },
  { it: 'numero: arrotondato a 3 cifre', form: 'numero', expected: '0.851182', mine: '0.851' },
  { it: 'numero: arrotondato a 2 cifre', form: 'numero', expected: '0.851182', mine: '0.85', why: 'troppo arrotondato per dire se è giusto' },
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
  { it: 'numero: data.frame con più numeri, uno giusto', form: 'numero', expected: '0.7245', mine: 'data.frame(a = 1, b = 0.7245, c = 9)', why: 'un solo numero' },
  { it: 'numero: data.frame con un gruppo e un numero', form: 'numero', expected: '0.7245', mine: 'data.frame(g = "x", b = 0.7245)' },
  { it: 'numero: testo vuoto', form: 'numero', expected: '1', mine: 'character(0)', why: 'vuoto' },
  // vettore
  { it: 'vettore: percentuali con un decimale', form: 'vettore', expected: ['cv', '100 * cv'], mine: 'round(100 * cv, 1)' },
  { it: 'vettore: proporzioni con 3 decimali', form: 'vettore', expected: ['cv', '100 * cv'], mine: 'round(cv, 3)' },
  { it: 'vettore: percentuali senza decimali', form: 'vettore', expected: ['cv', '100 * cv'], mine: 'round(100 * cv)', why: 'troppo arrotondato per dire se è giusto', shows: '69.2214' },
  { it: 'vettore: unità mescolate', form: 'vettore', expected: ['cv', '100 * cv'], mine: 'c(69.2, 0.0872, 65.5)', why: 'valori diversi' },
  { it: 'vettore: un decimale sbagliato', form: 'vettore', expected: ['cv', '100 * cv'], mine: 'c(69.2, 8.8, 65.5)', why: 'valori diversi' },
  { it: 'vettore: grandezze diverse, il maggiore ha 3 cifre', form: 'vettore', expected: 'c(311.371, 4.6204, 33.418)', mine: 'c(311, 5, 33)' },
  { it: 'vettore: un valore arrotondato a zero', form: 'vettore', expected: 'c(311.371, 0.0204)', mine: 'c(311.4, 0)', why: 'troppo arrotondato per dire se è giusto' },
  { it: 'vettore: p-value con 4 decimali, uno a zero', form: 'vettore', expected: 'c(0.99213, 2.3e-7)', mine: 'c(0.9921, 0)' },
  { it: 'vettore: etichette simili, valori scambiati', form: 'vettore', expected: 'classi', mine: 'c(superficiali = 444, profondi = 556)', why: 'valori diversi' },
  { it: 'vettore: etichette simili, altro ordine', form: 'vettore', expected: 'classi', mine: 'c(superficiali = 556, profondi = 444)' },
  { it: 'vettore: etichette abbreviate', form: 'vettore', expected: 'classi', mine: 'c(Superf = 556, Prof = 444)' },
  { it: 'vettore: una sola etichetta riconosciuta, valori scambiati', form: 'vettore', expected: 'c(a1 = 1.5, bassa = 2.5, alta = 3.5)', mine: 'c(bassi = 1.5, x = 2.5, y = 3.5)', why: 'etichette non riconosciute' },
  { it: 'vettore: etichette sconosciute, nell’ordine', form: 'vettore', expected: 'classi', mine: 'c(deep = 444, shallow = 556)' },
  { it: 'vettore: etichette sconosciute, in un altro ordine', form: 'vettore', expected: 'classi', mine: 'c(shallow = 556, deep = 444)', why: 'etichette non riconosciute: attese `profondo`, `superficiale`' },
  { it: 'vettore: etichette tradotte', form: 'vettore', expected: 'cv', mine: 'c(Stazioni = .655347, Magnitudo = .08717275, Profondita = .69221443)' },
  { it: 'vettore: una voce chiamata media non è un totale', form: 'vettore', expected: 'c(4.62, 0.4028)', mine: 'c(media = 4.62, sd = 0.4028)' },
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
  { it: 'tabella: tapply con interaction()', form: 'tabella', expected: 'celle', mine: 'with(w, tapply(breaks, interaction(wool, tension), mean))' },
  { it: 'tabella: interaction() con i fattori nell’altro ordine', form: 'tabella', expected: 'celle', mine: 'with(w, tapply(breaks, interaction(tension, wool, sep = ":"), mean))' },
  { it: 'tabella: interaction() con le etichette scambiate', form: 'tabella', expected: 'celle', mine: '{ x <- with(w, tapply(breaks, interaction(wool, tension), mean)); names(x) <- rev(names(x)); x }', why: 'valori diversi' },
  { it: 'tabella: aggregate su interaction()', form: 'tabella', expected: 'celle', mine: 'aggregate(breaks ~ interaction(wool, tension), w, mean)' },
  { it: 'tabella: addmargins con la media', form: 'tabella', expected: 'celle', mine: 'addmargins(celle, FUN = mean, quiet = TRUE)' },
  { it: 'tabella: addmargins con la media, parte interna sbagliata', form: 'tabella', expected: 'celle', mine: 'addmargins(celle + 1, FUN = mean, quiet = TRUE)', why: 'valori diversi' },
  { it: 'tabella: etichette simili, colonne scambiate', form: 'tabella', expected: 'tab', mine: 'matrix(c(358, 390, 86, 166), 2, dimnames = list(c("profondi", "superficiali"), c("Standard", "High")))' },
  { it: 'tabella: etichette simili nell’ordine opposto', form: 'tabella', expected: 'tab', mine: 'matrix(c(86, 166, 358, 390), 2, dimnames = list(c("superficiali", "profondi"), c("high", "standard")))', why: 'valori diversi' },
  { it: 'tabella: FALSE/TRUE al posto di 0/1, colonne scambiate', form: 'tabella', expected: 'matrix(1:4, 2, dimnames = list(c("a", "b"), c("0", "1")))', mine: 'matrix(c(3, 4, 1, 2), 2, dimnames = list(c("a", "b"), c("TRUE", "FALSE")))' },
  { it: 'tabella: arrotondata con gli stessi decimali', form: 'tabella', expected: 'matrix(c(99.612, 41.237, .388, 58.763), 2)', mine: 'matrix(c(99.6, 41.2, .4, 58.8), 2)' },
  { it: 'tabella: proporzioni con 2 decimali', form: 'tabella', expected: 'prop.table(tab, 1)', mine: 'round(prop.table(tab, 1), 2)', why: 'troppo arrotondato per dire se è giusto' },
  { it: 'tabella: Tukey con i livelli in un altro ordine', form: 'tabella', expected: 'tk', mine: 'tkr', opts: 'pairs = TRUE' },
  { it: 'tabella: Tukey con il segno sbagliato', form: 'tabella', expected: 'tk', mine: '{ x <- tkr; x[, "diff"] <- -x[, "diff"]; x }', opts: 'pairs = TRUE', why: 'valori diversi' },
  { it: 'tabella: ANOVA con variabili di nome diverso', form: 'tabella', expected: 'anova(lm(breaks ~ wool * tension, w))', mine: 'anova(lm(breaks ~ lana * tens, data.frame(breaks = w$breaks, lana = w$wool, tens = w$tension)))' },
  { it: 'tabella: ANOVA come la dà broom', form: 'tabella', expected: 'anova(lm(breaks ~ wool * tension, w))', mine: '{ a <- anova(lm(breaks ~ wool * tension, w)); names(a) <- c("df", "sumsq", "meansq", "statistic", "p.value"); cbind(term = rownames(a), as.data.frame(a)) }' },
  { it: 'tabella: Tukey su livelli con il trattino', form: 'tabella', expected: 'hya', mine: 'hyb', opts: 'pairs = TRUE' },
  { it: 'tabella: quantili con etichette numeriche', form: 'vettore', expected: 'c(inf = 1.234, sup = 2.345)', mine: 'c("2.5%" = 1.234, "97.5%" = 2.345)' },
  { it: 'vettore: media e mediana', form: 'vettore', expected: 'c(mean = 3.21, median = 2.52)', mine: 'c(media = 3.21, mediana = 2.52)' },
  { it: 'vettore: livelli 1/2 al posto di 0/1', form: 'vettore', expected: 'c("0" = 3.21, "1" = 2.52)', mine: 'c("1" = 3.21, "2" = 2.52)' },
  { it: 'vettore: chilled e nonchilled restano diversi', form: 'vettore', expected: 'c(nonchilled = 3.21, chilled = 2.52)', mine: 'c(chill = 2.52, nonchill = 3.21)' },
  { it: 'vettore: un p-value sbagliato ma minuscolo non è un arrotondamento', form: 'vettore', expected: 'c(311, 1e-9)', mine: 'c(311, 9e-7)', why: 'valori diversi' },
  // giro 2
  { it: 'vettore: 1000 nomi che non sono quelli attesi, nell’ordine', form: 'vettore', expected: 'resid(lm(mag ~ stations, quakes))', mine: 'unlist(data.frame(res = resid(lm(mag ~ stations, quakes))))' },
  { it: 'vettore: 1000 nomi, valori sbagliati', form: 'vettore', expected: 'resid(lm(mag ~ stations, quakes))', mine: 'unlist(data.frame(res = 2 * resid(lm(mag ~ stations, quakes))))', why: 'valori diversi' },
  { it: 'coppie: migliaia di parole al posto di poche coppie', form: 'testo', expected: 'rownames(tkc)', mine: 'paste0("a", 1:20000, "-b")', opts: 'pairs = TRUE', why: 'coppie' },
  { it: 'vettore: 3 decimali che finiscono per zero', form: 'vettore', expected: 'c(0.9701, 0.0299)', mine: 'round(c(0.9701, 0.0299), 3)' },
  { it: 'vettore: percentuali con un decimale che è zero', form: 'vettore', expected: ['c(0.9701, 0.0299)', 'c(97.01, 2.99)'], mine: 'round(c(97.01, 2.99), 1)' },
  { it: 'tabella: 3 decimali che finiscono per zero', form: 'tabella', expected: 'matrix(c(0.9004, 0.0996, 0.0603, 0.9397), 2)', mine: 'round(matrix(c(0.9004, 0.0996, 0.0603, 0.9397), 2), 3)' },
  { it: 'vettore: valori troncati', form: 'vettore', expected: 'c(311.371, 4.6204, 33.418)', mine: 'c(311, 4, 33)', why: 'valori diversi' },
  { it: 'numero: p-value diventato 0', form: 'numero', expected: '2.3e-5', mine: 'round(2.3e-5, 4)', why: 'troppo arrotondato per dire se è giusto' },
  { it: 'vettore: p-value diventati tutti 0', form: 'vettore', expected: 'c(2.3e-5, 4e-6)', mine: 'c(0, 0)', why: 'troppo arrotondato per dire se è giusto' },
  { it: 'numero: 0 al posto di un valore grande', form: 'numero', expected: '0.43', mine: '0', why: 'valori diversi' },
  { it: 'vettore: poco profondo non è profondo', form: 'vettore', expected: 'classi', mine: 'c("poco profondo" = 556, "molto profondo" = 444)', why: 'non riconosciute' },
  { it: 'vettore: poco profondo e profondi', form: 'vettore', expected: 'classi', mine: 'c("poco profondi" = 556, "profondi" = 444)' },
  { it: 'vettore: poco profondo accanto a un’etichetta ignota, nell’ordine', form: 'vettore', expected: 'classi', mine: 'c(sotto = 444, "poco profondo" = 556)' },
  { it: 'tabella: data.frame con cella, n e media', form: 'tabella', expected: 'celle', mine: 'data.frame(cella = levels(interaction(w$wool, w$tension)), n = c(9, 8, 7, 9, 6, 9), media = as.vector(celle))' },
  { it: 'tabella: data.frame con cella, media e sd', form: 'tabella', expected: 'celle', mine: 'data.frame(cella = levels(interaction(w$tension, w$wool)), sd = 1:6, media = as.vector(t(celle)))' },
  { it: 'tabella: data.frame con cella, n e media sbagliata', form: 'tabella', expected: 'celle', mine: 'data.frame(cella = levels(interaction(w$wool, w$tension)), n = 9, media = rev(as.vector(celle)))', why: '' },
  // coppie
  { it: 'coppie: invertite e in un altro ordine', form: 'testo', expected: 'c("M-L", "H-L")', mine: 'c("L-H", "L - M")', opts: 'pairs = TRUE' },
  { it: 'coppie: una sbagliata', form: 'testo', expected: 'c("M-L", "H-L")', mine: 'c("L-H", "H-M")', opts: 'pairs = TRUE', why: 'coppie' },
  { it: 'coppie: una ripetuta', form: 'testo', expected: 'c("M-L", "H-L")', mine: 'c("L-H", "H-L")', opts: 'pairs = TRUE', why: 'coppie' },
  { it: 'coppie: scritte con vs', form: 'testo', expected: '"M-L"', mine: '"L vs M"', opts: 'pairs = TRUE' },
  { it: 'coppie: celle con fattori e livelli scambiati', form: 'testo', expected: 'rownames(tkc)', mine: 'rownames(tkcr)', opts: 'pairs = TRUE' },
  { it: 'coppie: celle, una diversa', form: 'testo', expected: 'c("A:L-B:M", "A:L-B:H")', mine: 'c("M:B-L:A", "H:A-L:B")', opts: 'pairs = TRUE', why: 'coppie' },
  { it: 'coppie: livelli con il trattino', form: 'testo', expected: 'rownames(hya)', mine: 'rownames(hyb)', opts: 'pairs = TRUE' },
  { it: 'coppie: livelli con il trattino, una diversa', form: 'testo', expected: 'c("Medio-alto-Alto", "Medio-basso-Alto")', mine: 'c("Alto-Medio-alto", "Medio-basso-Medio-alto")', opts: 'pairs = TRUE', why: 'coppie' },
  { it: 'coppie: nessuna', form: 'testo', expected: 'character(0)', mine: '"nessuna"', opts: 'pairs = TRUE' },
  { it: 'coppie: nessuna, ma ce ne sono', form: 'testo', expected: '"M-L"', mine: 'character(0)', opts: 'pairs = TRUE', why: 'coppie' },
  { it: 'coppie: p-value per nome', form: 'vettore', expected: 'tk[, "p adj"]', mine: 'tkr[, "p adj"]', opts: 'pairs = TRUE' },
  { it: 'coppie: p-value scambiati', form: 'vettore', expected: 'tk[, "p adj"]', mine: '{ x <- tkr[, "p adj"]; names(x) <- rev(names(x)); x }', opts: 'pairs = TRUE', why: 'valori diversi' },
  { it: 'coppie: differenze con il segno del verso', form: 'vettore', expected: 'tk[, "diff"]', mine: 'tkr[, "diff"]', opts: 'pairs = TRUE' },
  { it: 'coppie: differenze senza cambiare segno', form: 'vettore', expected: 'tk[, "diff"]', mine: '-tkr[, "diff"]', opts: 'pairs = TRUE', why: 'valori diversi' },
  { it: 'coppie: p-value delle celle', form: 'vettore', expected: 'tkc[, 4]', mine: 'tkcr[, 4]', opts: 'pairs = TRUE' },
  // testo
  { it: 'testo: vuoto', form: 'testo', expected: '"mag"', mine: 'character(0)', why: 'vuoto' },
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
      'run <- function(x, e, form, tol = NA, ordered = NA, names = NA, pairs = FALSE) {',
      '  setTimeLimit(elapsed = 5, transient = TRUE) # nella sandbox il confronto intero ha 20 s',
      '  r <- tryCatch(compare_object(x, e, list(object = "x", form = form, tol = tol, ordered = ordered, names = names, pairs = pairs)), error = function(e) list(passed = NA, message = conditionMessage(e)))',
      '  cat("@@", r$passed, gsub("\\n", " ", r$message), "##", gsub("\\n", " ", r$expected), "\\n") }',
      ...CASES.map((c) => `run(${c.mine}, ${list(c.expected)}, "${c.form}"${c.opts ? `, ${c.opts}` : ''})`),
    ].join('\n');
    const file = join(dir, 'cases.R');
    writeFileSync(file, script);
    const out = execFileSync('/usr/bin/Rscript', ['--vanilla', file], { encoding: 'utf8', env: { PATH: '/usr/bin', LC_ALL: 'C.UTF-8' } });
    lines = out.split('\n').filter((l) => l.startsWith('@@ '));
  }, 60_000);

  test.each(CASES.map((c, i) => ({ ...c, i })))('$it', ({ i, why, shows }) => {
    expect(lines).toHaveLength(CASES.length);
    expect(lines[i]).toMatch(why === undefined ? /^@@ TRUE / : /^@@ FALSE /);
    if (why !== undefined) expect(lines[i]).toContain(why);
    if (shows !== undefined) expect(lines[i]!.split('##')[1]).toContain(shows);
  });
});
