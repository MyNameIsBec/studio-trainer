# Statistica — Regressione Lineare con R

Riferimento: Laboratorio R — Correlazione e Regressione Lineare

---

## 1. Relazioni tra Variabili

Quando studiamo i dati spesso vogliamo capire come due o più variabili sono collegate tra loro. Ad esempio:

- Le vendite di un negozio dipendono dalla sua dimensione?
- Il consumo di carburante di un'auto dipende dal peso e dalla cilindrata?
- Il prezzo di una casa dipende dalla superficie, dal quartiere e da altri fattori?

In generale ci interessa rispondere a due domande:

1. **C'è una relazione** tra le variabili?
2. **Quanto è forte e in che direzione** è questa relazione?

Due approcci principali:

| Approccio | Cosa fa |
|---|---|
| **Correlazione** | Quantifica intensità e direzione di una relazione *lineare* tra due variabili |
| **Regressione** | Modella la relazione tra una variabile **dipendente** (da prevedere) e una o più variabili **indipendenti** (predittori). Obiettivo: stimare una funzione per fare previsioni e capire l'effetto di ciascun predittore |

### Esempio: peso e consumo di carburante

```r
set.seed(123)

# Dati simulati: peso e consumo di carburante
peso <- seq(1000, 2500, length.out = 50)     # kg
consumo <- 3 + 0.005 * peso + rnorm(50, 0, 0.5)  # litri/100km

plot(peso, consumo, pch = 19, col = "blue",
     main = "Relazione tra Peso e Consumo",
     xlab = "Peso (kg)", ylab = "Consumo (l/100km)")
```

Domande che ci poniamo:

1. C'è una relazione tra peso e consumo?
2. Quanto è forte questa relazione?
3. Possiamo prevedere il consumo dato il peso?
4. Di quanto varia il consumo per ogni kg in più?

---

## 2. Covarianza e Correlazione

La **covarianza** misura la tendenza di due variabili a variare insieme:

$$\mathrm{Cov}(X,Y) = \frac{1}{n}\sum_{i=1}^{n}(x_i - \bar{x})(y_i - \bar{y})$$

La covarianza prende valori tra $-\infty$ e $+\infty$ → **difficile da interpretare** (dipende dalle unità di misura).

Il **coefficiente di correlazione di Pearson** è la versione standardizzata:

$$\rho_{XY} = \frac{\mathrm{Cov}(X,Y)}{\sigma_X \, \sigma_Y} \in [-1, +1]$$

**Interpretazione:**

- $\rho = +1$: correlazione lineare **positiva perfetta**
- $\rho = 0$: **nessuna** correlazione lineare
- $\rho = -1$: correlazione lineare **negativa perfetta**

### Calcolo in R

```r
# Covarianza (versione campionaria → moltiplico per (n-1)/n)
n <- length(peso)
cov_xy <- cov(peso, consumo) * (n-1) / n
cov_xy          # 971.4387 → difficile da interpretare

# Correlazione
cor_xy <- cor(peso, consumo)
round(cor_xy, 4)   # 0.979 → valore standardizzato tra -1 e +1

plot(peso, consumo, pch = 19, col = "blue",
     xlab = "Peso (kg)", ylab = "Consumo (l/100km)")
text(1100, 14, paste("Covarianza =", round(cov_xy, 2)), pos = 4)
text(1100, 13.5, paste("Correlazione =", round(cor_xy, 3)), pos = 4)
```

### Attenzione: Correlazione ≠ Causalità!

- Le vendite di gelati sono **correlate** con gli annegamenti!
- Entrambe le variabili dipendono dalla **TEMPERATURA** (variabile confondente nascosta)
- Una correlazione alta non implica che una variabile causi l'altra

---

## 3. Modello di Regressione Lineare Semplice

Vogliamo modellare la relazione tra:

- $Y$ = variabile **risposta**
- $X$ = variabile **esplicativa**

**Modello:**

$$Y_i = \alpha + \beta X_i + \varepsilon_i$$

dove:

- $\alpha$ (**intercetta**): valore medio di $Y$ quando $X = 0$
- $\beta$ (**coefficiente angolare** o coefficiente di regressione): variazione di $Y$ per un aumento unitario di $X$
- $\varepsilon_i$ (**errore**): parte non spiegata dal modello

**Obiettivo:** stimare $\alpha$ e $\beta$ dai dati osservati.

### Metodo dei Minimi Quadrati (OLS)

Cerchiamo la retta che minimizza la **somma dei quadrati dei residui**:

$$\mathrm{SSE} = \sum_{i=1}^{n}(y_i - \hat{y}_i)^2 = \sum_{i=1}^{n}(y_i - \hat{\alpha} - \hat{\beta}x_i)^2$$

**Formule di stima:**

$$\hat{\beta} = \frac{\sum(x_i - \bar{x})(y_i - \bar{y})}{\sum(x_i - \bar{x})^2} = \frac{\mathrm{Cov}(X,Y)}{\mathrm{Var}(X)}$$

$$\hat{\alpha} = \bar{y} - \hat{\beta}\bar{x}$$

