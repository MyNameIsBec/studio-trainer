# Statistica — Guida Pratica all'Esame

---

## 1. Setup R per l'Esame

> Se i dati dell'esercizio sono **simulati**, usa `set.seed(...)` per risultati riproducibili.

### Pacchetti da avere

```r
# Installazione (da fare prima dell'esame, richiede internet)
install.packages("car")   # l'unico pacchetto che manca
```

> ### ⚠️ Stato dei pacchetti su questa macchina
>
> Verificato con `requireNamespace()`:
>
> | Pacchetto | Stato | Serve per |
> |---|---|---|
> | `MASS` | ✅ installato | **obbligatorio** per `Pima.tr` e `Boston` |
> | `dplyr` | ✅ installato | `ntile()` per classi equipopolari |
> | `ggplot2` | ✅ installato | grafici (facoltativi) |
> | `boot` | ✅ installato | `boot.ci()` per IC (facoltativi) |
> | `moments` | ✅ installato | `skewness()`, `kurtosis()` |
> | `car` | ❌ **assente** | `leveneTest()`, `Anova(type=II/III)` |
> | `rcompanion` | ❌ **assente** | `cramersV()` |
> | `e1071` | ❌ **assente** | alternativa a `moments` |
> | `tidyverse` | ❌ **assente** | non serve: `dplyr` basta |
>
> **L'unico pacchetto che dà problemi è `car`.** Sostituiscilo con funzioni di `stats`:
>
> ```r
> # --- al posto di car::leveneTest ---
> oneway.test(abs(residuals(m) - median(residuals(m))) ~ gruppo, data = d)  # Brown-Forsythe = Levene su mediana
> # NB: oneway.test(residuals(m) ~ gruppo) NON e' Levene: confronta le MEDIE residue
> bartlett.test(residuals(m) ~ gruppo, data = d)   # Bartlett
>
> # --- al posto di rcompanion::cramersV ---
> v_cramer <- function(tab) sqrt(chisq.test(tab, correct = FALSE)$statistic /
>                                (sum(tab) * min(nrow(tab)-1, ncol(tab)-1)))
> ```
>
> `moments` c'è, quindi `skewness()` e `kurtosis()` si possono usare. Se sulla macchina dell'aula non c'è, le due funzioni qui sotto danno **esattamente gli stessi valori** (verificato su `mtcars$mpg`: `skewness` = 0.6404, `kurtosis` = 2.7995):
>
> ```r
> skew_moments <- function(x){
>   n <- length(x); m <- mean(x)
>   m2 <- sum((x-m)^2)/n; m3 <- sum((x-m)^3)/n
>   m3 / m2^1.5                       # normale = 0
> }
> kurt_moments <- function(x){       # GREZZA: normale = 3
>   n <- length(x); m <- mean(x)
>   m2 <- sum((x-m)^2)/n; m4 <- sum((x-m)^4)/n
>   m4 / m2^2
> }
> eccesso_kurt <- function(x) kurt_moments(x) - 3   # normale = 0
> ```

### Caricare all'inizio della prova

```r
library(MASS)       # Pima.tr, Boston  <- OBBLIGATORIO per metà degli appelli
library(dplyr)      # ntile, manipolazione dati
```

---

## 2. Dataset Built-in Utili per Esercitarsi

### 2.1 I dataset dei 7 appelli 2026 (quelli che ti capitano davvero)

| Dataset | Comando | $n$ | Variabili chiave |
|---|---|---|---|
| `airquality` | `data(airquality)` | 153 (**37 con NA**) | `Ozone`, `Solar.R`, `Wind`, `Temp`, `Month` |
| `Pima.tr` | `library(MASS); data(Pima.tr)` | 200 | `glu`, `bmi`, `npreg`, `type` |
| `Boston` | `library(MASS); data(Boston)` | 506 | `medv`, `lstat`, `rm`, `chas` |
| `LifeCycleSavings` | `data(LifeCycleSavings)` | 50 | `sr`, `dpi`, `ddpi`, `pop15` |
| `state.x77` + `state.region` | `data(state.x77)` | 50 | `Income`, `Illiteracy`, `Life.Exp` |
| `CO2` | `data(CO2)` | 84 | `uptake`, `conc`, `Type`, `Treatment`, `Plant` |
| `quakes` | `data(quakes)` | 1000 | `mag`, `depth`, `stations` |
| `warpbreaks` | `data(warpbreaks)` | 54 | `breaks`, `wool`, `tension` |

> **`airquality` ha dati mancanti**: senza `na.omit()` si passa da 153 a **111** righe e ogni coefficiente cambia. Il 22 gennaio lo chiede esplicitamente al punto 1.
> **`state.region` e `mag` non sono colonne**: allegarli con `attach(state.region)` oppure unirli. `MASS` va caricato con `library(MASS)` per `Pima.tr` e `Boston`.

### 2.2 Altri dataset per esercitarsi

