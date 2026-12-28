# Statistica — Intervalli di Confidenza e Test di Ipotesi

---

## 1. Popolazione vs Campione

Quando studiamo un fenomeno statistico distinguiamo tra:

- **Popolazione**: l'insieme completo di tutti gli elementi di interesse. I suoi **parametri** ($\mu$ media, $\sigma^2$ varianza) sono valori fissi ma solitamente **ignoti**;
- **Campione**: un sottoinsieme osservato della popolazione. Le sue **statistiche** ($\bar{X}$ media campionaria, $S^2$ varianza campionaria) sono **variabili aleatorie** che dipendono dal campione estratto.

**Idea chiave:** usiamo le statistiche campionarie per stimare i parametri della popolazione.

```r
set.seed(123)

# POPOLAZIONE (che normalmente non conosciamo)
popolazione <- rnorm(100000, mean = 50, sd = 10)
mu_vero <- mean(popolazione)      # 50.01 (ignota in pratica)
sigma_vero <- sd(popolazione)     # 10

# CAMPIONE (quello che osserviamo)
campione <- sample(popolazione, size = 30)
x_bar <- mean(campione)           # 49.82 → stima di μ
s <- sd(campione)                 # 9.13 → stima di σ
```

---

## 2. Distribuzione della Media Campionaria

**Teorema fondamentale:** se $X_1, \dots, X_n \sim \mathcal{N}(\mu, \sigma^2)$ sono iid, allora:

$$\bar{X} = \frac{1}{n}\sum_{i=1}^n X_i \sim N\left(\mu, \frac{\sigma^2}{n}\right)$$

In altre parole:
- $\mathbb{E}[\bar{X}] = \mu$ (la media campionaria è uno **stimatore corretto**);
- $\mathrm{Var}(\bar{X}) = \sigma^2/n$ (la varianza diminuisce con $n$);
- $\mathrm{SD}(\bar{X}) = \sigma/\sqrt{n}$ = **errore standard**.

```r
set.seed(156)
n <- 20; mu <- 10; sigma2 <- 16; sigma <- sqrt(sigma2)
B <- 10000

# Simuliamo B campioni e calcoliamo B medie campionarie
X_bar <- replicate(B, mean(rnorm(n = n, mean = mu, sd = sigma)))
mean(X_bar)            # ≈ 10 = μ (teorica)
var(X_bar)             # ≈ 0.8 = σ²/n (teorica)
sd(X_bar)              # ≈ 0.89 = σ/√n (errore standard)

hist(X_bar, freq = FALSE, breaks = 50, col = "lightblue", border = "white",
     main = "Distribuzione Campionaria della Media", xlab = expression(bar(X)))
curve(dnorm(x, mean = mu, sd = sigma / sqrt(n)), add = TRUE, col = "red", lwd = 3)
```

**Per $n$ grande (TLC):** anche se $X$ non è normale, $\bar{X} \approx N(\mu, \sigma^2/n)$ quando $n \gtrsim 25$–30.

---

## 3. Varianza Campionaria e Chi-quadrato

La varianza campionaria è:

$$S^2 = \frac{1}{n-1}\sum_{i=1}^n (X_i - \bar{X})^2$$

**Perché $n-1$?** Per avere uno stimatore corretto: $\mathbb{E}[S^2] = \sigma^2$.

**Teorema:** se $X_1, \dots, X_n \sim \mathcal{N}(\mu, \sigma^2)$, allora:

$$V = \frac{(n-1)S^2}{\sigma^2} \sim \chi^2_{n-1}$$

**Proprietà della Chi-quadrato:**
- $\chi^2(k)$ ha media $k$ e varianza $2k$;
- è sempre positiva (deriva da somme di quadrati);
- è asimmetrica a destra; all'aumentare dei gradi di libertà diventa più simmetrica e si sposta a destra.

```r
x <- seq(0, 50, length = 200)
plot(x, dchisq(x, df = 5), type = "l", lwd = 2, col = "blue",
     main = "Densità Chi-quadrato per diversi df", ylab = "Densità", xlab = "x")
lines(x, dchisq(x, df = 10), lwd = 2, col = "red")
lines(x, dchisq(x, df = 19), lwd = 2, col = "darkgreen")
```

---

## 4. Distribuzione campionaria della media con varianza ignota: la $t$

Se $X_i$ è un campione iid da $N(\mu, \sigma^2)$ con $\sigma^2$ **non nota**, la statistica:

$$T = \frac{\bar{X} - \mu}{S / \sqrt{n}}$$

segue una distribuzione **t di Student con $n-1$ gradi di libertà**: $T \sim t_{(n-1)}$.

```r
set.seed(123)
n <- 20; mu <- 10; sigma <- 4; B <- 10000
T_vals <- replicate(B, {
  x <- rnorm(n, mean = mu, sd = sigma)
  (mean(x) - mu) / (sd(x) / sqrt(n))
})
hist(T_vals, breaks = 50, freq = FALSE, col = "lightblue", border = "white",
     main = "Distribuzione della statistica T", xlab = "Valori simulati")
curve(dt(x, df = n - 1), add = TRUE, lwd = 3, col = "red")
```

---

## 5. Riepilogo: Distribuzioni Campionarie Fondamentali

| Statistica | Distribuzione | Condizioni | Note |
|---|---|---|---|
| $\bar{X}$ | $N\left(\mu, \frac{\sigma^2}{n}\right)$ | $X\sim N$ oppure $n>30$ (TLC) | distribuzione esatta se $X\sim N$ |
| $S^2$ | — | — | $E[S^2] = \sigma^2$ |
| $\frac{(n-1)S^2}{\sigma^2}$ | $\chi^2_{(n-1)}$ | $X\sim N$ | usata per stimare la varianza |
| $\frac{\bar{X}-\mu}{\sigma/\sqrt{n}}$ | $N(0,1)$ | $X\sim N$, $\sigma$ nota | rara in pratica |
| $\frac{\bar{X}-\mu}{S/\sqrt{n}}$ | $t_{(n-1)}$ | $X\sim N$, $\sigma$ ignota | molto usata |

---

## 6. Stima Puntuale

Il problema: abbiamo una popolazione con distribuzione nota (es. Normale) ma parametri ignoti ($\mu, \sigma^2$). Usiamo un campione per:

1. **Stima puntuale**: dare un singolo valore (es. $\hat{\mu} = 10.5$);
2. **Stima intervallare**: dare un intervallo (es. $\mu \in [9.8, 11.2]$).

```r
set.seed(123)
popolazione <- rnorm(100000, mean = 100, sd = 15)   # ignota!
campione <- sample(popolazione, size = 30)
mu_hat <- mean(campione)                             # stima puntuale
s <- sd(campione)
ic <- mu_hat + c(-1, 1) * qt(0.975, 29) * s / sqrt(30)   # stima intervallare
```

### Proprietà degli stimatori

1. **Correttezza (non distorsione)**: $\hat{\theta}$ è corretto se $E[\hat{\theta}] = \theta$. La media campionaria è corretta per $\mu$:
   $$E[\bar{X}] = E\left[\frac{1}{n}\sum X_i\right] = \frac{1}{n}\sum E[X_i] = \frac{1}{n}\cdot n\mu = \mu$$
2. **Efficienza**: tra stimatori corretti, è preferibile quello con **varianza minore**.
3. **Consistenza**: lo stimatore converge al valore vero quando $n \to \infty$: $\hat{\theta}_n \xrightarrow{P} \theta$.

### Errore Quadratico Medio (MSE)

$$\mathrm{MSE}(\hat{\theta}) = E[(\hat{\theta} - \theta)^2] = \underbrace{\mathrm{Var}(\hat{\theta})}_{\text{variabilità}} + \underbrace{(E[\hat{\theta}] - \theta)^2}_{\text{bias}^2}$$

L'MSE misura il *trade-off* tra uno stimatore corretto ma poco stabile e uno distorto ma più stabile.

**Esempio (simulazione, $\mu = 5$, $\sigma = 4$, $n = 20$, $B = 10000$):**