```r
# Esempio manuale: calcolo delle stime
x_bar <- mean(peso)
y_bar <- mean(consumo)

# Beta (coefficiente angolare)
numeratore <- sum((peso - x_bar) * (consumo - y_bar))
denominatore <- sum((peso - x_bar)^2)
beta_hat <- numeratore / denominatore
round(beta_hat, 6)      # 0.004978

# Alpha (intercetta)
alpha_hat <- y_bar - beta_hat * x_bar
round(alpha_hat, 4)     # 3.056

# Equazione della retta stimata
cat("Ŷ =", round(alpha_hat, 4), "+", round(beta_hat, 6), "× X\n")
# Ŷ = 3.056 + 0.004978 × X

# Per ogni kg in più, il consumo aumenta di:
round(beta_hat, 4)      # 0.005

# Un'auto da 1500 kg consuma circa:
round(alpha_hat + beta_hat * 1500, 2)   # 10.52 litri/100km

# Grafico con retta di regressione e residui
plot(peso, consumo, pch = 19, col = "blue",
     main = "Regressione Lineare: Metodo dei Minimi Quadrati",
     xlab = "Peso (kg)", ylab = "Consumo (l/100km)")
abline(a = alpha_hat, b = beta_hat, col = "red", lwd = 2)

indici <- c(5, 15, 25, 35)
for(i in indici) {
  y_pred <- alpha_hat + beta_hat * peso[i]
  segments(peso[i], consumo[i], peso[i], y_pred, col = "darkgreen", lwd = 1.5)
  points(peso[i], y_pred, pch = 4, col = "red", cex = 1.5, lwd = 2)
}

legend("topleft",
       legend = c("Dati osservati", "Retta di regressione", "Residui"),
       col = c("blue", "red", "darkgreen"),
       pch = c(19, NA, NA), lwd = c(NA, 2, 1.5))

text(1200, 13, paste("Ŷ =", round(alpha_hat, 2), "+", round(beta_hat, 4), "X"),
     pos = 4, font = 2, cex = 1.2)
```

---

## 4. La funzione `lm()` in R

R fornisce la funzione `lm()` (linear model) per la regressione:

```r
# Regressione con lm()
modello <- lm(consumo ~ peso)

# Summary completo
summary(modello)
```

**Output:**
```
Call:
lm(formula = consumo ~ peso)

Residuals:
     Min       1Q   Median       3Q      Max
-1.00560 -0.31111 -0.04097  0.33295  1.07983

Coefficients:
             Estimate Std. Error t value Pr(>|t|)
(Intercept) 3.0559999  0.2701954   11.31 3.86e-15 ***
peso        0.0049778  0.0001497   33.25  < 2e-16 ***
---
Signif. codes:  0 '***' 0.001 '**' 0.01 '*' 0.05 '.' 0.1 ' ' 1

Residual standard error: 0.4676 on 48 degrees of freedom
Multiple R-squared:  0.9584, Adjusted R-squared:  0.9575
F-statistic:  1106 on 1 and 48 DF,  p-value: < 2.2e-16
```

```r
# Per vedere solo i coefficienti
summary(modello)$coefficients
```

### Interpretazione dell'output

| Elemento | Significato |
|---|---|
| `(Intercept) Estimate` | $\hat{\alpha}$: consumo medio atteso quando peso = 0 |
| `peso Estimate` | $\hat{\beta}$: per ogni kg in più il consumo aumenta di ~0.005 l/100km |
| `Std. Error` | $SE(\hat{\beta}_j)$: errore standard della stima |
| `t value` | $\hat{\beta}_j / SE(\hat{\beta}_j)$: statistica per il test $H_0: \beta_j = 0$ |
| `Pr(>|t|)` | p-value: se < 0.05 il coefficiente è significativo |
| `Residual standard error` | $\hat{\sigma}$: stima della deviazione standard degli errori |
| `R-squared` | $R^2$: proporzione di variabilità spiegata dal modello |
| `F-statistic` | test F globale: significatività del modello nel suo complesso |

---

## 5. Test t sul Coefficiente di Regressione

Dopo aver stimato il modello $Y_i = \alpha + \beta X_i + \varepsilon_i$, vogliamo verificare se la variabile esplicativa $X$ ha un effetto **significativo** su $Y$.

**Ipotesi:**

$$H_0: \beta = 0 \qquad \text{vs} \qquad H_1: \beta \neq 0$$

Sotto l'ipotesi nulla, la statistica del test segue una distribuzione **t con $n-2$ gradi di libertà**:

$$\frac{\hat{\beta}}{\mathrm{SE}(\hat{\beta})} \sim t_{n-2}$$

- Valori di $t$ piccoli (vicini a 0) sono coerenti con $H_0$
- Valori di $t$ grandi in modulo suggeriscono **evidenza contro $H_0$**
- Il p-value indica la probabilità di osservare un valore così estremo di $t$ sotto $H_0$

