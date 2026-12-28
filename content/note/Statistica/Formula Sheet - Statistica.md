# Statistica — Formula Sheet

Riferimento: Laboratorio R — Statistica (parti 1–11)

---

## 1. Statistica Descrittiva

### Indici di tendenza centrale

| Indice | Formula | R |
|---|---|---|
| Media camp. | $\bar{x} = \frac{1}{n}\sum x_i$ | `mean(x)` |
| Media pop. | $\mu = \frac{1}{N}\sum x_i$ | — |
| Mediana | valore centrale ordinato | `median(x)` |
| Quantili | $q_p$ (es. $Q_1$, $Q_3$) | `quantile(x, p)` |
| Media ponderata | $\bar{x}_w = \frac{\sum w_i x_i}{\sum w_i}$ | `weighted.mean(x, w)` |
| Media geometrica | $\bar{x}_g = \sqrt[n]{\prod x_i}$ (dati positivi) | `prod(x)^(1/length(x))` |
| Media armonica | $\bar{x}_h = \frac{n}{\sum 1/x_i}$ | `1/mean(1/x)` |
| Media condizionata | $\bar{x}$ per sottogruppo | `tapply(y, group, mean)` |

### Indici di variabilità e forma

| Indice | Formula | R |
|---|---|---|
| Varianza camp. | $s^2 = \frac{1}{n-1}\sum(x_i - \bar{x})^2$ | `var(x)` |
| Varianza pop. | $\sigma^2 = \frac{1}{N}\sum(x_i - \mu)^2$ | — |
| Dev. standard | $s = \sqrt{s^2}$ | `sd(x)` |
| Range | $\max(x) - \min(x)$ | `diff(range(x))` |
| IQR | $Q_3 - Q_1$ | `IQR(x)` |
| CV | $\frac{s}{\bar{x}} \cdot 100$ | `f_cv(v)` |
| Gini assoluto | $1 - \sum f_j^2$ (max $1-\tfrac1k$) | `1 - sum(prop.table(table(x))^2)` |
| Gini normalizzato | $\left(1 - \sum f_j^2\right)\frac{k}{k-1}$ (max $1$) | `f_gini(x)` |
| V di Cramer | $\sqrt{\frac{\chi^2}{n\cdot\min(r-1,c-1)}}$ | vedi sez. 10 |
| Skewness | $\frac{1}{n}\sum\left(\frac{x_i - \bar{x}}{s}\right)^3$ | `skew_moments(x)` |
| Kurtosis (eccesso) | $\frac{1}{n}\sum\left(\frac{x_i - \bar{x}}{s}\right)^4 - 3$ | `eccesso_kurt(x)` |

*Nota:* $\bar{x}$, $s^2$, $s$ sono **campionari** (stimano $\mu$, $\sigma^2$, $\sigma$). La varianza campionaria divide per $n-1$ (correzione di Bessel, stimatore non distorto); la varianza di popolazione divide per $N$. In R il coefficiente di variazione si definisce con `f_cv <- \(v) (sd(v) / mean(v)) * 100` e si applica con `f_cv(x)`. Per la versione di popolazione: `f_var_pop <- \(x) var(x)*(length(x)-1)/length(x)`, `f_sd_pop <- \(x) sqrt(f_var_pop(x))`. L'indice di Gini normalizzato (con $k$ modalità, frequenze relative $f_j$) misura l'eterogeneità: 0 = omogeneità totale, 1 = massima eterogeneità. **Kurtosi:** la formula con il $-3$ dà l'**eccesso** (normale = 0); la kurtosi **grezza** (normale = 3) non lo sottrae. ⚠️ `moments` **non è installato** su questa macchina: usa `skew_moments(x)` e `eccesso_kurt(x)`, definite in R base in [[Statistica/Guida Pratica all'Esame di Statistica]] (sez. 1). **Gini:** attenzione alla notazione, l'assoluto ha max $1-1/k$ (0.667 per $k=3$) mentre il normalizzato ha max 1.

---

## 2. Probabilità