| Stimatore | Bias | MSE |
|---|---|---|
| $T_1 = \bar{X}$ | 0.0017 | **0.79 (migliore!)** |
| $T_2 = \text{mediana}$ | 0.0024 | 1.14 |
| $T_3 = X_1$ | 0.0303 | 15.89 |
| $T_4 = (X_1 + X_n)/2$ | 0.0201 | 7.97 |

---

## 7. Massima Verosimiglianza (Cenni)

La funzione di **verosimiglianza** misura quanto i dati osservati siano "compatibili" con un certo valore del parametro: scegliamo il valore che la massimizza.

- **Bernoulli($\pi$):** $\ell(\pi) = (\sum x_i)\log(\pi) + (n - \sum x_i)\log(1-\pi)$, da cui $\hat{\pi} = \bar{X}$;
- **Normale $N(\mu, \sigma^2)$:**
  $$\hat{\mu} = \bar{X}, \qquad \hat{\sigma}^2 = \frac{1}{n}\sum_{i=1}^{n} (X_i - \bar{X})^2$$

In pratica, per distribuzioni note si usano le formule analitiche; l'ottimizzazione numerica (es. `optim()`) serve per modelli complessi.

---

## 8. Intervalli di Confidenza — Il Concetto Fondamentale

Un intervallo di confidenza al livello $(1-\alpha)$ è un intervallo $[L, U]$ tale che:

$$P(L \le \theta \le U) = 1 - \alpha$$

Se ripetessimo l'esperimento 100 volte, circa 95 intervalli (se $\alpha = 0.05$) conterrebbero il vero valore.

**Attenzione:** l'intervallo è la quantità casuale, **non** $\mu$. $\mu$ è un parametro fisso (ma sconosciuto).

---

## 9. IC per la Media con $\sigma^2$ Nota

Se $X_1, \dots, X_n \sim \mathcal{N}(\mu, \sigma^2)$ con $\sigma^2$ nota:

$$\text{IC}_{1-\alpha} = \left[\bar{X} - z_{1-\alpha/2} \frac{\sigma}{\sqrt{n}}, \quad \bar{X} + z_{1-\alpha/2} \frac{\sigma}{\sqrt{n}}\right]$$

dove $z_{1-\alpha/2}$ è il quantile della normale standard.

```r
set.seed(900)
n <- 50; mu_vero <- 3; sigma <- 2; alpha <- 0.05
campione <- rnorm(n, mu_vero, sigma)
x_bar <- mean(campione)

z_crit <- qnorm(1 - alpha/2)          # 1.96
errore <- z_crit * sigma / sqrt(n)    # margine di errore
c(x_bar - errore, x_bar + errore)     # IC al 95%
```

**Interpretazione dei livelli:** aumentando la confidenza (90% → 95% → 99%) l'intervallo si allarga ($z_{0.95}=1.645$, $z_{0.975}=1.96$, $z_{0.995}=2.576$).

---

## 10. IC per la Media con $\sigma^2$ Ignota (il più frequente all'esame)

Nella pratica $\sigma^2$ è quasi sempre ignota: si usa $S$ al posto di $\sigma$ e la distribuzione **t di Student** con $n-1$ gradi di libertà:

$$\text{IC}_{1-\alpha} = \left[\bar{X} - t_{1-\alpha/2,\,n-1} \frac{S}{\sqrt{n}}, \quad \bar{X} + t_{1-\alpha/2,\,n-1} \frac{S}{\sqrt{n}}\right]$$

```r
x <- c(992, 1003, 995, 987, 1001, 998, 990, 996, 1005, 991)
t.test(x, conf.level = 0.95)
```

**Output rilevante:**

```
95 percent confidence interval:
 992.1096 1000.4904
```

**Interpretazione:** siamo confidenti al 95% che l'intervallo $[992.11, 1000.49]$ contenga la vera media $\mu$. Nota: 1000 è dentro l'intervallo.

### Calcolo manuale (per verifica)

```r
n <- length(x)
xbar <- mean(x)
s <- sd(x)
alpha <- 0.05
t_crit <- qt(1 - alpha/2, df = n - 1)
ME <- t_crit * s / sqrt(n)
c(xbar - ME, xbar + ME)
```

### Esempio completo (tempi di reazione)

```r
tempi <- c(245, 250, 238, 255, 242, 260, 248, 252, 244, 258)
n <- length(tempi)          # 10
x_bar <- mean(tempi)        # 249.2 ms
s <- sd(tempi)              # 7.15 ms
SE <- s / sqrt(n)           # 2.26 ms

t_crit <- qt(0.975, df = n - 1)
errore <- t_crit * s / sqrt(n)
c(x_bar - errore, x_bar + errore)   # [244.09, 254.31] ms
```

---

## 11. Confronto: $Z$ vs $t$

Quando $n$ è piccolo, la $t$ ha code più pesanti → IC più ampi (più conservativi).

| Quantile 97.5% | Valore |
|---|---|
| $Z$ | 1.96 |
| $t_{(5)}$ | 2.571 |
| $t_{(10)}$ | 2.228 |
| $t_{(30)}$ | 2.042 |

All'aumentare di $n$, la $t$ converge alla $Z$.

---

## 12. IC per una Proporzione $p$

Se $X \sim \mathrm{Binomiale}(n, p)$, la proporzione stimata dal campione è $\hat{p} = x/n$. Per grandi campioni:

$$\hat{p} \pm z_{\alpha/2} \cdot \sqrt{\frac{\hat{p}(1-\hat{p})}{n}}$$

```r
n <- 500; x <- 230
p_hat <- x / n                       # 0.46
se_p <- sqrt(p_hat * (1 - p_hat) / n)  # 0.0223
z_crit <- qnorm(1 - 0.05/2)
c(p_hat - z_crit * se_p, p_hat + z_crit * se_p)   # [0.416, 0.504]
```

---

## 13. IC per la Varianza

Se $X_1, \dots, X_n \sim \mathcal{N}(\mu, \sigma^2)$, allora $\frac{(n-1)S^2}{\sigma^2} \sim \chi^2_{n-1}$. L'IC al livello $1-\alpha$ per $\sigma^2$ è:

$$\left[\frac{(n-1)S^2}{\chi^2_{1-\alpha/2,\,n-1}}, \quad \frac{(n-1)S^2}{\chi^2_{\alpha/2,\,n-1}}\right]$$

**La Chi-quadrato non è simmetrica!** Il denominatore usa quantili invertiti rispetto all'IC per la media.

```r
set.seed(1200)
n <- 30; sigma2_vero <- 25
campione <- rnorm(n, 100, sqrt(sigma2_vero))
s2 <- var(campione)

alpha <- 0.05
chi_lower <- qchisq(alpha/2, df = n - 1)          # 16.05
chi_upper <- qchisq(1 - alpha/2, df = n - 1)      # 45.72
c((n - 1) * s2 / chi_upper, (n - 1) * s2 / chi_lower)   # IC per σ²
sqrt(c((n - 1) * s2 / chi_upper, (n - 1) * s2 / chi_lower))  # IC per σ
```

---

## 14. Dimensione Campionaria

Per un IC per la media con precisione (margine di errore) $E$:

$$n = \left(\frac{z \cdot \sigma}{E}\right)^2$$

- Dimezzare l'errore richiede **4 volte più** campioni;
- Al 99% serve $z_{0.995}$ al posto di $z_{0.975}$.

```r
sigma <- 8000; E <- 1000
z_95 <- qnorm(0.975)
n_needed <- ceiling((z_95 * sigma / E)^2)   # 246
```

---

## 15. Tabella Riepilogativa — Intervalli di Confidenza