```r
# Significatività dei coefficienti
summary_mod <- summary(modello)
p_value_beta <- summary_mod$coefficients[2, 4]

cat("t =", round(summary_mod$coefficients[2, 3], 3), "\n")   # t = 33.252
cat("p-value =", format.pval(p_value_beta, digits = 4), "\n") # p-value = < 2.2e-16

if(p_value_beta < 0.05) {
  cat("→ β è SIGNIFICATIVO (p < 0.05)\n")
  cat("  Il peso ha un effetto significativo sul consumo\n")
} else {
  cat("→ β NON è significativo (p ≥ 0.05)\n")
}
```

---

## 6. Scomposizione della Devianza

La variabilità totale di $Y$ si scompone in:

$$\mathrm{SST} = \mathrm{SSR} + \mathrm{SSE}$$

- **SST** (Total Sum of Squares): devianza totale
- **SSR** (Regression Sum of Squares): devianza spiegata dal modello
- **SSE** (Error Sum of Squares): devianza residua (errore)

Il **coefficiente di determinazione**:

$$R^2 = \frac{\mathrm{SSR}}{\mathrm{SST}} = 1 - \frac{\mathrm{SSE}}{\mathrm{SST}}$$

**Interpretazione:** $R^2$ = quota della variabilità di $Y$ spiegata dal modello.

```r
# Bontà di adattamento del modello
cat("R² =", round(summary_mod$r.squared, 4), "\n")   # R² = 0.9584
cat("→ Il modello spiega il", round(summary_mod$r.squared * 100, 1),
    "% della variabilità\n")                          # → 95.8%

# Calcolo manuale di SST, SSR, SSE
y_pred <- fitted(modello)
residui <- residuals(modello)

SST <- sum((consumo - mean(consumo))^2)   # 252.28
SSR <- sum((y_pred - mean(consumo))^2)    # 241.78
SSE <- sum(residui^2)                     # 10.5

# Verifica: SST = SSR + SSE → 252.28 = 241.78 + 10.5
cat("R² = 1 - SSE/SST =", round(1 - SSE/SST, 4), "\n")   # 0.9584
```

---

## 7. Analisi dei Residui

I residui sono fondamentali per valutare la **validità del modello**. Le assunzioni del modello lineare:

1. **Media zero:** $\mathbb{E}[\varepsilon_i] = 0$
2. **Omoschedasticità:** $\mathrm{Var}(\varepsilon_i) = \sigma^2$ costante per tutti $i$
3. **Normalità:** $\varepsilon_i \sim \mathcal{N}(0, \sigma^2)$
4. **Indipendenza:** i residui non sono correlati tra loro, $\mathrm{Cov}(\varepsilon_i, \varepsilon_j) = 0$ per $i \neq j$

```r
# Grafici diagnostici standard
par(mfrow = c(2, 2))
plot(modello)
par(mfrow = c(1, 1))
```

### Interpretazione dei grafici diagnostici

| Grafico | Cosa verifica | Come leggerlo |
|---|---|---|
| **Residuals vs Fitted** | Linearità e omoschedasticità | Punti distribuiti casualmente; nessuna forma a "imbuto" o curva |
| **Normal Q-Q** | Normalità dei residui | Punti sulla linea diagonale |
| **Scale-Location** | Omoschedasticità | La linea rossa dovrebbe essere piatta |
| **Residuals vs Leverage** | Punti influenti (outliers) | Punti oltre le linee tratteggiate sono problematici |

Dettaglio per l'interpretazione all'esame (la lettura va sempre motivata):

1. **Residuals vs Fitted (linearità e omoschedasticità):** la linea rossa deve essere il più possibile piatta e orizzontale vicino allo zero.
   - *Forma a "U" o a parabola*: la relazione non è lineare → serve una trasformazione (logaritmica o quadratica);
   - *Imbuto* (residui che si aprono verso destra o sinistra): **eteroschedasticità**, la varianza dell'errore non è costante.
2. **Normal Q-Q (normalità degli errori):** i punti devono seguire la linea tratteggiata a 45°.
   - *Punti che si staccano alle estremità (code)*: i residui non sono normali → invalida i p-value dei test $t$ e $F$ se il campione è piccolo.
3. **Scale-Location (omoschedasticità):** usa la radice quadrata dei residui standardizzati.
   - *La linea rossa sale o scende nettamente*: la variabilità degli errori cambia col livello dei valori → violazione dell'omoschedasticità.
4. **Residuals vs Leverage (punti influenti):** cerca punti in alto a destra o in basso a destra, oltre la curva tratteggiata (Distanza di Cook).
   - Quei punti sono **outlier influenti**: sono distanti dalla massa e "piegano" la retta di regressione verso di loro, distorcendo i risultati.

### Esempio: residui che mostrano problemi

```r
set.seed(123)

# Dati con eteroschedasticità + non linearità
n <- 100
x <- seq(0, 10, length.out = n)

# Y è funzione quadratica di x + errore con varianza crescente
y <- 1 + 2 * x - 0.5 * x^2 + rnorm(n, mean = 0, sd = 0.5 + 0.3 * x)

df <- data.frame(x = x, y = y)

# Modello lineare (errato rispetto al meccanismo generatore dei dati)
mod <- lm(y ~ x, data = df)

par(mfrow = c(2, 2))
plot(mod)              # si vedono chiaramente curva e imbuto
par(mfrow = c(1, 1))
```

---