| Formula | Nome |
|---|---|
| $P(A \mid B) = \frac{P(A \cap B)}{P(B)}$ | Probabilità condizionata |
| $P(A \cap B) = P(A \mid B) \cdot P(B)$ | Regola della catena |
| $P(A \cup B) = P(A) + P(B) - P(A \cap B)$ | Probabilità unione |
| $P(A \mid B) = \frac{P(B \mid A) \cdot P(A)}{P(B)}$ | Teorema di Bayes |
| $P(B) = P(B \mid A)P(A) + P(B \mid \bar{A})P(\bar{A})$ | Probabilità totale |
| $P(\bar{A}) = 1 - P(A)$ | Complementare |
| $P(A \cap B) = P(A) \cdot P(B)$ | Indipendenza |

### Variabili aleatorie

| Quantità | Discreta | Continua |
|---|---|---|
| Massa/PDF | $P(X = x)$ (`dbinom`, `dpois`) | $f(x)$ (`dnorm`, `dexp`) |
| CDF | $F(x) = P(X \leq x)$ (`pbinom`, `ppois`) | $F(x) = \int_{-\infty}^{x} f(t)\,dt$ (`pnorm`, `pexp`) |
| Quantile | `qbinom`, `qpois` | `qnorm`, `qexp` |
| Valore atteso | $E[X] = \sum_x x \cdot P(X = x)$ | $E[X] = \int x f(x)\,dx$ |
| Varianza | $\mathrm{Var}(X) = E[X^2] - E[X]^2$ | $\mathrm{Var}(X) = E[X^2] - E[X]^2$ |

### Distribuzioni note

| Distribuzione | Valore atteso | Varianza | R |
|---|---|---|---|
| Binomiale $B(n, p)$ | $np$ | $np(1-p)$ | `binom` |
| Poisson $\mathrm{Pois}(\lambda)$ | $\lambda$ | $\lambda$ | `pois` |
| Normale $N(\mu, \sigma^2)$ | $\mu$ | $\sigma^2$ | `norm` |
| Uniforme $U(a, b)$ | $(a+b)/2$ | $(b-a)^2/12$ | `unif` |
| Esponenziale $\mathrm{Exp}(\lambda)$ | $1/\lambda$ | $1/\lambda^2$ | `exp` |
| Chi-quadrato $\chi^2(k)$ | $k$ | $2k$ | `chisq` |
| t di Student $t_k$ | $0$ ($k>1$) | $k/(k-2)$ ($k>2$) | `t` |
| F di Fisher $F_{d1,d2}$ | $d2/(d2-2)$ | — | `f` |

**Approssimazione Binomiale → Poisson:** se $n > 20$ e $p < 0.05$, $X \sim B(n,p) \approx \mathrm{Pois}(\lambda = np)$. Pattern d'esame: $P(X \ge k) = 1 - P(X \le k-1) = 1 - p*(k-1, ...)$ in R.

---

## 3. Correlazione e Regressione

### Covarianza e correlazione

$$\mathrm{Cov}(X,Y) = \frac{1}{n}\sum_{i=1}^{n}(x_i - \bar{x})(y_i - \bar{y})$$

$$\rho_{XY} = \frac{\mathrm{Cov}(X,Y)}{\sigma_X \sigma_Y} \in [-1, +1]$$

```r
cov(x, y)        # covarianza (campionaria)
cor(x, y)        # correlazione di Pearson
cor.test(x, y)   # test H₀: ρ = 0
```

**Attenzione:** correlazione ≠ causalità (variabili confondenti!).

### Modello di regressione lineare

**Modello:** $Y = \alpha + \beta X + \varepsilon$, $\varepsilon \sim N(0, \sigma^2)$

**Stima coefficienti (OLS):**

$$\hat{\beta} = \frac{\sum(x_i - \bar{x})(y_i - \bar{y})}{\sum(x_i - \bar{x})^2} = \frac{\mathrm{Cov}(X,Y)}{\mathrm{Var}(X)}$$