| Parametro | Formula | Distribuzione | Condizioni |
|---|---|---|---|
| $\mu$ (σ nota) | $\bar{X} \pm z_{1-\alpha/2}\frac{\sigma}{\sqrt{n}}$ | $Z \sim N(0,1)$ | $X\sim N$, σ nota |
| $\mu$ (σ ignota) | $\bar{X} \pm t_{1-\alpha/2,\,n-1}\frac{S}{\sqrt{n}}$ | $t(n-1)$ | $X\sim N$, σ ignota |
| $\sigma^2$ | $\left[\frac{(n-1)S^2}{\chi^2_{1-\alpha/2}}, \frac{(n-1)S^2}{\chi^2_{\alpha/2}}\right]$ | $\chi^2(n-1)$ | $X\sim N$ |
| $p$ | $\hat{p} \pm z_{1-\alpha/2}\sqrt{\frac{\hat{p}(1-\hat{p})}{n}}$ | Approssimata $N(0,1)$ | $n$ grande |
| $\mu_1 - \mu_2$ (var. uguali) | $(\bar{X}_1 - \bar{X}_2) \pm t_{1-\alpha/2,\,n_1+n_2-2}\, s_p\sqrt{\frac{1}{n_1}+\frac{1}{n_2}}$ | $t(n_1+n_2-2)$ | varianze uguali |
| $\sigma_1^2/\sigma_2^2$ | $\left[\frac{S_1^2/S_2^2}{F_{1-\alpha/2}}, \frac{S_1^2/S_2^2}{F_{\alpha/2}}\right]$ | $F(n_1-1, n_2-1)$ | due campioni normali |

---

## 16. Verifica di Ipotesi — Concetti Base

Un test di ipotesi è una procedura per decidere se i dati forniscono evidenza sufficiente contro un'affermazione di base.

**Elementi fondamentali:**
1. **Ipotesi nulla ($H_0$):** l'affermazione di base, lo "status quo". Es. $H_0: \mu = 100$ (il processo è a norma);
2. **Ipotesi alternativa ($H_1$):** l'affermazione che si considera in alternativa. Es. $H_1: \mu \neq 100$ (il processo è cambiato);
3. **Statistica test:** una funzione dei dati che misura la "distanza" da $H_0$. Es. $Z = \frac{\bar{X} - \mu_0}{\sigma/\sqrt{n}}$;
4. **Livello di significatività ($\alpha$):** probabilità massima di commettere un errore di I tipo (di solito 0.05);
5. **Regione di rifiuto:** l'insieme dei valori della statistica test che portano a rifiutare $H_0$. Per un test bilaterale: $|Z| > z_{1-\alpha/2}$.

### Errori di I e II specie

| | $H_0$ vera | $H_1$ vera |
|---|---|---|
| **Non rifiuto $H_0$** | decisione corretta | **Errore II** ($\beta$) |
| **Rifiuto $H_0$** | **Errore I** ($\alpha$) | decisione corretta |

- **Errore di I specie ($\alpha$):** rifiutare $H_0$ quando è vera (falso positivo). Fissato dal ricercatore;
- **Errore di II specie ($\beta$):** non rifiutare $H_0$ quando è falsa (falso negativo). Dipende da: distanza tra la vera $\mu$ e $\mu_0$, dimensione campionaria $n$, deviazione standard $\sigma$;
- **Potenza del test ($1-\beta$):** probabilità di rifiutare $H_0$ quando è falsa.

---

## 17. La Distribuzione di Riferimento

La distribuzione di riferimento dice come si comporta la statistica test **quando $H_0$ è vera**. Es. se il processo è a norma ($\mu = 100$), la statistica $Z = (\bar{X} - 100)/(\sigma/\sqrt{n})$ si comporta come una $N(0,1)$.

A cosa serve: (1) stabilire le soglie (valore critico); (2) calcolare il p-value; (3) costruire intervalli di confidenza.

### Tipi di test

- **Bilaterale:** $H_0: \theta = \theta_0$ vs $H_1: \theta \neq \theta_0$;
- **Unilaterale destro:** $H_0: \theta = \theta_0$ vs $H_1: \theta > \theta_0$;
- **Unilaterale sinistro:** $H_0: \theta = \theta_0$ vs $H_1: \theta < \theta_0$.

### Metodi di valutazione

**1. Valore critico** (confronto della statistica test osservata con i quantili della distribuzione di riferimento):
- Bilaterale: rifiuto se $\text{TS} < q_{\alpha/2}$ oppure $\text{TS} > q_{1-\alpha/2}$;
- Unilaterale destro: rifiuto se $\text{TS} > q_{1-\alpha}$;
- Unilaterale sinistro: rifiuto se $\text{TS} < q_{\alpha}$.

**2. P-value** — probabilità, sotto $H_0$, di osservare un valore della statistica test uguale o più estremo di quello osservato:
- Bilaterale: $p\text{-value} = 2 \cdot P(\text{TS} > |\text{TS}_{\text{osservato}}|)$;
- Unilaterale destro: $p\text{-value} = P(\text{TS} > \text{TS}_{\text{osservato}})$;
- Unilaterale sinistro: $p\text{-value} = P(\text{TS} < \text{TS}_{\text{osservato}})$.

**Regola di decisione:** rifiutiamo $H_0$ se $p\text{-value} < \alpha$.

**3. Intervallo di confidenza** (solo per test bilaterale): se il valore ipotizzato $\mu_0$ **non** è contenuto nell'IC, rifiutiamo $H_0$.

### Distribuzioni di riferimento principali

| Distribuzione | Statistica test | Condizioni | Esempio |
|---|---|---|---|
| $N(0,1)$ | $(\bar{X}-\mu_0)/(\sigma/\sqrt{n})$ | normale o $n$ grande (CLT), varianza nota | test sulla media con σ² nota |
| $t_{n-1}$ | $(\bar{X}-\mu_0)/(S/\sqrt{n})$ | normale, varianza sconosciuta | test sulla media con σ² ignota |
| $\chi^2_{n-1}$ | $(n-1)S^2/\sigma^2$ | campione da normale | test sulla varianza |
| $F_{d_1,d_2}$ | $S_1^2/S_2^2$ | confronto di due varianze indipendenti | confronto varianze di due campioni |
| $\chi^2_{(r-1)(c-1)}$ | $\sum_{i,j}\frac{(O_{ij}-E_{ij})^2}{E_{ij}}$ | tabelle di contingenza, frequenze attese ≥ 5 | test di indipendenza |

---

## 18. Test sulla Media con Varianza Nota ($Z$)

La statistica test:

$$Z = \frac{\bar{X} - \mu_0}{\sigma / \sqrt{n}}$$

Per un test bilaterale ($H_0: \mu = \mu_0$ vs $H_1: \mu \neq \mu_0$) con livello $\alpha$: regione critica $|Z| > z_{1-\alpha/2}$, p-value $= 2 \cdot P(Z > |Z_{\text{osservato}}|)$.

### Esempio Microchip

Misuriamo $n = 25$ resistenze di microchip con $\sigma = 4\,\Omega$ nota e media campionaria $\bar{X} = 102.1\,\Omega$. $H_0: \mu = 100$ vs $H_1: \mu \neq 100$, $\alpha = 0.05$.

```r
n <- 25; x_bar <- 102.1; sigma <- 4; mu0 <- 100; alpha <- 0.05
Z_obs <- (x_bar - mu0) / (sigma / sqrt(n))     # 2.625

# METODO 1: VALORE CRITICO
z_crit <- qnorm(1 - alpha/2)                   # 1.96
abs(Z_obs) > z_crit                            # TRUE → RIFIUTO H₀

# METODO 2: P-VALUE
p_value <- 2 * (1 - pnorm(abs(Z_obs)))         # 0.0087 < 0.05 → RIFIUTO H₀
```

**Conclusione:** con $\alpha = 0.05$ i dati forniscono evidenza che la resistenza media è DIVERSA da 100 Ω: il cambiamento del fornitore ha probabilmente influenzato il processo.

### Test unilaterale destro

$H_0: \mu = 100$ vs $H_1: \mu > 100$:

```r
z_crit_uni <- qnorm(1 - alpha)        # 1.645
Z_obs > z_crit_uni                    # 2.625 > 1.645 → RIFIUTO H₀
p_value_uni <- 1 - pnorm(Z_obs)       # 0.0043 < 0.05 → RIFIUTO H₀
```

---

## 19. Test sulla Media con Varianza Ignota ($t$)

Nella pratica $\sigma^2$ è quasi sempre ignota: si sostituisce $\sigma$ con $S$:

$$T = \frac{\bar{X} - \mu_0}{S / \sqrt{n}} \sim t_{n-1} \text{ sotto } H_0$$

La $t$ ha code più pesanti della Normale standard: valori critici più grandi, test più conservativo (soprattutto per campioni piccoli).

### Esempio Batterie