| Dataset | Contenuto |
|---|---|
| `mtcars` | 32 auto, 11 variabili (mpg, cyl, wt, am...) |
| `ToothGrowth` | 60 porcellini, crescita denti (len, supp, dose) |
| `iris` | 150 fiori, 4 misure + specie |
| `chickwts` | Peso pulcini per tipo di mangime |

---

## 3. Struttura dell'Esame 2026 — due binari, non uno solo

Il professore ha distinto due gruppi di frequentanti. **La struttura non è più «4 esercizi uguali per tutti»**:

| | Frequentanti **2025-26** | Frequentanti **2024-25** |
|---|---|---|
| Opzione | Esercizi **1, 2, 3, 4** | Esercizi 1, 2, 3, 4 **oppure** 1, 2, **4, 5** |
| Caratteristica | E4 = **inferenza classica** | E5 = **MLE** al posto di E3 |
| 25 giugno | 1, 2, 3, 4 | 1, 2, 4, 5 |

**La mappa dei 7 appelli 2026**

| Appello | E1 | E2 | E3 | E4 | E5 |
|---|---|---|---|---|---|
| 22 gen | Ozone/aria | Bayes 3 vie | — | IC + test $\mu$ (σ nota/ignota) | MLE Weibull |
| 5 feb | Pima.tr | Bayes + Binomiale | ANOVA a 2 vie | test + IC $\mu,\sigma^2$ | MLE Rayleigh |
| 19 feb | Boston | Bayes + Binomiale | ANOVA a 2 vie | test $\alpha$=0.01 + IC | MLE Gamma |
| 10 apr | LifeCycleSavings | Bayes + Poisson | ANOVA a 2 vie | test + IC $\mu,\sigma^2,\sigma$ | MLE doppio exp. |
| 8 giu | state.x77 | distribuzione discreta | ANOVA a 2 vie | stima + IC $p$ | — |
| 25 giu | CO2 | Bayes + Poisson | ANOVA a 2 vie | IC 99% + test + IC $p$ | MLE Weibull 2p |
| 6 lug | quakes | Bayes + Binomiale | ANOVA a 2 vie | IC $\sigma$ | MLE Rayleigh |

> **Pattern che si ripete**: E1 descrittiva + regressione, E2 probabilità, E3 ANOVA a due vie, E4 inferenza. Gli ultimi tre appelli (8 giu, 25 giu, 6 lug) hanno tutti e tre la stessa struttura. Se hai assimilato un esame, hai assimilato lo schema.

---

## 4. Checklist Pre-Esame

**Prima di iniziare ogni esercizio, chiediti:**

- [ ] Qual è la variabile dipendente / risposta?
- [ ] Quali sono i fattori / predittori?
- [ ] Il fattore è categorico o numerico? (se categorico: `factor()`)
- [ ] Che tipo di grafico è appropriato?
- [ ] Devo commentare il risultato o solo mostrarlo?

**Tre domande aggiuntive, nate dagli errori ricorrenti negli appelli:**

- [ ] Ho tolto i valori mancanti? (`na.omit()` / `complete.cases()`)
- [ ] Ho dichiarato **come** ho costruito le classi (terzili, mediana, media, quartile)? Il testo spesso non lo dice.
- [ ] Sto confrontando grandezze **grandi** con grandezze **piccole**? Allora serve il $CV$, non la deviazione standard.

**NB: L'esame richiede di COMMENTARE i risultati, non solo codice. È scritto in tutti e 7 i fogli.**

---

## 5. Template di Risposta per Ogni Tipo di Esercizio

### Template: Descrittiva

```r
# 0. pulizia dati (se necessaria)
d <- na.omit(d)

# 1. Sintesi numerica
summary(d$variabile)
sd(d$variabile)
IQR(d$variabile)
skew_moments(d$variabile)          # asimmetria (definita in sez. 1)
eccesso_kurt(d$variabile)          # eccesso di curtosi (normale = 0)

# 2. Grafici
hist(d$variabile, main = "Istogramma di ...", xlab = "...", col = "steelblue")
boxplot(d$variabile, main = "Boxplot di ...", ylab = "...")

# 3. Commento
# La distribuzione è (simmetrica/asimmetrica). La media è X, la mediana Y.
# La variabilità è (alta/bassa) con CV = Z%.
# Eventuali outlier sono (presenti/assenti).
```

### Template: Regressione

```r
# 1. Scatter
plot(dati$x, dati$y, main = "... vs ...", xlab = "...", ylab = "...")

# 2. Correlazione
cor.test(dati$x, dati$y)

# 3. Modello
mod <- lm(y ~ x, data = dati)
summary(mod)

# 4. Previsione
predict(mod, newdata = data.frame(x = valore))

# 5. Commento
# Correlazione (forte/debole, positiva/negativa) con r = X, p = Y.
# Il coefficiente di x indica che per ogni unità di aumento di x, y varia di β̂.
# R² = Z indica che il modello spiega il Z% della variabilità.
# I coefficienti sono (tutti/parzialmente) significativi.
# Verifica: plot(mod) → residui (lineari, omoschedastici, normali)?
# Attenzione: correlazione ≠ causalità!
```