$$\hat{\alpha} = \bar{y} - \hat{\beta}\bar{x}$$

**Scomposizione della devianza e $R^2$:**

$$\mathrm{SST} = \mathrm{SSR} + \mathrm{SSE}, \qquad R^2 = \frac{\mathrm{SSR}}{\mathrm{SST}} = 1 - \frac{\mathrm{SSE}}{\mathrm{SST}}$$

**Test t su $\beta$:** $t = \frac{\hat{\beta}}{\mathrm{SE}(\hat{\beta})} \sim t_{n-2}$

**Test F globale:** $F = \frac{\mathrm{MSR}}{\mathrm{MSE}} = \frac{\mathrm{SSR}/p}{\mathrm{SSE}/(n-p-1)} \sim F_{p,\,n-p-1}$ (nella regressione semplice $F = t^2$)

**Previsione:** $\hat{y}^* = \hat{\alpha} + \hat{\beta} x^*$

**Regressione multipla:** $Y_i = \beta_0 + \beta_1 X_{1i} + \dots + \beta_p X_{pi} + \varepsilon_i$ — $\beta_j$ = variazione media di $Y$ per +1 di $X_j$ **a parità delle altre**.

```r
mod <- lm(y ~ x, data = dati)        # semplice
mod <- lm(y ~ x1 + x2, data = dati)  # multipla
summary(mod)                         # stime, t, p, R², F
predict(mod, newdata, interval = "confidence")
anova(mod)                           # tabella ANOVA del modello
```

**Diagnostica dei residui (assunzioni):** media zero, omoschedasticità, normalità, indipendenza. Verifica con `plot(mod)` (Residuals vs Fitted, Q-Q, Scale-Location, Residuals vs Leverage).

---

## 4. ANOVA

### ANOVA a una via

**Modello:** $Y_{ij} = \mu + \alpha_i + \varepsilon_{ij}$, con $\varepsilon_{ij} \sim \mathcal{N}(0, \sigma^2)$

**Ipotesi:** $H_0: \mu_1 = \dots = \mu_k$ vs $H_1$: almeno una media differisce

**Scomposizione:** $\mathrm{SST} = \mathrm{SSB} + \mathrm{SSW}$

$$\mathrm{SSB} = \sum_{i=1}^{k} n_i(\bar{Y}_i - \bar{Y})^2, \qquad \mathrm{SSW} = \sum_{i=1}^{k}\sum_{j=1}^{n_i}(Y_{ij} - \bar{Y}_i)^2$$

**Statistica F:** $F = \frac{\mathrm{MSB}}{\mathrm{MSW}} = \frac{\mathrm{SSB}/(k-1)}{\mathrm{SSW}/(N-k)} \sim F_{k-1,\,N-k}$

**Tukey HSD:** $\mathrm{HSD} = q_{\alpha}(k, df_E) \sqrt{\frac{\mathrm{MSE}}{n}}$ — confronta tutte le coppie di medie controllando l'errore di I specie. Differenze significative se IC **non include 0**.

### ANOVA a due vie (con interazione)

**Modello:** $Y_{ijk} = \mu + \alpha_i + \beta_j + (\alpha\beta)_{ij} + \varepsilon_{ijk}$

**Scomposizione:** $SS_T = SS_A + SS_B + SS_{AB} + SS_E$

| Fonte | gdl | SS | MS | F |
|---|---|---|---|---|
| Fattore A | $a-1$ | $SS_A$ | $MS_A = SS_A/(a-1)$ | $MS_A / MS_E$ |
| Fattore B | $b-1$ | $SS_B$ | $MS_B = SS_B/(b-1)$ | $MS_B / MS_E$ |
| Interazione | $(a-1)(b-1)$ | $SS_{AB}$ | $MS_{AB} = SS_{AB}/((a-1)(b-1))$ | $MS_{AB} / MS_E$ |
| Residua | $\sum_{i,j}(n_{ij}-1)$ | $SS_E$ | $MS_E$ | — |