Un'azienda dichiara una durata media di 50 ore. Campione di $n = 20$ batterie con $\bar{X} = 48.5$ ore, $S = 3.2$ ore. $H_0: \mu = 50$ vs $H_1: \mu \neq 50$, $\alpha = 0.05$.

```r
n <- 20; x_bar <- 48.5; s <- 3.2; mu0 <- 50; alpha <- 0.05
T_obs <- (x_bar - mu0) / (s / sqrt(n))    # -2.096
df <- n - 1                               # 19

# METODO 1: VALORE CRITICO
t_crit <- qt(1 - alpha/2, df)             # 2.093
abs(T_obs) > t_crit                       # TRUE → RIFIUTO H₀

# METODO 2: P-VALUE
p_value <- 2 * pt(abs(T_obs), df, lower.tail = FALSE)   # 0.0497 < 0.05 → RIFIUTO H₀
```

**Conclusione:** c'è evidenza significativa ($\alpha=0.05$) che la durata media delle batterie sia DIVERSA da 50 ore.

### Uso della funzione `t.test()`

```r
set.seed(456)
dati_batterie <- rnorm(20, mean = 48.5, sd = 3.2)

test_bil <- t.test(dati_batterie, mu = 50, alternative = "two.sided")
test_destro <- t.test(dati_batterie, mu = 50, alternative = "greater")
test_sinistro <- t.test(dati_batterie, mu = 50, alternative = "less")
```

### Esempio Tipo Esame — Test Unilaterale (durata batterie < 1000)

$$H_0: \mu = 1000 \quad \text{vs} \quad H_1: \mu < 1000$$

```r
x <- c(992, 1003, 995, 987, 1001, 998, 990, 996, 1005, 991)
t.test(x, mu = 1000, alternative = "less", conf.level = 0.95)
```

**Output:**

```
        One Sample t-test
data:  x
t = -1.7152, df = 9, p-value = 0.06018
alternative hypothesis: true mean is less than 1000
95 percent confidence interval:
     -Inf 1000.09
sample estimates:
mean of x
   995.8
```

| Elemento | Valore | Significato |
|---|---|---|
| $\bar{x}$ | 995.8 | Media campionaria |
| $t$ | −1.7152 | Statistica test |
| df | 9 | Gradi di libertà ($n - 1$) |
| p-value | 0.0602 | Probabilità sotto $H_0$ |
| IC 95% | (−∞, 1000.09] | Intervallo unilatero |

**Conclusione:** p-value = 0.060 > 0.05 → **non si rifiuta $H_0$**. I dati non forniscono evidenza sufficiente per affermare che la durata media sia inferiore a 1000 ore.

### Calcolo Manuale della Statistica Test

```r
xbar <- mean(x)           # 995.8
mu0 <- 1000
s <- sd(x)                # 7.74
n <- length(x)            # 10

t_stat <- (xbar - mu0) / (s / sqrt(n))    # -1.7152

p_val <- pt(t_stat, df = n - 1)           # 0.06018 (unilatero sinistro)

t_crit <- qt(0.05, df = n - 1)            # -1.833
t_stat < t_crit                           # FALSE → non rifiuto
```

---

## 20. Test Bilatero vs Unilatero

| Tipo | Ipotesi $H_1$ | `alternative` in R | p-value | Regione rifiuto |
|---|---|---|---|---|
| Bilatero | $\mu \neq \mu_0$ | `"two.sided"` (default) | $2 \times P(T > |t|)$ | $|t| > t_{\alpha/2}$ |
| Unilatero sinistro | $\mu < \mu_0$ | `"less"` | $P(T < t)$ | $t < -t_{\alpha}$ |
| Unilatero destro | $\mu > \mu_0$ | `"greater"` | $P(T > t)$ | $t > t_{\alpha}$ |

### Riassunto Visivo

```
Regioni di rifiuto per test bilatero α = 0.05

    Rifiuto H0    |   Non rifiuto H0   |    Rifiuto H0
   <--------------|--------------------|-------------->
   -2.262         0                  2.262          t
```

Per test unilaterale sinistro ($H_1: \mu < 1000$):

```
     Rifiuto H0   |   Non rifiuto H0
   <--------------|-------------------->
   -1.833         0                    t
```

---

## 21. Errori, Potenza e Dimensione Campionaria

### Simulazione: verifica del livello $\alpha$

Quando $H_0$ è vera, un test con livello $\alpha$ dovrebbe rifiutarla con probabilità $\approx \alpha$.

```r
set.seed(789)
n <- 30; mu_vero <- 100; sigma <- 15; mu0 <- 100; alpha <- 0.05; B <- 10000
rifiuti <- replicate(B, t.test(rnorm(n, mu_vero, sigma), mu = mu0)$p.value < alpha)
mean(rifiuti)      # ≈ 0.0495 → test correttamente calibrato
```

### Simulazione: potenza del test

Quando $H_1$ è vera, la proporzione di rifiuti stima la potenza:

```r
set.seed(789)
mu_vero <- 105     # H1 vera (μ ≠ 100)
rifiuti_H1 <- replicate(B, t.test(rnorm(n, mu_vero, sigma), mu = mu0)$p.value < alpha)
potenza <- mean(rifiuti_H1)    # ≈ 0.4242
1 - potenza                    # β (errore II specie) ≈ 0.5758
```

### Dimensione campionaria per potenza desiderata

Per un test bilaterale sulla media (σ nota):

$$n \approx \left( \frac{z_{1-\alpha/2} + z_{1-\beta}}{\Delta / \sigma} \right)^2$$

dove $\Delta$ è la differenza minima rilevabile, $\alpha$ il livello di significatività, $1-\beta$ la potenza.

```r
calcola_n <- function(alpha, beta, delta, sigma) {
  n <- ((qnorm(1 - alpha/2) + qnorm(1 - beta)) / (delta / sigma))^2
  return(ceiling(n))
}
# Esempio: Δ = 5, σ = 10, α = 0.05, potenza 80% (β = 0.2)
calcola_n(0.05, 0.2, 5, 10)    # 32
```

---

## 22. Test su Due Campioni (confronto di medie)

Si confrontano le medie di **due campioni indipendenti**: $H_0: \mu_1 = \mu_2$ vs $H_1: \mu_1 \neq \mu_2$ (o unilaterale).

### Varianze uguali (varianza pooled)

Se si assume $\sigma_1^2 = \sigma_2^2$, si stima la varianza comune con la **varianza pooled**:

$$s_p^2 = \frac{(n_1 - 1)s_1^2 + (n_2 - 1)s_2^2}{n_1 + n_2 - 2}$$

La statistica test segue una $t$ con $n_1 + n_2 - 2$ gradi di libertà:

$$t = \frac{\bar{X}_1 - \bar{X}_2}{s_p \sqrt{\frac{1}{n_1} + \frac{1}{n_2}}}$$

**IC al $(1-\alpha)$ per la differenza $\mu_1 - \mu_2$:**

$$(\bar{X}_1 - \bar{X}_2) \pm t_{1-\alpha/2,\, n_1+n_2-2} \cdot s_p\sqrt{\frac{1}{n_1} + \frac{1}{n_2}}$$

In R il test completo (IC + p-value) è `t.test()` con `var.equal = TRUE`:

```r
t.test(x1, x2, var.equal = TRUE)   # test bilaterale, varianze uguali

# Equivalente a mano
n1 <- length(x1); n2 <- length(x2)
se_p <- sqrt((((n1 - 1) * var(x1) + (n2 - 1) * var(x2)) / (n1 + n2 - 2)) * (1/n1 + 1/n2))
t_oss <- (mean(x1) - mean(x2)) / se_p
ifelse(abs(t_oss) > qt(1 - alpha/2, n1 + n2 - 2), "Rifiuto H0", "Non rifiuto H0")

ic_diff <- (mean(x1) - mean(x2)) + qt(c(alpha/2, 1 - alpha/2), n1 + n2 - 2) * se_p
```

**Regola di decisione via IC:** se $0$ **non** è contenuto nell'IC per $\mu_1 - \mu_2$, si rifiuta $H_0$ (le medie differiscono).

### Varianze diverse (Welch)