## 8. Previsioni con il Modello

```r
# Previsione per nuovi valori
nuovi_pesi <- data.frame(peso = c(1200, 1500, 1800, 2200))

previsioni <- predict(modello, newdata = nuovi_pesi)
#       1         2         3         4
# 9.029395 10.522744 12.016093 14.007225

# Con intervallo di confidenza
previsioni <- predict(modello, newdata = nuovi_pesi,
                      interval = "confidence", level = 0.95)
#        fit      lwr      upr
# 1  9.029395  8.81706  9.241731
# 2 10.522744 10.36996 10.675528
# 3 12.016093 11.88228 12.149910
# 4 14.007225 13.81742 14.197032

# Grafico
plot(peso, consumo, pch = 19, col = "blue",
     main = "Regressione con Intervalli di Confidenza",
     xlab = "Peso (kg)", ylab = "Consumo (l/100km)")
abline(modello, col = "red", lwd = 2)
points(nuovi_pesi$peso, predict(modello, newdata = nuovi_pesi),
       pch = 17, col = "darkgreen", cex = 1.5)
abline(v = nuovi_pesi$peso, lty = 2)

legend("topleft",
       legend = c("Dati", "Retta", "Previsioni"),
       col = c("blue", "red", "darkgreen"),
       pch = c(19, NA, 17), lwd = c(NA, 2, NA))
```

---

## 9. Test F sulla Regressione (Significatività Globale)

Vogliamo testare se il modello è significativo **nel suo complesso**.

**Ipotesi:**

$$H_0: \beta = 0 \qquad \text{vs} \qquad H_1: \beta \neq 0$$

**Statistica test:**

$$F = \frac{\mathrm{MSR}}{\mathrm{MSE}} = \frac{\mathrm{SSR}/1}{\mathrm{SSE}/(n-2)} \sim F_{1,\,n-2}$$

dove $\mathrm{SSR}$ = somma dei quadrati spiegata dal modello, $\mathrm{SSE}$ = somma dei quadrati dei residui, $n$ = numero di osservazioni.

```r
# Test F sulla regressione
anova_modello <- anova(modello)
print(anova_modello)
```

**Output:**
```
Analysis of Variance Table

Response: consumo
          Df  Sum Sq Mean Sq F value    Pr(>F)
peso       1 241.783 241.783  1105.7 < 2.2e-16 ***
Residuals 48  10.496   0.219
---
Signif. codes:  0 '***' 0.001 '**' 0.01 '*' 0.05 '.' 0.1 ' ' 1
```

```r
F_stat <- anova_modello$`F value`[1]
p_value_F <- anova_modello$`Pr(>F)`[1]

cat("Statistica F =", round(F_stat, 2), "\n")              # 1105.68
cat("P-value =", format.pval(p_value_F, digits = 4), "\n") # < 2.2e-16

if(p_value_F < 0.05) {
  cat("Decisione: RIFIUTO H₀ (p < 0.05)\n")
  cat("Il modello di regressione è SIGNIFICATIVO\n")
} else {
  cat("Decisione: NON RIFIUTO H₀ (p ≥ 0.05)\n")
}
```

**Relazione tra test t e test F:** nella regressione semplice **$F = t^2$**.

```r
t_beta <- summary(modello)$coefficients[2, "t value"]
cat("F =", round(F_stat, 2), "| t² =", round(t_beta^2, 2), "→ F = t² ✓\n")
```

```r
# Calcolo manuale del test F
y_hat <- predict(modello)
residui <- modello$residuals

SST <- sum((consumo - mean(consumo))^2)
SSR <- sum((y_hat - mean(consumo))^2)
SSE <- sum(residui^2)

df_model <- 1                       # un solo predittore
df_resid <- length(consumo) - 2

MSR <- SSR / df_model
MSE <- SSE / df_resid

F_value <- MSR / MSE                # 1105.679
p_value <- 1 - pf(F_value, df_model, df_resid)   # < 2.2e-16
```

---

## 10. Regressione Lineare Multipla

Quando abbiamo **più variabili esplicative**:

$$Y_i = \beta_0 + \beta_1 X_{1i} + \beta_2 X_{2i} + \cdots + \beta_p X_{pi} + \varepsilon_i$$

**Interpretazione di $\beta_j$:** variazione media di $Y$ per un aumento unitario di $X_j$, **mantenendo costanti le altre variabili** (a parità di ...).

### Esempio: vendite di un negozio

```r
set.seed(999)

n <- 100
dimensione <- runif(n, 1000, 6000)   # dimensione negozio (sqft)
pubblicita <- runif(n, 10, 100)      # spesa pubblicitaria (k€)
prezzo <- runif(n, 50, 150)          # prezzo medio (€)

# Le vendite dipendono da tutte e tre
vendite <- 150 + 1.2 * dimensione + 3.5 * pubblicita - 2 * prezzo + rnorm(n, 0, 500)

dati <- data.frame(vendite, dimensione, pubblicita, prezzo)

# Relazioni bivariate
par(mfrow = c(1, 3))
plot(dimensione, vendite, pch = 19, col = "blue", main = "Vendite vs Dimensione")
plot(pubblicita, vendite, pch = 19, col = "red", main = "Vendite vs Pubblicità")
plot(prezzo, vendite, pch = 19, col = "darkgreen", main = "Vendite vs Prezzo")
par(mfrow = c(1, 1))

# Correlazioni con le vendite
cor(vendite, dimensione)   # 0.957
cor(vendite, pubblicita)   # 0.174
cor(vendite, prezzo)       # -0.262
```