**Interazione:** linee **parallele** → nessuna interazione (effetti additivi); linee che **si incrociano** → interazione presente. Se l'interazione è significativa, interpretare gli effetti principali con cautela.

```r
mod <- aov(y ~ gruppo, data = dati)          # una via
mod <- aov(y ~ A * B, data = dati)           # due vie (A + B + A:B)
summary(mod)
TukeyHSD(mod)                                # post-hoc se F significativa
```

**Assunzioni:** normalità (`shapiro.test(residuals(mod))`), omogeneità varianze (`bartlett.test`, `oneway.test`), indipendenza.

**$df$ dell'interazione:** $(r-1)(c-1)$ **solo se il disegno è completo**.

| Disegno | $df$ interazione | Note |
|---|---|---|
| 2×2 completo | 1 | |
| 3×2 completo | 2 | |
| 4×2 completo | 3 | |
| 3×2 con **1 cella vuota** | 1 | perde 1 $df$; la tabella delle medie mostra `NA` in quella cella |
| 4×2 con 2 celle vuote **sullo stesso fattore** | `NA` | interazione non stimabile: `aov()` la omette |
| 4×2 con 2 celle vuote **su fattori diversi** | 1 | il modello resta full-rank sulle celle rimanenti |

⚠️ La regola pratica è: ogni cella vuota fa perdere un $df$ all'interazione, e se le celle mancanti rendono il modello non stimabile l'interazione sparisce dalla tabella. Verificato su `ToothGrowth` (3 dosi × 2 integratori, 10 osservazioni per cella): completa → $df = 2$; togliendo la cella (OJ, 0.5) → $df = 1$ con `NA` nelle medie; togliendo due celle dello stesso integratore → $df = NA$.

**Tukey (HSD):** confronta tutte le coppie di livelli con correzione family-wise $\alpha$. Le coppie con `p adj < 0.05` differiscono davvero. Applicarlo **solo** se un effetto è significativo, e **non** se l'interazione è significativa (in quel caso confrontare le celle: `TukeyHSD(m, "A:B")`).

**Celle vuote ⇒ `NA`:** se una combinazione di fattori non contiene osservazioni, `tapply` restituisce `NA` e il Tukey non può confrontarla. Va dichiarato a parole.

**Disegno sbilanciato:** `aov()` usa i quadrati di **tipo I**, la cui attribuzione fra fattori dipende dall'ordine nella formula. Dichiararlo esplicitamente nella soluzione.

---

## 5. Intervalli di Confidenza

**Per $\mu$ con $\sigma$ noto (Z):**

$$\bar{x} \pm z_{\alpha/2} \cdot \frac{\sigma}{\sqrt{n}}$$

**Per $\mu$ con $\sigma$ ignoto (t):**

$$\bar{x} \pm t_{\alpha/2, n-1} \cdot \frac{s}{\sqrt{n}}$$

**Per la proporzione $p$:**

$$\hat{p} \pm z_{\alpha/2}\sqrt{\frac{\hat{p}(1-\hat{p})}{n}}$$

**Per la varianza $\sigma^2$:**

$$\left[ \frac{(n-1)s^2}{\chi^2_{1-\alpha/2, n-1}},\ \frac{(n-1)s^2}{\chi^2_{\alpha/2, n-1}} \right]$$

**Per la deviazione standard $\sigma$:** radice quadrata dell'IC per $\sigma^2$.

**Per la differenza di medie $\mu_1 - \mu_2$ (varianze uguali, pooled):**

$$(\bar{x}_1 - \bar{x}_2) \pm t_{\alpha/2, n_1+n_2-2} \cdot s_p\sqrt{\frac{1}{n_1} + \frac{1}{n_2}}, \qquad s_p^2 = \frac{(n_1-1)s_1^2 + (n_2-1)s_2^2}{n_1 + n_2 - 2}$$

**Per il rapporto di varianze $\sigma_1^2/\sigma_2^2$:**

$$\left[ \frac{s_1^2/s_2^2}{F_{1-\alpha/2,\,n_1-1,\,n_2-1}},\ \frac{s_1^2/s_2^2}{F_{\alpha/2,\,n_1-1,\,n_2-1}} \right]$$