Se le varianze non sono uguali, `t.test(x1, x2)` senza `var.equal` usa la correzione di Welch (df approssimati). Il test manuale condf della pastebin non si applica; conviene usare la funzione di R.

---

## 23. Rapporto di Varianze (Test F)

### IC per $\sigma_1^2 / \sigma_2^2$

Con due campioni indipendenti da popolazioni normali:

$$\frac{S_1^2/S_2^2}{F_{1-\alpha/2,\, n_1-1,\, n_2-1}} \;\le\; \frac{\sigma_1^2}{\sigma_2^2} \;\le\; \frac{S_1^2/S_2^2}{F_{\alpha/2,\, n_1-1,\, n_2-1}}$$

```r
ic_f <- (s2_1 / s2_2) * (1 / qf(c(1 - alpha/2, alpha/2), n1 - 1, n2 - 1))
```

### Test $H_0: \sigma_1^2 = \sigma_2^2$ vs $H_1: \sigma_1^2 \neq \sigma_2^2$

La statistica test è il rapporto delle varianze campionarie:

$$F = \frac{S_1^2}{S_2^2} \;\sim\; F_{n_1-1,\, n_2-1} \text{ sotto } H_0$$

```r
f_calc <- var(x1) / var(x2)
c_inf <- qf(alpha/2,     n1 - 1, n2 - 1)
c_sup <- qf(1 - alpha/2, n1 - 1, n2 - 1)
ifelse(f_calc < c_inf | f_calc > c_sup, "Rifiuto H0", "Non rifiuto H0")

# Test unilaterali
ifelse(f_calc < qf(alpha,     n1 - 1, n2 - 1), "Rifiuto H0", "Non rifiuto H0")  # coda sx
ifelse(f_calc > qf(1 - alpha, n1 - 1, n2 - 1), "Rifiuto H0", "Non rifiuto H0")  # coda dx
```

In R esiste `var.test(x1, x2)`. **La $F$ non è simmetrica:** i quantili si scambiano nei due lati.

---

## 24. Test Chi-Quadrato per la Varianza (un campione)

Per un campione da popolazione normale, test $H_0: \sigma^2 = \sigma_0^2$:

$$\chi^2 = \frac{(n-1)S^2}{\sigma_0^2} \;\sim\; \chi^2_{n-1} \text{ sotto } H_0$$

```r
chi_stat <- (n - 1) * var(x) / sigma0_2

# Unilaterale sinistro: H1: σ² < σ0²
ifelse(chi_stat < qchisq(alpha, n - 1), "RIGETTO H0", "NON RIGETTO H0")
# Unilaterale destro: H1: σ² > σ0²
ifelse(chi_stat > qchisq(1 - alpha, n - 1), "RIGETTO H0", "NON RIGETTO H0")
# Bilaterale
ifelse(chi_stat < qchisq(alpha/2, n - 1) | chi_stat > qchisq(1 - alpha/2, n - 1),
       "RIGETTO H0", "NON RIGETTO H0")
```

**IC per la deviazione standard:** è la radice quadrata dell'IC per la varianza (sez. 13):

```r
ic_sd <- sqrt((n - 1) * var(x) / qchisq(c(1 - alpha/2, alpha/2), n - 1))
```

---

## 25. Test Chi-Quadrato di Bontà di Adattamento

Il test $\chi^2$ di Pearson verifica se i dati osservati seguono una distribuzione teorica.

$$X^2 = \sum_{i=1}^{k} \frac{(O_i - E_i)^2}{E_i} \;\sim\; \chi^2_{\,k-1} \text{ sotto } H_0$$

- $O_i$ = frequenze osservate nella categoria $i$;
- $E_i$ = frequenze attese sotto $H_0$;
- $k$ = numero di categorie; gradi di libertà $\text{df} = k - 1$.

- $H_0$: i dati seguono la distribuzione teorica;
- $H_1$: i dati non la seguono.

**Nota:** $X^2 \ge 0$, quindi la regione critica è **solo nella coda destra**: $X^2 > \chi^2_{1-\alpha,\,df}$. Valori grandi indicano forte discrepanza tra osservati e attesi; valori piccoli sono coerenti con $H_0$.

### Esempio: È un dado equilibrato?

Lanciamo un dado 60 volte: osservati = c(8, 10, 9, 12, 11, 10).

```r
freq_osservate <- c(8, 10, 9, 12, 11, 10)
n <- sum(freq_osservate); k <- length(freq_osservate)
prob_attese <- rep(1/k, k)
freq_attese <- n * prob_attese          # tutte 10

chi2_obs <- sum((freq_osservate - freq_attese)^2 / freq_attese)   # 1
df <- k - 1                             # 5

chi2_crit <- qchisq(1 - 0.05, df)       # 11.07
chi2_obs > chi2_crit                    # FALSE → NON RIFIUTO H₀

p_value_chi2 <- 1 - pchisq(chi2_obs, df)   # 0.9626 ≥ 0.05 → NON RIFIUTO H₀
```

Il dado è compatibile con l'ipotesi di equilibrio.

---

## 26. Test Chi-Quadrato per Tabelle di Contingenza

Verifica se due variabili categoriali sono **indipendenti**.

$$X^2 = \sum_{i=1}^{r} \sum_{j=1}^{c} \frac{(O_{ij} - E_{ij})^2}{E_{ij}} \;\sim\; \chi^2_{(r-1)(c-1)}$$

con $E_{ij} = \frac{(\text{totale riga } i)(\text{totale colonna } j)}{n}$ (frequenze attese sotto indipendenza).

- $H_0$: le due variabili sono indipendenti;
- $H_1$: le due variabili non sono indipendenti.

### Esempio: Genere vs Colore preferito

```r
tabella_oss <- matrix(c(10, 5, 15,
                        5, 15, 10), nrow = 2, byrow = TRUE)
rownames(tabella_oss) <- c("Maschio", "Femmina")
colnames(tabella_oss) <- c("Rosso", "Verde", "Blu")

n <- sum(tabella_oss)                       # 60
tot_righe <- rowSums(tabella_oss)
tot_colonne <- colSums(tabella_oss)
tabella_att <- outer(tot_righe, tot_colonne) / n   # frequenze attese

chi2_ind_obs <- sum((tabella_oss - tabella_att)^2 / tabella_att)   # 7.667
df_ind <- (2-1) * (3-1)                     # 2
1 - pchisq(chi2_ind_obs, df_ind)            # p-value = 0.0216 < 0.05 → RIFIUTO H₀

chisq.test(tabella_oss)                     # funzione di R, stesso risultato
```

---

## 27. Errori Comuni

- **Confondere p-value con probabilità di $H_0$.** Il p-value è $P(\text{dati} \mid H_0)$, non $P(H_0 \mid \text{dati})$.
- **"Accettare $H_0$".** Si dice "non si rifiuta $H_0$". La mancata evidenza contro $H_0$ non è prova a favore.
- **Test unilaterale vs bilaterale.** Se il problema chiede "verificare se è inferiore", il test è unilaterale. Se chiede "verificare se è diverso", è bilaterale.
- **Dimenticare che l'IC è casuale.** L'intervallo è la quantità casuale, non $\mu$.
- **Confondere $S^2$ con $\sigma^2$.** $S^2$ divide per $n-1$ ed è una stima; $\sigma^2$ è il parametro della popolazione.
- **IC per la varianza con quantili invertiti.** La chi-quadrato non è simmetrica: al denominatore si usano $\chi^2_{1-\alpha/2}$ (limite inferiore) e $\chi^2_{\alpha/2}$ (limite superiore).
- **Regione critica del chi-quadrato solo a destra.** Valori piccoli di $X^2$ non sono mai evidenza contro $H_0$.
- **La $F$ non è simmetrica.** Nei test sul rapporto di varianze i quantili critici destro e sinistro si calcolano separatamente con `qf()`; l'IC usa $F_{1-\alpha/2}$ al denominatore del limite inferiore.
- **`t.test()` senza `var.equal` usa Welch.** Se l'esercizio chiede varianze uguali, vanno passate `var.equal = TRUE` (o calcolare $s_p^2$ a mano).

---

## 28. Tabella Riepilogativa — Comandi R