### Stima del modello multiplo

```r
# Modello di regressione multipla
modello_multiplo <- lm(vendite ~ dimensione + pubblicita + prezzo, data = dati)

summary(modello_multiplo)
```

**Output:**
```
Coefficients:
             Estimate Std. Error t value Pr(>|t|)
(Intercept)  79.24710  260.90378   0.304  0.76198
dimensione    1.18980    0.03629  32.783  < 2e-16 ***
pubblicita    6.10227    1.87084   3.262  0.00153 **
prezzo       -2.39098    1.78679  -1.338  0.18401
---
Residual standard error: 494.6 on 96 degrees of freedom
Multiple R-squared:  0.9257, Adjusted R-squared:  0.9233
F-statistic: 398.5 on 3 and 96 DF,  p-value: < 2.2e-16
```

```r
coef_mult <- coef(modello_multiplo)
# Ŷ = 79.25 + 1.19 × Dimensione + 6.102 × Pubblicità + (-2.391) × Prezzo
```

**Interpretazione dei coefficienti (a parità delle altre variabili):**

- $\beta_1 = 1.19$ → per ogni sqft in più, le vendite aumentano di 1.19 k€
- $\beta_2 = 6.10$ → per ogni k€ in più di pubblicità, le vendite aumentano di 6.10 k€
- $\beta_3 = -2.39$ → per ogni € in più di prezzo, le vendite diminuiscono di 2.39 k€

```r
# Bontà del modello
summary_mult <- summary(modello_multiplo)
round(summary_mult$r.squared, 4)   # 0.9257 → il modello spiega il 92.6% della variabilità
```

### Test F globale nella regressione multipla

**Ipotesi:**

$$H_0: \beta_1 = \beta_2 = \dots = \beta_p = 0 \quad \text{vs} \quad H_1: \text{almeno uno } \beta_j \neq 0$$

**Statistica test:**

$$F = \frac{\mathrm{MSR}}{\mathrm{MSE}} = \frac{\mathrm{SSR}/p}{\mathrm{SSE}/(n-p-1)} \sim F_{p,\,n-p-1}$$

**Decisione:**

- Se $F > F_{1-\alpha;\, p,\, n-p-1}$ → rifiutiamo $H_0$ (almeno un predittore è utile)
- Altrimenti → non ci sono evidenze sufficienti che il modello spieghi $Y$

```r
# Test F globale usando il modello multiplo
n <- nrow(dati)
p <- length(coef(modello_multiplo)) - 1   # tolgo l'intercetta

SSE <- sum(resid(modello_multiplo)^2)
SSR <- sum((fitted(modello_multiplo) - mean(vendite))^2)

F_global <- (SSR/p) / (SSE/(n-p-1))       # 398.471
p_global <- 1 - pf(F_global, df1 = p, df2 = n-p-1)   # < 2.2e-16
```

### Test t individuali sui coefficienti

Per ciascun coefficiente $\beta_j$ possiamo verificare:

$$H_0: \beta_j = 0 \quad \text{vs} \quad H_1: \beta_j \neq 0$$

Corrisponde alla significatività del contributo "**aggiuntivo**" di una variabile quando tutte le altre sono già nel modello.

$$t_j = \frac{\hat{\beta}_j}{\mathrm{SE}(\hat{\beta}_j)} \sim t_{n-p-1}$$

- Se $|t_j| > t_{1-\alpha/2,\, n-p-1}$ → coefficiente **significativo**
- Altrimenti → il contributo aggiuntivo di $X_j$ non è statisticamente rilevante

```r
# Estraggo t e p-value dai coefficienti
summary_mult <- summary(modello_multiplo)
t_values <- summary_mult$coefficients[, "t value"]
p_values <- summary_mult$coefficients[, "Pr(>|t|)"]

data.frame(Coefficiente = rownames(summary_mult$coefficients),
           t = round(t_values, 3),
           p_value = signif(p_values, 4))
#        Coefficiente      t   p_value
# (Intercept)  (Intercept)  0.304 7.620e-01
# dimensione    dimensione 32.783 6.184e-54
# pubblicita    pubblicita  3.262 1.533e-03
# prezzo            prezzo -1.338 1.840e-01   ← NON significativo
```

**Nota:** nel modello i coefficienti di `dimensione` e `pubblicita` sono significativi (p < 0.05), mentre `prezzo` no (p = 0.184). La correlazione marginale di `prezzo` con le vendite era $-0.26$, ma nel modello multiplo non aggiunge informazione una volta controllate le altre variabili.

### Previsioni e diagnostica nel modello multiplo