**Dimensione campionaria per $\mu$ (σ noto):**

$$n = \left(\frac{z_{\alpha/2}\,\sigma}{E}\right)^2$$

```r
t.test(x, conf.level = 0.95)                # IC per μ (σ ignoto)
# manuale σ ignoto: mean(x) + c(-1,1) * qt(0.975, n-1) * sd(x)/sqrt(n)
prop.test(x = k, n = n)                     # IC per la proporzione
# IC varianza: (n-1)*var(x) / qchisq(c(1-a/2, a/2), n-1)
# IC dev std:  sqrt((n-1)*var(x) / qchisq(c(1-a/2, a/2), n-1))
# IC diff medie: t.test(x1, x2, var.equal = TRUE)
# IC rapporto varianze: (var(x1)/var(x2)) * (1/qf(c(1-a/2, a/2), n1-1, n2-1))
```

---

## 6. Test di Ipotesi

### Test su $\mu$ (σ ignoto)

$$t = \frac{\bar{x} - \mu_0}{s / \sqrt{n}} \sim t_{n-1}$$

| $H_1$ | Rifiuto $H_0$ se | p-value |
|---|---|---|
| $\mu \neq \mu_0$ | $\lvert t \rvert > t_{\alpha/2, n-1}$ | $2 \cdot P(T_{n-1} > \lvert t \rvert)$ |
| $\mu < \mu_0$ | $t < -t_{\alpha, n-1}$ | $P(T_{n-1} < t)$ |
| $\mu > \mu_0$ | $t > t_{\alpha, n-1}$ | $P(T_{n-1} > t)$ |

### Test Z (σ noto, $n$ grande)

$$z = \frac{\bar{x} - \mu_0}{\sigma / \sqrt{n}} \sim N(0, 1)$$

### Test Chi-quadrato

**Bontà di adattamento:**

$$\chi^2 = \sum \frac{(O_i - E_i)^2}{E_i}, \qquad H_0:\ \text{le frequenze seguono la distribuzione teorica}$$

**Indipendenza / contingenza:**

$$\chi^2 = \sum_{i,j} \frac{(O_{ij} - E_{ij})^2}{E_{ij}}, \qquad E_{ij} = \frac{R_i \cdot C_j}{N}$$

### Test su due campioni

**Differenza di medie (varianze uguali):**

$$t = \frac{\bar{x}_1 - \bar{x}_2}{s_p\sqrt{\frac{1}{n_1}+\frac{1}{n_2}}} \sim t_{n_1+n_2-2}, \qquad H_0: \mu_1 = \mu_2$$

**Rapporto di varianze (test F):**

$$F = \frac{s_1^2}{s_2^2} \sim F_{n_1-1,\,n_2-1}, \qquad H_0: \sigma_1^2 = \sigma_2^2$$

**Test chi-quadrato per la varianza (un campione):**

$$\chi^2 = \frac{(n-1)s^2}{\sigma_0^2} \sim \chi^2_{n-1}, \qquad H_0: \sigma^2 = \sigma_0^2$$

```r
t.test(x, mu = mu0, alternative = "two.sided")
z <- (mean(x) - mu0) / (sigma / sqrt(n)); 2*(1 - pnorm(abs(z)))
chisq.test(observed)                        # bontà di adattamento
chisq.test(table)                           # indipendenza
t.test(x1, x2, var.equal = TRUE)            # due campioni, varianze uguali
var.test(x1, x2)                            # test F sul rapporto di varianze
# test χ² varianza: chi <- (n-1)*var(x)/sigma0_2; p <- 1 - pchisq(chi, n-1)
```

### Errori di I e II specie e potenza

- **Errore I specie** $\alpha$: rifiutare $H_0$ vera
- **Errore II specie** $\beta$: non rifiutare $H_0$ falsa
- **Potenza**: $1 - \beta$ = probabilità di rifiutare $H_0$ quando è falsa (aumenta con $n$ e con la distanza da $H_0$)