| Scopo | Comando |
|---|---|
| IC + test bilatero media | `t.test(x, mu = mu0)` |
| IC + test unilatero | `t.test(x, mu = mu0, alternative = "less"/"greater")` |
| Solo IC | `t.test(x, conf.level = 0.99)` |
| Quantile normale | `qnorm(1 - alpha/2)` |
| Quantile t | `qt(1 - alpha/2, df = n - 1)` |
| Quantile chi-quadrato | `qchisq(alpha/2, df)`, `qchisq(1 - alpha/2, df)` |
| p-value da Z (bilatero) | `2 * (1 - pnorm(abs(Z_obs)))` |
| p-value da t (bilatero) | `2 * pt(abs(T_obs), df, lower.tail = FALSE)` |
| p-value da t (unilatero) | `pt(T_obs, df)` / `pt(T_obs, df, lower.tail = FALSE)` |
| p-value chi-quadrato | `1 - pchisq(chi2_obs, df)` |
| Test indipendenza | `chisq.test(tabella)` |
| Test due campioni (var. uguali) | `t.test(x1, x2, var.equal = TRUE)` |
| Test due campioni (Welch) | `t.test(x1, x2)` |
| Test rapporto varianze | `var.test(x1, x2)` |
| Quantile F | `qf(alpha/2, n1 - 1, n2 - 1)`, `qf(1 - alpha/2, n1 - 1, n2 - 1)` |
| IC per rapporto varianze | `(var(x1)/var(x2)) * (1/qf(c(1-a/2, a/2), n1-1, n2-1))` |
| Test chi-quadrato varianza | `(n - 1) * var(x) / sigma0_2` vs `qchisq(...)` |
| IC deviazione standard | `sqrt((n-1)*var(x) / qchisq(c(1-a/2, a/2), n-1))` |
| Dimensione campionaria (media, σ nota) | `ceiling((qnorm(0.975) * sigma / E)^2)` |
| Dimensione campionaria (potenza) | `((qnorm(1-a/2) + qnorm(1-b)) / (delta/sigma))^2` |

---

## 29. Esercizi Svolti

### Esercizio 1 — Test sulla media (σ noto e ignoto)

Campione di ampiezza $n = 50$ da $N(\mu = 0.5, \sigma^2 = 4)$. Verificare $H_0: \mu = 0.5$ vs $H_1: \mu \neq 0.5$ con $\alpha = 0.05$.

```r
set.seed(1)
datisim <- rnorm(50, .5, sqrt(4))
X_bar <- mean(datisim)

# σ noto → Z
TestZ <- (X_bar - 0.5) / sqrt(4 / 50)          # 0.7103
2 * (1 - pnorm(abs(TestZ)))                    # p-value ≥ α → non rigetto

# σ ignoto → T
s <- sd(datisim)
TestT <- (X_bar - 0.5) / (s / sqrt(50))        # 0.8543
2 * (1 - pt(abs(TestT), 49))                   # p-value ≥ α → non rigetto
```

**Punto 3** (errore I sotto $H_0$, simulazione): con $B = 1000$ campioni da $N(0.5, 4)$, `mean(pvals <= alpha)` ≈ 0.043 ≈ $\alpha$.

**Punto 4** (potenza sotto $H_1: \mu = 0$): con $B = 1000$ campioni da $N(0, 4)$, `mean(pvals <= alpha)` ≈ 0.41 = potenza.

### Esercizio 2 — Test t

Sul campione `dati` ($n = 20$), $H_0: \mu = 20$ vs $H_1: \mu \neq 20$, $\alpha = 0.05$: `TestT = 0.4877`, p-value = 0.6313 → **non si rigetta** $H_0$.

### Esercizio 3 — IC e test

Con i dati `dati` (n = 50):
1. IC 95% per $\mu$ (σ ignota): `mean ± qt(...)·s/√n` → [98.71, 103.27];
2. IC 95% per $\sigma^2$ con $\sigma = 7$: `((n-1)s²)/qchisq(c(1-α/2, α/2), n-1)` → [44.73, 99.55];
3. Test $H_0: \mu = 0$ (σ = 7): p-value ≈ 0 → rigetto; $H_0: \mu = 100$: p-value = 0.317 → non rigetto.

---

## 30. Catalogo IC e test degli appelli 2026 (calcoli verificati)

Tutti i numeri qui sotto sono stati ricalcolati in R e coincidono con le soluzioni negli appelli.

### 30.1 Quadro sinottico

| Appello | Dati | Richieste | Valori critici | Risultati |
|---|---|---|---|---|
| 22 gen | 12 smartwatch, $H_0:\mu=37$ (coda sinistra) | IC $\mu$ ($\sigma^2{=}2$ nota), test $Z$, poi lo stesso con $s$ | $z_{0.05}=-1.6449$, $t_{0.05;11}=-1.7959$ | cfr. 30.2 |
| 5 feb | 12 bottiglie, caffeina | test $t$ coda destra ($\mu_0=80$), IC $\mu$, IC $\sigma^2$/$\sigma$ (95%) | $t_{0.05;11}=1.7959$ | $T=0.3800$, $p=0.3556$ n.r.; IC $\mu$ $[79.481;\,80.736]$; IC $\sigma^2$ $[0.489;\,2.812]$; IC $\sigma$ $[0.700;\,1.677]$ |
| 19 feb | 10 voti in trentesimi | test $t$ $\alpha=0.01$ coda destra, IC $\mu$ ($\sigma^2{=}8$), IC $p$ (95%) | $t_{0.99;9}=2.8214$ | $t=0.5455$, $p=0.2993$; IC $\mu$ $[19.047;\,22.553]$; $\hat p=0.7$, IC $[0.416;\,0.984]$ |
| 10 apr | 12 schede, $\bar x=63.7$ | test $t$ coda sinistra, IC $\mu$ ($\sigma^2{=}0.25$), IC $\sigma^2$/$\sigma$ | $t_{0.05;11}=-1.7959$ | $t=-1.8860$, $p=0.0430$; IC $\mu$ $[63.417;\,63.983]$; IC $\sigma^2$ $[0.152;\,0.875]$ |
| 8 giu | $n=80$, 48 usano R | stima $p$, IC $p$ 95% normale, discussione ampiezza | $z_{0.975}=1.9600$ | $\hat p=0.6$, IC $[0.4926;\,0.7074]$, ampiezza $0.2147$ |
| 25 giu | 12 tempi; poi 18/100 | IC $\mu$ 99% ($t$), test $\mu \ne 40$, IC $p$ 99% | $t_{0.995;11}=3.1058$, $z_{0.995}=2.5758$ | $\bar x=40.4417$, IC 99% $[38.924;\,41.959]$; $t=0.9040$, $p=0.3854$ n.r.; $\hat p=0.18$, IC 99% $[0.081;\,0.279]$ |
| 6 lug | $n=12$ consumi IA, $\sigma^2=0.09$ nota | test $z$ $\mu>3.2$ (coda destra), stima $s$/$\hat\sigma$, IC $\sigma^2$/$\sigma$, $\sigma=0.3$ dentro l'IC? | $z_{0.95}=1.6449$, $q\chi^2_{0.975;11}=21.9200$ | $z=0.9623$, $p=0.1680$ n.r.; $s=0.2980$, $s^2=0.0888$; IC $\sigma^2$ $[0.0446;\,0.2560]$; IC $\sigma$ $[0.2111;\,0.5059]$; $\sigma=0.3$ **dentro** |

### 30.2 Il punto chiave: $\sigma$ noto vs $\sigma$ ignoto (22 gennaio)

È l'esercizio più didattico degli appelli: lo **stesso** campione (12 smartwatch, $\bar x = 36.8167$, $s = 0.3486$) viene analizzato due volte, cambiando solo la conoscenza di $\sigma$, e si deve commentare la differenza.