```r
# Nuovi dati su cui fare le previsioni
nuovi_dati <- data.frame(
  dimensione = c(2000, 4000, 5000),
  pubblicita = c(20, 50, 80),
  prezzo = c(60, 100, 120)
)

previsioni <- predict(modello_multiplo, newdata = nuovi_dati,
                      interval = "confidence", level = 0.95)
#        fit      lwr      upr
# 1 2437.424 2193.193 2681.655
# 2 4904.443 4795.364 5013.522
# 3 6229.487 6025.800 6433.174

# Grafici diagnostici dei residui (stessa interpretazione della regressione semplice)
par(mfrow = c(2, 2))
plot(modello_multiplo)
par(mfrow = c(1, 1))
```

---

## 11. Esercizio 1: Regressione Semplice

Un ricercatore vuole studiare la relazione tra **ore di studio** (X) e **voto all'esame** (Y) e verificare se esiste una relazione lineare significativa.

**Procedura:** esplorazione dati → correlazione → stima modello → interpretazione coefficienti → test di significatività → previsioni → bontà del modello → diagnostica residui.

```r
# Dati
ore_studio <- c(2, 3, 5, 7, 8, 10, 12, 15, 18, 20)
voto <- c(15, 18, 20, 22, 24, 25, 27, 28, 29, 30)

# 1. Grafico a dispersione
plot(ore_studio, voto, pch = 19, col = "blue",
     main = "Ore di Studio vs Voto",
     xlab = "Ore di studio", ylab = "Voto")

# 2. Correlazione
cor_studio <- cor(ore_studio, voto)          # 0.959

# 3. Regressione lineare semplice
modello_studio <- lm(voto ~ ore_studio)
summary(modello_studio)
# Coefficients:
#             Estimate Std. Error t value Pr(>|t|)
# (Intercept) 16.06744    0.93534  17.178 1.34e-07 ***
# ore_studio   0.77326    0.08068   9.584 1.16e-05 ***
# Multiple R-squared:  0.9199
# F-statistic: 91.86 on 1 and 8 DF,  p-value: 1.165e-05

# 4. Interpretazione dei coefficienti
coef_studio <- coef(modello_studio)
# Ŷ = 16.07 + 0.773 × X
# Ogni ora di studio in più aumenta mediamente il voto di 0.77 punti

# 5. Test t sul coefficiente
t_val <- summary(modello_studio)$coefficients[2, "t value"]   # 9.584
p_val <- summary(modello_studio)$coefficients[2, "Pr(>|t|)"]  # 1.165e-05

# 6. Previsioni per nuove ore di studio
nuove_ore <- data.frame(ore_studio = c(6, 14))
pred_voto <- predict(modello_studio, newdata = nuove_ore, interval = "confidence")
#        fit      lwr      upr
# 1 20.70698 19.38615 22.02781
# 2 26.89302 25.57219 28.21385

# 7. Bontà del modello
r2 <- summary(modello_studio)$r.squared      # 0.92 → 92% della variabilità spiegata

# 8. Diagnostica residui
par(mfrow = c(2, 2))
plot(modello_studio)
par(mfrow = c(1, 1))
```

---

## 12. Esercizio 2: Regressione Multipla

Un ricercatore vuole studiare i fattori che influenzano il **prezzo degli appartamenti**.

**Procedura:** statistiche descrittive → matrice di correlazione → stima modello multiplo → interpretazione coefficienti → test F globale → diagnostica residui → previsione per un nuovo appartamento.

```r
set.seed(123)

# Generazione dati
n <- 80
superficie <- runif(n, 40, 150)
piano <- sample(0:10, n, replace = TRUE)
eta <- runif(n, 0, 50)
distanza_centro <- runif(n, 0.5, 15)

prezzo_appartamento <- 50000 +
  1200 * superficie +
  3000 * piano -
  800 * eta -
  2000 * distanza_centro +
  rnorm(n, 0, 15000)

dati_appartamenti <- data.frame(
  prezzo = prezzo_appartamento,
  superficie = superficie,
  piano = piano,
  eta = eta,
  distanza = distanza_centro
)

# 1. Statistiche descrittive
summary(dati_appartamenti)

# 2. Matrice di correlazione
cor_appart <- cor(dati_appartamenti)
round(cor_appart, 3)
#            prezzo superficie  piano    eta distanza
# prezzo      1.000      0.857  0.117 -0.297   -0.285
# superficie  0.857      1.000 -0.022 -0.002   -0.109
# ...

# 3. Regressione multipla
modello_appart <- lm(prezzo ~ superficie + piano + eta + distanza,
                     data = dati_appartamenti)
summary(modello_appart)
# Coefficients:
#             Estimate Std. Error t value Pr(>|t|)
# (Intercept) 51617.31    8069.77   6.396 1.23e-08 ***
# superficie   1243.81      57.51  21.629  < 2e-16 ***
# piano        2958.64     645.18   4.586 1.78e-05 ***
# eta         -1066.87     129.91  -8.212 4.70e-12 ***
# distanza    -1955.62     408.23  -4.790 8.20e-06 ***
# Multiple R-squared:  0.8884, Adjusted R-squared:  0.8824
# F-statistic: 149.2 on 4 and 75 DF,  p-value: < 2.2e-16

# 4. Interpretazione dei coefficienti
# Superficie: +1244 € per m² (a parità delle altre variabili)
# Piano:      +2959 € per piano
# Età:        -1067 € per anno
# Distanza:   -1956 € per km

# 5. Test F globale
F_appart <- summary(modello_appart)$fstatistic[1]   # 149.21
p_F_appart <- pf(F_appart,
                 summary(modello_appart)$fstatistic[2],
                 summary(modello_appart)$fstatistic[3],
                 lower.tail = FALSE)                # 6.73e-35

# 6. Diagnostica residui
par(mfrow = c(2, 2))
plot(modello_appart)
par(mfrow = c(1, 1))

# 7. Previsione per un nuovo appartamento
nuovo_appartamento <- data.frame(
  superficie = 80, piano = 5, eta = 10, distanza = 3
)
predict(modello_appart, newdata = nuovo_appartamento, interval = "confidence")
#        fit      lwr      upr
# 1 149379.6 142684.5 156074.7
```