---

## 7. Tavola Valori Critici $t$ ($\alpha = 0.05$)

| df | Bilatero $t_{0.025}$ | Unilatero $t_{0.05}$ |
|---|---|---|
| 1 | 12.706 | 6.314 |
| 5 | 2.571 | 2.015 |
| 9 | 2.262 | 1.833 |
| 10 | 2.228 | 1.812 |
| 20 | 2.086 | 1.725 |
| 30 | 2.042 | 1.697 |
| 60 | 2.000 | 1.671 |
| $\infty$ | 1.960 | 1.645 |

---

## 8. Verifica Assunzioni ANOVA

| Assunzione | Test | R |
|---|---|---|
| Normalità residui | Shapiro-Wilk | `shapiro.test(residuals(mod))` |
| Omogeneità varianze | Bartlett / Brown-Forsythe | `bartlett.test(y ~ group)` / `oneway.test(abs(res-median(res)) ~ group)` |

> ⚠️ `leveneTest` richiede il pacchetto `car`, **non installato** su questa macchina: usa `bartlett.test()` (in `stats`) oppure il test di **Brown-Forsythe** `oneway.test(abs(res - median(res)) ~ group)`, che è il Levene centrato sulla mediana. Attenzione: `oneway.test(res ~ group)` da solo confronta le **medie** dei residui e **non** è un test di Levene.

---

## 9. MLE — le 6 densità degli appelli 2026 (Esercizio 5)

| Appello | Densità | MLE richiesto | Risultato |
|---|---|---|---|
| 22 gen | $\lambda\theta y^{\theta-1}e^{-\lambda y^\theta}$ | $\lambda$ ($\theta$ noto) | $\hat\lambda = \dfrac{n}{\sum y_i^\theta}$ |
| 5 feb | $\dfrac{y}{\theta}e^{-y^2/(2\theta)}$ | $\phi = 1/\theta$ | $\hat\phi = \dfrac{2n}{\sum y_i^2}$ |
| 19 feb, 8 giu | $\dfrac{x^2}{2\lambda^3}e^{-x/\lambda}$ (Gamma, $k=3$) | $\lambda$ | $\hat\lambda = \dfrac{\bar x}{3}$ |
| 25 giu | $e^\alpha e^\beta y^{e^\beta-1}e^{-e^\alpha y^{e^\beta}}$ | $e^\alpha$ ($\beta$ noto) | $\widehat{e^\alpha} = \dfrac{n}{\sum y_i^{e^\beta}}$ |
| 6 lug | $\dfrac{2x}{\theta}e^{-x^2/\theta}$ | $\theta$ | $\hat\theta = \dfrac{\sum x_i^2}{n}$ |
| 10 apr | $2x\,e^{-\theta-xe^{2-\theta}}$ | $\theta$ | $\hat\theta = 2+\log\bar x$ |

**Procedura in 4 righe**

$$\ell(\theta) = \sum\log f(x_i;\theta) \;\longrightarrow\; \ell'(\theta)=0 \;\longrightarrow\; \hat\theta \;\longrightarrow\; \ell''(\theta)<0 \text{ (unico massimo)}$$

| Cosa | Formula | R |
|---|---|---|
| Confronto di due valori | scegli il **maggiore** fra $\ell(\theta_1)$ e $\ell(\theta_2)$ | `ll(3); ll(4)` |
| Verifica numerica | deve coincidere con la formula chiusa | `optimize(ll, c(.1,10), maximum=TRUE)$maximum` |
| Curiosità (invarianza) | $\hat\phi = 1/\hat\theta$ | `1/theta_hat` |

> ⚠️ **Le due Rayleigh non hanno $\pi$**: con $e^{-x^2/2\theta}$ si ha $\hat\theta=\frac{\sum x^2}{2n}$; con $e^{-x^2/\theta}$ si ha $\hat\theta=\frac{\sum x^2}{n}$. Il fattore 2 dipende dall'esponente.
> ⚠️ La densità del **10 aprile** non normalizza: $\int f = 2e^{\theta-4}$, che vale 1 solo per $\theta \approx 3.307$. **Il fattore normalizzante dipende da $\theta$, quindi l'MLE cambia**: $2+\log\bar x$ usando la densità stampata (quella del testo, e la risposta attesa), $1+\log\bar x$ usando la densità davvero normalizzata. Differenza: esattamente 1.