```r
x <- c(36.5,37.2,36.8,37.5,36.9,37.0,36.6,36.7,37.1,36.4,36.3,36.8)
n <- 12; xbar <- mean(x); s <- sd(x)          # 36.8167 ; 0.3486

# (a) varianza NOTA sigma^2 = 2  -> Z
CI_a <- xbar + c(-1,1)*qnorm(0.975)*sqrt(2/n)  # [36.0165 ; 37.6168]  ampiezza 1.600
z <- (xbar - 37)/(sqrt(2)/sqrt(n))             # -0.4491
pnorm(z)                                       # 0.3267  -> NON si rifiuta

# (c) varianza IGNOTA -> t con df = n-1
CI_c <- xbar + c(-1,1)*qt(0.975, n-1)*s/sqrt(n) # [36.5952 ; 37.0382]  ampiezza 0.443
t <- (xbar - 37)/(s/sqrt(n))                   # -1.8219
pt(t, n-1)                                     # 0.0479  -> SI rifiuta
```

**Le risposte alle domande (c)**

- **Quale IC è più ampio?** Quello con **$\sigma$ nota**: $1.600$ contro $0.443$. Il motivo è che qui $s = 0.3486$ **sottostima** largamente $\sigma = \sqrt 2 = 1.4142$: l'errore standard stimato è quasi 4 volte più piccolo, e inoltre il quantile $t_{0.975;11} = 2.201$ è maggiore di $z_{0.975} = 1.960$. I due effetti vanno nella stessa direzione.
- **Il risultato del test cambia?** **Sì, in modo decisivo**: con $\sigma$ nota $Z = -0.4491$, $p = 0.327$, **nessun rigetto**; con $\sigma$ ignota $T = -1.8219 < t_{0.05;11} = -1.7959$, $p = 0.0479 < 0.05$, **rigetto**. Il test con $\sigma$ nota è molto **conservativo** perché sottostima la dispersione reale.

> **Regola pratica**: la sostituzione $\sigma \to s$ non è innocua. Se $s < \sigma$ l'effetto standard stimato è troppo piccolo e il test rigetta troppo spesso; se $s > \sigma$ il test è troppo conservativo. Quando la varianza è nota si deve **usare** $\sigma$, non $s$.

### 30.3 IC di $\sigma^2$ e di $\sigma$: attenzione alla trasformazione (5 febbraio, 10 aprile)

$$\widehat{\sigma^2} = \frac{(n-1)s^2}{\chi^2_{n-1}}, \qquad \text{poi}\qquad \widehat{\sigma} = \sqrt{\text{estremi}}$$

Gli estremi dell'IC per $\sigma$ si ottengono **elevando al quadrato** quelli dell'IC per $\sigma^2$: **non** si può dividere per $\chi^2$ e poi fare la radice degli estremi "in corsa".

```r
ICvar <- function(x, conf = 0.95){
  a <- 1-conf; n <- length(x); s2 <- var(x)
  lo <- (n-1)*s2/qchisq(1-a/2, n-1)      # estremo INFERIORE di sigma^2
  hi <- (n-1)*s2/qchisq(a/2,   n-1)      # estremo SUPERIORE di sigma^2
  c(sigma2_lo = lo, sigma2_hi = hi, sigma_lo = sqrt(lo), sigma_hi = sqrt(hi))
}

# 5 febbraio: caffeina (n = 12)
ICvar(c(78.5,81.2,79.8,82.0,80.5,79.9,80.1,79.7,81.0,78.8,79.5,80.3))
# sigma^2: [0.4895 ; 2.8118]   sigma: [0.6996 ; 1.6768]
```

> **Verifica di coerenza**: $\hat\sigma$ deve cadere **dentro** l'IC di $\sigma$, e $\hat\sigma^2$ dentro l'IC di $\sigma^2$. Per la caffeina $\hat\sigma = 0.9876$ cade dentro $[0.700;\,1.677]$; per le schede del 10 aprile $\hat\sigma = 0.551$ dentro $[0.390;\,0.936]$, quindi il valore $0.5$ **appartiene** all'intervallo e il test $\sigma = 0.5$ **non** viene rigettato.

**Perché l'IC di $\sigma^2$ è molto asimmetrico** (0.49–2.81): la distribuzione di $\chi^2$ è asimmetrica, quindi gli estremi non sono simmetrici attorno a $\hat\sigma^2 = 0.975$. Dopo aver preso la radice l'asimmetria si attenua, ma l'IC di $\sigma$ resta **mai** simmetrico.

### 30.4 L'ampiezza dell'IC e le sue leve (8 giugno)

Caso reale: $n = 80$ studenti, 48 usano R regolarmente, quindi $\hat p = 0.60$.

$$\hat p \pm z_{0.975}\sqrt{\frac{\hat p(1-\hat p)}{n}} = 0.60 \pm 1.9600\cdot 0.05477 = [0.4926;\,0.7074]$$

| Leva | Effetto sull'ampiezza | Perché |
|---|---|---|
| $n \uparrow$ | **diminuisce** ($\propto 1/\sqrt n$) | più informazione |
| confidenza $95\%\to99\%$ | **aumenta** (0.2147 → 0.2822) | $z_{1-\alpha/2}$ cresce da 1.960 a 2.576 |
| $\hat p \to 0$ o $\to 1$ | **diminuisce** | $\hat p(1-\hat p)$, il termine del gioco, è massimo a $\hat p = 0.5$ |
| $\hat p = 0.5$ | **massima** | massimo di $p(1-p) = 0.25$ |

```r
amp <- function(p, n, conf = 0.95) 2*qnorm(1-(1-conf)/2)*sqrt(p*(1-p)/n)
amp(0.6, 80)      # 0.2147   (caso d'esame)
amp(0.6, 160)     # 0.1518   n raddoppiato -> ampiezza / sqrt(2)
amp(0.6, 80, 0.99)# 0.2822   confidenza al 99%
amp(0.5, 100)     # 0.1960   <- massimo
amp(0.1, 100)     # 0.1176
amp(0.99, 100)    # 0.0390   <- minimo
```

**Risposte alle domande (c)**

- **Se $n$ aumentasse** a parità di $\hat p$: l'errore standard scala come $1/\sqrt n$, quindi l'ampiezza **diminuisce** (da 0.2147 a 0.1518 se $n$ passa a 160, cioè un fattore $\tfrac1{\sqrt2}\approx0.707$). L'intervallo si stringe **verso** $\hat p$: stima più precisa, stessa stima centrale.
- **Se si passasse dal 95% al 99%**: $z$ passa da 1.960 a 2.576 e l'ampiezza **aumenta** da 0.2147 a 0.2822. Si paga in precisione per ottenere una **copertura** maggiore: $\mu$ (o $p$) resta lo stesso, il margine di errore è più grande.

> **Da sapere**: l'ampiezza ha un **massimo** in $\hat p = 0.5$ e un **minimo** verso $0$ e $1$, quindi proporzioni molto estreme danno intervalli **più stretti**. Non è una buona notizia: è un effetto della $\sqrt{p(1-p)}$, che si annulla agli estremi.

**Attenzione**: la normalità di $\hat p$ richiede $n\hat p \ge 5$ e $n(1-\hat p)\ge 5$ (qui $48$ e $32$, entrambe soddisfatte). Se $n$ fosse molto più piccolo si usa l'IC esatto di Clopper-Pearson, cfr. 30.6.

### 30.5 Il $\sigma$ "noto" è per forza dentro l'IC di $\sigma$? (6 luglio, domanda 4)

Il quesito chiede di ricavare $\sigma = \sqrt{0.09} = 0.3$ dal valore noto di $\sigma^2$, e poi di stabilire se $\sigma = 0.3$ appartiene all'IC di $\sigma$ costruito **a partire dai dati**. La domanda implicita è: era scontato?

```r
x <- c(2.8,3.4,3.1,3.6,3.0,3.7,3.3,3.5,2.9,3.6,3.1,3.4)
n <- 12; xbar <- mean(x); s <- sd(x)          # 3.2833 ; 0.29797 ; s^2 = 0.08879

# 1. test z, varianza NOTA
z <- (xbar - 3.2)/(0.3/sqrt(n))                 # 0.9623
1 - pnorm(z)                                     # p = 0.1680  -> non si rifiuta (z < 1.6449)

# 2-3. stima e IC di sigma^2 / sigma (varianza IGNOTA)
qchisq(0.975, n-1)                               # 21.9200  -> denominatore del limite INFERIORE
qchisq(0.025, n-1)                               #  3.8157  -> denominatore del limite SUPERIORE
IC_s2 <- (n-1)*var(x)/c(qchisq(0.975,n-1), qchisq(0.025,n-1))   # [0.04456 ; 0.25596]
sqrt(IC_s2)                                       # [0.2111 ; 0.5059]

# 4. il sigma "noto" e' dentro l'IC?
sqrt(0.09)                                        # 0.3
sqrt(IC_s2[1]) <= sqrt(0.09) && sqrt(0.09) <= sqrt(IC_s2[2])   # TRUE
```