---

## 13. Riepilogo e Formule

| Concetto | Formula | Interpretazione |
|---|---|---|
| **Correlazione** | $\rho = \frac{\mathrm{Cov}(X,Y)}{\sigma_X \sigma_Y}$ | Misura la relazione lineare |
| **Regressione semplice** | $Y = \alpha + \beta X + \varepsilon$ | Modella la relazione |
| **β (coefficiente)** | $\hat{\beta} = \frac{\sum(x_i-\bar{x})(y_i-\bar{y})}{\sum(x_i-\bar{x})^2}$ | Coefficiente di regressione |
| **α (intercetta)** | $\hat{\alpha} = \bar{y} - \hat{\beta}\bar{x}$ | Valore medio di $Y$ quando $X = 0$ |
| **R²** | $R^2 = \frac{\mathrm{SSR}}{\mathrm{SST}} = 1 - \frac{\mathrm{SSE}}{\mathrm{SST}}$ | Quota di variabilità spiegata |
| **Test t su β** | $t = \frac{\hat{\beta}}{\mathrm{SE}(\hat{\beta})} \sim t_{n-2}$ | Significatività di $\beta$ |
| **Test F globale** | $F = \frac{\mathrm{MSR}}{\mathrm{MSE}} = \frac{\mathrm{SSR}/p}{\mathrm{SSE}/(n-p-1)} \sim F_{p,\,n-p-1}$ | Significatività globale |

### Interpretazione pratica

**Quando usare la correlazione?**
- Per misurare l'intensità di una relazione
- Non c'è una variabile risposta
- Analisi esplorativa iniziale

**Quando usare la regressione?**
- C'è una chiara variabile risposta (Y)
- Per interpretare l'effetto di X su Y
- Per fare previsioni

**Regressione semplice vs multipla?**
- Semplice: una sola variabile esplicativa
- Multipla: più variabili esplicative
- Multipla **controlla l'effetto** delle altre variabili

**Come valutare un modello?**
1. **Significatività:** test F globale (p < 0.05)
2. **Bontà di adattamento:** R² alto (> 0.7 buono)
3. **Coefficienti:** test t individuali significativi
4. **Diagnostica:** residui normali, omoschedastici, senza pattern

### Tabella Riepilogativa — Comandi R

| Scopo | Comando |
|---|---|
| Scatter plot | `plot(x, y)` |
| Covarianza | `cov(x, y)` |
| Correlazione | `cor(x, y)` |
| Test correlazione | `cor.test(x, y)` |
| Modello lineare | `lm(y ~ x, data = ...)` |
| Modello multiplo | `lm(y ~ x1 + x2, data = ...)` |
| Sommario modello | `summary(mod)` |
| Coefficienti | `coef(mod)` |
| Valori predetti | `fitted(mod)` o `predict(mod)` |
| Residui | `residuals(mod)` |
| Previsione | `predict(mod, newdata)` |
| IC media prevista | `predict(mod, newdata, interval = "confidence")` |
| ANOVA del modello | `anova(mod)` |
| Grafici diagnostici | `plot(mod)` |
| Tabella ANOVA regressione | `anova(mod)` |

---

## 14. Template operativo d'esame — regressione degli appelli 2026

### 14.1 Sequenza di R, identica per tutti gli appelli

Ogni appello chiede **sempre le stesse cinque cose**, nella stessa frase. Ecco lo scheletro:

```r
# 0. pulizia: togli i NA PRIMA di tutto
d <- na.omit(airquality)                  # 22 gen lo chiede esplicitamente

# 1. dispersione
plot(d$x, d$y); abline(lm(d$y ~ d$x), col = "red")

# 2. correlazione
r <- cor(d$x, d$y)                        # segno e intensita'

# 3. modello + coefficienti
m <- lm(y ~ x, data = d)
summary(m)                                # Estimate / SE / t value / Pr(>|t|)

# 4. bonta' globale: R^2 e F-test
summary(m)$r.squared
summary(m)$fstatistic

# 5. residui: 4 grafici + normality test
par(mfrow = c(2,2)); plot(m); par(mfrow = c(1,1))
shapiro.test(residuals(m))

# 6. (se richiesto) previsione
predict(m, newdata = data.frame(x = 12))
```