### Template: ANOVA

```r
# 1. Medie
tapply(dati$y, dati$fattore, mean)
with(dati, tapply(y, list(A, B), mean))

# 2. Boxplot
boxplot(y ~ fattore, data = dati)

# 3. Interaction plot
interaction.plot(x.factor = dati$B, trace.factor = dati$A,
                 response = dati$y, fun = mean, type = "b")

# 4. Modello
mod <- aov(y ~ A * B, data = dati)
summary(mod)

# 5. Tukey (se significativo)
TukeyHSD(mod)

# 6. Commento
# L'effetto di A è (significativo/non significativo), p = X.
# L'interazione è (presente/assente), p = Y.
# I gruppi che differiscono sono: ...
```

### Template: IC e Test

```r
# 1. Dati
x <- c(valore1, valore2, ...)

# 2. Test
t.test(x, mu = mu0, alternative = "...", conf.level = 0.95)

# 3. Commento
# IC 95% per μ: [L, U].
# Statistica test: t = X, df = Y, p-value = Z.
# Poiché p-value (</≥) α, (si rifiuta/non si rifiuta) H0.
# Conclusione: ...
```

---

## 6. Errori Comuni da Evitare

| Errore | Correzione |
|---|---|
| Non convertire variabili numeriche in `factor()` per ANOVA | `factor(dose)` |
| Dimenticare `data = ...` in `lm()` e `aov()` | Sempre specificarlo |
| Interpretare $R^2$ alto come "modello buono" senza guardare i residui | Controllare sempre `plot(mod)` |
| Confondere correlazione con causalità | Mai dire "x causa y", dire "x è associato a y" |
| Confondere $\sigma^2$ (popolazione, divide per $N$) con $s^2$ (campione, divide per $n-1$) | $s^2$ è lo stimatore non distorto: `var(x)`; $\sigma^2$ è il parametro, quasi mai noto |
| Non commentare i risultati | L'esame lo richiede esplicitamente |
| p-value < 0.05 → "accetto $H_1$" | Si dice "rifiuto $H_0$" non "accetto $H_1$" |
| p-value > 0.05 → "accetto $H_0$" | Si dice "non si rifiuta $H_0$" |

---

## 7. Strategia di Gestione del Tempo

| Esercizio | Tempo consigliato | Note |
|---|---|---|
| 1: Descrittiva + Regressione | 25 min | Più lungo, usa i template |
| 2: Probabilità | 15 min | Calcoli manuali, R solo per verifica |
| 3: ANOVA | 20 min | Tanti grafici, commenta bene |
| 4: IC e Test | 15 min | Il più rapido, `t.test()` fa tutto |
| Revisione | 15 min | Controlla commenti, errori di copia |

---

## 8. Comandi R da Sapere a Memoria

```r
# Sintesi
summary(x)
mean(x); median(x); sd(x); var(x); IQR(x); quantile(x)
f_cv <- \(v) (sd(v) / mean(v)) * 100; f_cv(x)   # coefficiente di variazione
tapply(y, group, mean)
aggregate(y ~ group, data = dati, FUN = mean)

# Grafici
hist(x); boxplot(x); boxplot(y ~ group)
plot(x, y); plot(density(x))
qqnorm(x); qqline(x)
interaction.plot(x.factor, trace.factor, response, fun = mean)

# Modelli
lm(y ~ x, data = ...)
lm(y ~ x1 + x2, data = ...)          # regressione multipla
aov(y ~ factor1 * factor2, data = ...)
summary(mod); coef(mod); confint(mod); anova(mod)
predict(mod, newdata); fitted(mod); residuals(mod)
summary(mod)$r.squared               # R²
plot(mod)                            # grafici diagnostici residui

# Test
t.test(x, mu = mu0, alternative = "less")
prop.test(x = k, n = n)              # IC/test proporzione
cor.test(x, y)
TukeyHSD(mod)
chisq.test(table)                    # bontà di adattamento / contingenza
shapiro.test(residuals(mod))         # normalità residui
bartlett.test(y ~ group)             # omogeneità varianze

# Probabilità
dbinom(x, size, prob); pbinom(x, size, prob); qbinom(p, size, prob)
dpois(x, lambda); ppois(x, lambda)
dnorm(x, mean, sd); pnorm(z); qnorm(p)
dexp(x, rate); pexp(x, rate)
dt(t, df); pt(t, df); qt(p, df)      # t di Student
pchisq(x, df); qchisq(p, df)         # chi-quadrato
```
---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/Regressione Lineare con R]]
- [[Statistica/ANOVA con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Statistica/Probabilità e Teorema di Bayes]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