| Grandezza | Valore |
|---|---|
| $\bar x$ | $3.2833$ |
| $s$ | $0.2980$ |
| $s^2$ | $0.0888$ |
| $Z$ (test, $\sigma=0.3$ noto) | $0.9623$, $p = 0.1680$ → non rigetto |
| IC 95% di $\sigma^2$ | $[0.0446;\ 0.2560]$ |
| IC 95% di $\sigma$ | $[0.2111;\ 0.5059]$ |
| $\sigma=\sqrt{0.09}$ | $0.3$ → **dentro l'IC** |

**Risposta: no, non era scontato, ma è un esito molto probabile.** I due intervalli poggiano su **informazioni diverse** e non è una coincidenza che spieghi l'inclusione:

- l'IC di $\sigma$ usa **solo i dati** e la stima $s^2 = 0.0888$;
- il valore $\sigma^2 = 0.09$ è un **dato esterno** fornito dal testo, non calcolato dal campione.

L'inclusione è però **coerente e attesa**: $s^2/\sigma^2 = 0.0888/0.09 = 0.9865$, cioè la stima campionaria cade a meno dell'1.4% dal valore dichiarato. L'IC di $\sigma^2$ è costruito (per costruzione) per contenere il vero $\sigma^2$ in 95 dei 100 campioni possibili, e il testo sceglie un $\sigma^2$ molto vicino a quello effettivo.

> ⚠️ **Il punto da non confondere.** Se il quesito avesse usato $\sigma^2$ *ignota* e chiesto di verificare un valore *esterno* di $\sigma$, l'inclusione sarebbe puramente casuale. Qui invece la vicinanza $s^2 \approx \sigma^2$ è un fatto dei dati, non un artefato: è quello che rende la risposta soddisfacente. Se $s^2$ fosse stato, per esempio, $0.05$, l'IC di $\sigma$ sarebbe $[0.166;\ 0.398]$ e $\sigma = 0.3$ rientrerebbe **per caso**, non per coerenza.
>
> Da notare che l'ampiezza dell'IC di $\sigma$ è molto grande: da $0.211$ a $0.506$, cioè un fattore $2.4$. Con $n = 12$ gli intervalli di varianza sono per natura poco informativi, perché $\chi^2_{11}$ è molto variabile.

### 30.6 Livello di confidenza vs livello $\alpha$ (25 giugno, domanda 4)

| | Intervallo di confidenza | Test di ipotesi |
|---|---|---|
| **Oggetto** | **stima** di un parametro (media, varianza, proporzione) | **decisione** su $H_0$ |
| **Quantità** | $1-\alpha$ = livello di confidenza | $\alpha$ = livello di significatività |
| **Simmetrico?** | sì: $1-\alpha = 95\% \Rightarrow \alpha = 0.05$ | no: $\alpha = 5\%$ può essere $2.5\%$ per coda |
| **Esito** | stima $\pm$ margine di errore | rigetto / mancato rigetto |
| **Legame** | $H_0:\mu=\mu_0$ è rigettata al livello $\alpha$ **se e solo se** $\mu_0$ è **fuori** dall'IC di $\mu$ al livello $1-\alpha$ | |

**Spiegazione in parole del livello di confidenza**: prima di osservare il campione, l'IC al 95% ha un margine di errore che copre il vero $\mu$ nel 95% dei campioni possibili. Non significa «c'è il 95% di probabilità che $\mu$ sia in questo intervallo»: $\mu$ è una costante fissa, e la probabilità riguarda il **campione**, cioè il **metodo**. Per simmetria, $\alpha$ è la probabilità di **rifiutare erroneamente** $H_0$ quando è vera (errore di I tipo), fissata a priori e non dedotta dai dati.

```r
# verifica della coerenza: test a due code al 5%  <=>  IC al 95%
mu0 <- 40; xb <- 40.44167; s <- 1.692474; n <- 12
ic <- xb + c(-1,1)*qt(0.975, n-1)*s/sqrt(n)                 # 95 %
p  <- 2*(1 - pt(abs((xb-mu0)/(s/sqrt(n))), n-1))
c(IC = ic, contiene_mu0 = ic[1] <= mu0 && mu0 <= ic[2], p_value = p)
# [39.366 ; 41.517]  contiene_mu0 = TRUE  p = 0.3854  -> coerenti:
# mu0 dentro l'IC  <=>  p > alpha  <=>  nessun rigetto
```

> **La regola di coerenza in una riga**: $H_0:\mu=\mu_0$ viene **rifiutata** al livello $\alpha$ **se e solo se** $\mu_0$ cade **fuori** dall'IC di $\mu$ al livello $1-\alpha$. Nel 25 giugno $\mu_0 = 40$ è dentro $[39.366;\,41.517]$ e $p = 0.385 > 0.05$: la stessa conclusione, due volte.

### 30.7 La proporzione con $n$ piccolo (19 febbraio)

Con $n = 10$ e $\hat p = 0.7$ l'IC normale al 95% è $[0.416;\,0.984]$: **ampiezza 0.57**, quasi quanto $\hat p$ stesso.

```r
phat <- 7/10; n <- 10
phat + c(-1,1)*qnorm(0.975)*sqrt(phat*(1-phat)/n)   # 0.4160 ; 0.9840
n*phat; n*(1-phat)                                   # 7 ; 3   -> n(1-p) < 5: approssimazione shaky
```

Le condizioni di validità dell'approssimazione normale sono $n\hat p \ge 5$ e $n(1-\hat p)\ge 5$: qui la seconda **non** è soddisfatta. In questo caso è indicato l'**IC esatto di Clopper-Pearson** (binomiale esatto), più conservativo.

```r
binom.test(7, 10, conf.level = 0.95)$conf.int      # intervallo esatto
```

---

## 31. Riepilogo rapido: cosa usare per ogni richiesta d'esame

| Il testo chiede… | Strumento | Formula |
|---|---|---|
| IC per $\mu$, $\sigma$ **nota** | $Z$ | $\bar x \pm z_{1-\alpha/2}\sigma/\sqrt n$ |
| IC per $\mu$, $\sigma$ **ignota** | $t$ | $\bar x \pm t_{1-\alpha/2;\,n-1}\,s/\sqrt n$ |
| IC per $\sigma^2$ | $\chi^2$ | $\dfrac{(n-1)s^2}{\chi^2_{n-1}}$ (attenzione agli estremi invertiti) |
| IC per $\sigma$ | $\chi^2$ | radice quadrata degli estremi del precedente |
| IC per $p$ | normale | $\hat p \pm z_{1-\alpha/2}\sqrt{\hat p(1-\hat p)/n}$ |
| test su $\mu$, $\sigma$ nota | $Z$ | $Z = (\bar x-\mu_0)/(\sigma/\sqrt n)$ |
| test su $\mu$, $\sigma$ ignota | $t$ | $T = (\bar x-\mu_0)/(s/\sqrt n)$, $df = n-1$ |
| test su $\sigma^2$ | $\chi^2$ | $\chi^2_{oss} = (n-1)s^2/\sigma_0^2$ |
| test su $p$ | $Z$ | $Z = (\hat p-p_0)/\sqrt{p_0(1-p_0)/n}$ |

**Tre errori da non fare**

1. Usare $t$ quando $\sigma$ è **nota** (oppure $Z$ quando è ignota): il quantile e l'errore standard cambiano.
2. Negli IC per $\sigma^2$ mettere $\chi^2_{1-\alpha/2}$ al denominatore del limite **inferiore**: gli estremi vanno **invertiti**.
3. Confondere $\alpha$ con $1-\alpha$: l'IC al 95% corrisponde ad $\alpha = 0.05$.

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Regressione Lineare con R]]
- [[Statistica/ANOVA con R]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/Probabilità e Teorema di Bayes]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