---

## 10. Indici di eterogenità e associazione (sintesi)

| Indice | Domanda a cui risponde | Formula | Lettura |
|---|---|---|---|
| Gini assoluto | quanto sono **eterogenee** le classi di una variabile? | $1-\sum f_j^2$ | 0 = una sola classe; max $1-\frac1k$ = equidistribuzione |
| Gini normalizzato | idem, scala $[0,1]$ | $\left(1-\sum f_j^2\right)\frac{k}{k-1}$ | 1 = equidistribuzione perfetta |
| $V$ di Cramér | quanto sono **associate** due qualitative? | $\sqrt{\frac{\chi^2}{n\min(r-1,c-1)}}$ | 0 = indipendenti; 1 = perfettamente associate |
| $\chi^2$ | test di indipendenza | `chisq.test(tab)` | $p<\alpha$ ⇒ rigetto |

> **Gini e V di Cramér non si confondono**: il Gini descrive **una** distribuzione, il V di Cramér la **relazione fra due**. E un Gini calcolato su classi costruite per quantile vale $\approx 1$ **per costruzione**: non informa.

```r
# le due funzioni da saper scrivere a mano
g_assoluto  <- function(x) 1 - sum(prop.table(table(x))^2)
g_normalizz <- function(x) { f <- prop.table(table(x)); (1 - sum(f^2))*length(f)/(length(f)-1) }
v_cramer    <- function(tab) sqrt(chisq.test(tab, correct = FALSE)$statistic /
                                (sum(tab) * min(nrow(tab)-1, ncol(tab)-1)))
```

---

## 11. Comandi R che devi saper scrivere a mano

| Scopo | Comando |
|---|---|
| Asimmetria / eccesso di curtosi | `skew_moments(x)` / `eccesso_kurt(x)` (vedi Guida, sez. 1) |
| Classi equipopolari | `cut(x, quantile(x, c(0,1/3,2/3,1)), labels=...)` |
| Tabella doppia + relative | `table(a, b)`, `prop.table(tab, 1)`, `prop.table(tab, 2)` |
| Gini assoluto | `1 - sum(prop.table(table(x))^2)` |
| $V$ di Cramér | `v_cramer(tab)` (definito in sez. 10) |
| ANOVA a due vie | `aov(y ~ A * B, data = d)` |
| Tukey | `TukeyHSD(m, "A")` |
| Test Levene / Brown-Forsythe (senza `car`) | `oneway.test(abs(residuals(m) - median(residuals(m))) ~ A, data = d)` |
| Regressione | `lm(y ~ x, data = d)`, `summary(m)`, `plot(m)` |
| Previsione | `predict(m, newdata = data.frame(x = 12))` |
| IC media (σ ignota) | `xbar + c(-1,1)*qt(1-a/2, n-1)*s/sqrt(n)` |
| IC varianza | `c((n-1)*s2/qchisq(1-a/2,n-1), (n-1)*s2/qchisq(a/2,n-1))` |
| IC proporzione | `phat + c(-1,1)*qnorm(1-a/2)*sqrt(phat*(1-phat)/n)` |
| Test media (σ ignota) | `t <- (xbar-mu0)/(s/sqrt(n))`, `pt(t, n-1)` |
| Poisson | `dpois(k, lambda)`, `ppois(k, lambda, lower.tail=FALSE)` |
| Binomiale | `dbinom(k, n, p)`, `pbinom(k, n, p)` |
| MLE numerico | `optimize(ll, c(.1,10), maximum = TRUE)$maximum` |

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/Regressione Lineare con R]]
- [[Statistica/ANOVA con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Statistica/Probabilità e Teorema di Bayes]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