### 14.2 I 7 esercizi ufficiali con i valori verificati in R

| Appello | Dataset | Modello | $n$ | $\hat\beta_0$ | $\hat\beta_1$ | $t(\hat\beta_1)$ | $p$ | $R^2$ | $r$ | Shapiro $p$ |
|---|---|---|---|---|---|---|---|---|---|---|
| 22 gen | `airquality` | `Ozone ~ Wind` | 111 | 99.041 | **−5.729** | −8.090 | 9.1e-13 | 0.375 | −0.612 | 0.0022 |
| 5 feb | `Pima.tr` | `glu ~ bmi` | 200 | 87.787 | **1.120** | 3.125 | 0.0021 | 0.047 | 0.217 | 0.0043 |
| 19 feb | `Boston` | `medv ~ lstat` | 506 | 34.554 | **−0.950** | −24.53 | 5.1e-88 | 0.544 | −0.738 | 1.8e-19 |
| 10 apr | `LifeCycl.` | `sr ~ dpi` | 50 | 8.568 | **0.00100** | 1.565 | 0.124 | 0.049 | 0.220 | 0.630 |
| 8 giu | `state.x77` | `Life.Exp ~ Illiteracy` | 50 | 72.395 | **−1.296** | −5.043 | 7.0e-06 | 0.346 | −0.589 | 0.0685 |
| 25 giu | `CO2` | `uptake ~ conc` | 84 | 19.500 | **0.0177** | 5.025 | 2.9e-06 | 0.235 | 0.485 | 0.0523 |
| 6 lug | `quakes` | `mag ~ stations` | 1000 | 4.097 | **0.0157** | 51.23 | 1.2e-281 | 0.724 | 0.851 | 0.0001 |

> Nel documento originale la riga è `LifeCycleSavings`: qui è abbreviato a `LifeCycl.` solo per far stare la tabella in una riga di pagina.

```r
# 22 gen
d <- na.omit(airquality); m <- lm(Ozone ~ Wind, d)
# predizione per 12 mph
predict(m, newdata = data.frame(Wind = 12))    # 30.2957  ppb
```

### 14.3 I tre schemi di risposta che si presentano

**Schema 1 — modello significativo, $R^2$ modesto** (5 feb, 8 giu, 25 giu)
La correlazione è **vera e significativa**, ma il modello spiega poca variabilità. Va detto esplicitamente: «la relazione è statisticamente significativa, ma `x` spiega solo il 4.7% della variabilità di `y`: il modello è corretto ma poco utile a fini previsionali».
> 5 feb: $p = 0.0021$ con $R^2 = 0.047$. Questa combinazione è la più frequente all'esame e va commentata con chiarezza.

**Schema 2 — relazione forte e ben spiegata** (19 feb, 6 lug)
> 6 lug: $r = 0.851$, $R^2 = 0.724$ → i residui sono piccoli ma il Shapiro ($p = 0.0001$) rifiuta la normalità: con $n = 1000$ il test è ipersensibile. Dire «formalmente la normalità è rifiutata, ma l'elevata numerosità campionaria rende il test ipersensibile e i residui sono sostanzialmente regolari» è la risposta corretta.

**Schema 3 — modello non significativo** (10 apr)
> 10 apr: $t = 1.565$, $p = 0.124$, $R^2 = 0.049$ → **nessuna evidenza** di relazione lineare fra `dpi` e `sr`. Non scrivere «non c'è relazione»: scrivere «non si rigetta $H_0:\beta_1 = 0$, i dati non forniscono evidenza sufficiente». Con $n = 50$ e Shapiro $p = 0.630$ il modello è ben specificato, semplicemente la relazione è debole.

### 14.4 Cinque avvertenze ricorrenti

1. **`na.omit()` prima di tutto** (22 gen, punto 1 esplicito). Senza, `cor()` restituisce `NA` e `lm()` butta via 42 righe: $n$ passa da 153 a 111 e **tutti** i coefficienti cambiano.
2. **Ordine di regressione.** `lm(Ozone ~ Wind)` scrive $\hat y = \hat\beta_0 + \hat\beta_1 \hat x$: la **risposta** a sinistra. Interpretare $\hat\beta_1$ come «ogni unità in più di $x$, $y$ cambia di $\hat\beta_1$» — nel 22 gen significa che **10 mph in più di vento** fanno calare l'ozono di **57 ppb**.
3. **$p$ del $t$-test e dell'$F$-test coincidono** in regressione semplice con un solo regressore ($F = t^2$). Se divergono, hai sbagliato il modello.
4. **Non leggere $R^2$ come «percento di casi spiegati»**: è la quota di **varianza**. E $R^2 = r^2$ in regressione semplice — verifica veloce della coerenza (0.612² = 0.375 ✓ nel 22 gen).
5. **Il grafico residui–fitted con 4 pannelli** (`plot(m)`) mostra: residui vs fitted, QQ dei residui, scala-location, leverage. Se il quarto pannello segnala punti con **leverage** alta, quei casi influenzano la retta: va detto a parole.

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/ANOVA con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Statistica/Probabilità e Teorema di Bayes]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
