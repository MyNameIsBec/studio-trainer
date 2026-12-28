# Statistica — Probabilità, Variabili Aleatorie e Teorema di Bayes

---

## 1. Richiami di Probabilità

### Assiomi

1. $P(A) \geq 0$ per ogni evento $A$
2. $P(\Omega) = 1$
3. Se $A \cap B = \emptyset$, allora $P(A \cup B) = P(A) + P(B)$

### Probabilità condizionata

$$P(A \mid B) = \frac{P(A \cap B)}{P(B)}, \quad P(B) > 0$$

### Probabilità dell'intersezione (regola della catena)

$$P(A \cap B) = P(A \mid B) \cdot P(B) = P(B \mid A) \cdot P(A)$$

### Probabilità dell'unione

$$P(A \cup B) = P(A) + P(B) - P(A \cap B)$$

### Eventi indipendenti

$A$ e $B$ sono indipendenti se $P(A \cap B) = P(A) \cdot P(B)$

Equivalentemente: $P(A \mid B) = P(A)$

### Probabilità del complementare

$$P(\bar{A}) = 1 - P(A)$$

---

## 2. Teorema di Bayes

$$P(A \mid B) = \frac{P(B \mid A) \cdot P(A)}{P(B)}$$

Dove $P(B) = P(B \mid A)P(A) + P(B \mid \bar{A})P(\bar{A})$ (teorema probabilità totale).

### Strategia risolutiva

1. Identifica gli eventi e assegna i nomi
2. Scrivi i dati noti in notazione probabilistica
3. Traduci la domanda in notazione $P(\text{cosa} \mid \text{cosa nota})$
4. Applica Bayes e/o probabilità totale

---

## 3. Esempio Tipo Esame — Streaming (A) e (B)

### Testo (sintesi)

Dati:
- $P(\bar{A}) = 0.25$
- $P(\bar{B} \mid \bar{A}) = 0.85$
- $P(A \cap \bar{B}) = 0.40$

Calcolare: $P(A)$, $P(A \mid \bar{B})$, $P(A \cup B)$

### Soluzione

#### Passo 1 — Definizione eventi
- $A$: individuo si abbona ad (A)
- $B$: individuo si abbona a (B)

#### Passo 2 — Dati

| Probabilità | Valore |
|---|---|
| $P(\bar{A})$ | 0.25 |
| $P(\bar{B} \mid \bar{A})$ | 0.85 |
| $P(A \cap \bar{B})$ | 0.40 |

#### Passo 3 — $P(A)$

$$P(A) = 1 - P(\bar{A}) = 1 - 0.25 = \mathbf{0.75}$$

#### Passo 4 — Costruire la tabella di probabilità congiunta

```
               B           B̄        Tot
      A       ?           0.40      0.75
      Ā       ?            ?        0.25
     Tot      ?            ?        1.00
```

#### Passo 5 — $P(\bar{A} \cap \bar{B})$

$$P(\bar{B} \mid \bar{A}) = \frac{P(\bar{A} \cap \bar{B})}{P(\bar{A})}$$

$$0.85 = \frac{P(\bar{A} \cap \bar{B})}{0.25}$$

$$P(\bar{A} \cap \bar{B}) = 0.85 \times 0.25 = 0.2125$$

#### Passo 6 — Completare la tabella

```
               B           B̄        Tot
      A       0.3125      0.40      0.75
      Ā       0.0375      0.2125    0.25
     Tot      0.35        0.6125    1.00
```

#### Passo 7 — $P(A \mid \bar{B})$

$$P(A \mid \bar{B}) = \frac{P(A \cap \bar{B})}{P(\bar{B})} = \frac{0.40}{0.6125} = \mathbf{0.6531}$$

#### Passo 8 — $P(A \cup B)$

$$P(A \cup B) = P(A) + P(B) - P(A \cap B)$$
$$P(A \cup B) = 0.75 + 0.35 - 0.3125 = \mathbf{0.7875}$$

---

## 4. Verifica con R

```r
# Dati iniziali
P_notA <- 0.25
P_notB_given_notA <- 0.85
P_A_and_notB <- 0.40

# Calcoli
P_A <- 1 - P_notA                                    # 0.75
P_notA_and_notB <- P_notB_given_notA * P_notA         # 0.2125
P_notB <- P_A_and_notB + P_notA_and_notB              # 0.6125
P_A_given_notB <- P_A_and_notB / P_notB               # 0.6531

P_A_and_B <- P_A - P_A_and_notB                       # 0.3125
P_B <- 1 - P_notB                                     # 0.35
P_A_or_B <- P_A + P_B - P_A_and_B                     # 0.7875

cat("P(A)         =", P_A, "\n")
cat("P(A | not B) =", P_A_given_notB, "\n")
cat("P(A or B)    =", P_A_or_B, "\n")
```

---

## 5. Errori Comuni

- **Confondere $P(A \mid B)$ con $P(B \mid A)$.** Sono quasi sempre diverse. Bayes serve proprio a convertirle.
- **Dimenticare la probabilità totale.** Quando il denominatore non è noto, va calcolato spezzando sui casi complementari.
- **Sommare probabilità senza sottrarre l'intersezione.** $P(A \cup B) = P(A) + P(B)$ vale solo se $A$ e $B$ sono incompatibili.
- **Usare l'indipendenza senza verificarla.** Non dare per scontato che due eventi siano indipendenti.

---

## 6. Variabili Aleatorie Discrete

### Funzione di massa di probabilità (PMF)

Una variabile aleatoria discreta è caratterizzata dalla sua **funzione di massa di probabilità** $p(x) = P(X = x)$.

```r
# Esempio: X può assumere valori 0, 1, 2, 3, 4
x <- 0:4
p <- c(1/16, 1/4, 3/8, 1/4, 1/16)
sum(p)              # verifica che le probabilità sommino a 1

# Grafico della PMF
plot(x, p, type = "h", lwd = 3, col = "steelblue",
     main = "Funzione di Massa di Probabilità (PMF)",
     xlab = "x", ylab = "P(X = x)", ylim = c(0, max(p) * 1.1))
points(x, p, pch = 19, col = "steelblue", cex = 1.5)
```

### Funzione di ripartizione (CDF)

La **funzione di ripartizione** è la probabilità cumulata:

$$F(x) = P(X \le x)$$

```r
f <- cumsum(p)                     # CDF come somma cumulativa
plot(x, f, type = "s", lwd = 2, col = "darkred",
     main = "Funzione di Ripartizione",
     xlab = "x", ylab = "F(x) = P(X ≤ x)")
points(x, f, pch = 19, col = "darkred", cex = 1.2)
```

**Attenzione:** `cumsum(p)` vale solo se i valori di $x$ sono **già ordinati**! Altrimenti ordinare $x$ e $p$ insieme:

```r
x <- c(3, 1, 2); p <- c(0.2, 0.5, 0.3)
ord <- order(x)
x_ord <- x[ord]; p_ord <- p[ord]
f <- cumsum(p_ord)
plot(x_ord, f, type = "s", lwd = 2, col = "darkred",
     main = "Funzione di Ripartizione (CDF)",
     xlab = "x", ylab = "F(x) = P(X ≤ x)")
```

### Valore atteso (media)

$$E[X] = \sum_{i} x_i \, P(X = x_i)$$

```r
x <- 0:3
p <- c(1/35, 12/35, 18/35, 4/35)
sum(p)            # verifica PMF valida → 1
EX <- sum(x * p)  # E[X] = 1.714286
```

### Varianza

La varianza misura quanto i valori di una variabile casuale si discostano dal valore atteso:

$$\operatorname{Var}(X) = E[X^2] - (E[X])^2 = \sum_{i} (x_i - E[X])^2 \, P(X = x_i)$$

```r
x <- 0:3
p <- c(0.51, 0.38, 0.1, 0.01)
EX <- sum(x * p)           # E[X] = 0.61
EX2 <- sum(x^2 * p)        # E[X²] = 0.87
var1 <- EX2 - EX^2         # Var(X) = 0.4979
var2 <- sum((x - EX)^2 * p)   # formula alternativa → 0.4979
sd_x <- sqrt(var1)         # σ = 0.7056
```

---

## 7. Variabili Aleatorie Continue

### Funzione di densità di probabilità (PDF)

Per una variabile aleatoria continua, la probabilità che assuma un **valore esatto** è sempre 0:

$$P(X = x_i) = 0$$

La variabile può assumere un numero infinito di valori in un intervallo: per questo si usa la **densità di probabilità** $f(x)$, che non è una probabilità ma una misura "locale" di quanto è probabile trovare $X$ vicino a un certo valore (può essere > 1).

Le probabilità si calcolano **sugli intervalli** tramite l'integrale della densità:

$$P(a \le X \le b) = \int_{a}^{b} f(x) \, dx$$

### Valore atteso

$$E[X] = \int_{-\infty}^{+\infty} x \, f(x) \, dx$$

Più in generale, il valore atteso di una funzione $g(X)$:

$$E[g(X)] = \int_{-\infty}^{+\infty} g(x) \, f(x) \, dx$$

### Varianza

$$\operatorname{Var}(X) = E\big[(X - E[X])^2\big] = \int_{-\infty}^{+\infty} (x - E[X])^2 \, f(x) \, dx$$

### Note

- $f(x)$ è la funzione di densità, **non** una probabilità: può essere maggiore di 1;
- Le probabilità si intendono su intervalli: $P(a \le X \le b)$;
- L'integrale della densità su tutto il supporto vale sempre 1:

$$\int_{-\infty}^{+\infty} f(x) \, dx = 1$$

### Esempio in R: calcolo con `integrate()`

```r
# f(x) = 3x² per x in [0,1]
f <- function(x) 3 * x^2
g <- function(x) x * f(x)       # x·f(x) per E[X]
h <- function(x) x^2 * f(x)     # x²·f(x) per E[X²]

integrate(f, lower = 0, upper = 1)$value   # area sotto f(x) → 1
EX <- integrate(g, lower = 0, upper = 1)$value   # E[X] = 0.75
EX2 <- integrate(h, lower = 0, upper = 1)$value  # E[X²]
VarX <- EX2 - EX^2                             # Var(X) = 0.0375
```

---

## 8. Esercizi Svolti — Variabili Aleatorie

**Esercizio 1.** $X$ continua, $R_X = [0,1]$, $f_X(x) = 1$ (uniforme). Calcolare $P(1/4 \le X \le 3/4)$.

$$P\left(\frac{1}{4} \le X \le \frac{3}{4}\right) = \int_{1/4}^{3/4} 1 \, dx = \frac{3}{4} - \frac{1}{4} = \frac{1}{2}$$

```r
f <- function(x) ifelse(x < 0 | x > 1, 0, 1)
integrate(f, lower = 1/4, upper = 3/4)$value   # 0.5
```

**Esercizio 2.** $X$ discreta, $R_X = \{0,1,\dots,20\}$, $p_X(x) = x/210$. Calcolare $P(X > 17)$.

$$P(X > 17) = p_X(18) + p_X(19) + p_X(20) = \frac{18+19+20}{210} = \frac{19}{70} \approx 0.2714$$

```r
x <- 0:20; p <- x / 210
sum(p)                 # 1
sum(p[x > 17])         # 0.2714286
```

**Esercizio 3.** $X$ discreta, $R_X = \{0,1,2,3,4\}$, $p_X(x) = 1/5$. Calcolare $E[X]$.

$$E[X] = \frac{0+1+2+3+4}{5} = 2$$

```r
x <- 0:4; p <- rep(1/5, 5)
sum(x * p)             # 2
```

**Esercizio 4.** $X$ continua, $R_X = [0,1]$, $f_X(x) = 3x^2$. Calcolare $E[X]$.

$$E[X] = 3 \int_0^1 x^3 \, dx = 3 \cdot \frac{1}{4} = \frac{3}{4}$$

```r
f <- function(x) 3 * x^2
integrate(function(x) x * f(x), 0, 1)$value   # 0.75
```

**Esercizio 5.** $X$ continua, $R_X = [0,1]$, $f_X(x) = 2x$. Calcolare $P(1/4 \le X \le 1/2)$.

$$P\left(\frac{1}{4} \le X \le \frac{1}{2}\right) = \left[ x^2 \right]_{1/4}^{1/2} = \frac{1}{4} - \frac{1}{16} = \frac{3}{16}$$

```r
integrate(function(x) 2 * x, 1/4, 1/2)$value   # 0.1875
```

**Esercizio 6.** $X$ discreta, $R_X = \{1,2,3\}$, $p_X(x) = x/6$. Calcolare $E[X]$.

$$E[X] = 1 \cdot \frac{1}{6} + 2 \cdot \frac{2}{6} + 3 \cdot \frac{3}{6} = \frac{14}{6} \approx 2.333$$

**Esercizio 7.** $X$ discreta, $R_X = \{2,4\}$, $p_X(x) = x^2/20$. Calcolare $E[X]$.

$$E[X] = 2 \cdot \frac{4}{20} + 4 \cdot \frac{16}{20} = \frac{72}{20} = 3.6$$

```r
x <- c(2, 4); f <- x^2 / 20
sum(x * f)             # 3.6
```

**Esercizio 8.** $X$ continua con $f(x) = \frac{3}{2}x^2 + x$ per $0 \le x \le 1$. Calcolare $\operatorname{Var}(X)$.

$$E[X^2] = \int_0^1 x^2\left(\frac{3}{2}x^2 + x\right) dx = \frac{11}{20}, \qquad E[X] = \int_0^1 x\left(\frac{3}{2}x^2 + x\right) dx = \frac{17}{24}$$

$$\operatorname{Var}(X) = \frac{11}{20} - \left(\frac{17}{24}\right)^2 \approx 0.048$$

**Esercizio 9.** $X$ discreta, $R_X = \{0,1,2,3\}$, $p_X(x) = 1/4$. Calcolare $\operatorname{Var}(X)$.

$$E[X] = \frac{6}{4} = \frac{3}{2}, \qquad E[X^2] = \frac{14}{4} = \frac{7}{2}, \qquad \operatorname{Var}[X] = \frac{7}{2} - \left(\frac{3}{2}\right)^2 = \frac{5}{4} = 1.25$$

---

## 9. Distribuzioni di Probabilità Note in R

### Le quattro famiglie di funzioni

Per ogni distribuzione esistono 4 funzioni identificate da un prefisso:

| Prefisso | Significato |
|---|---|
| `d` | density/mass: valore della densità (continua) o della massa (discreta) in $x$ |
| `p` | probability: funzione di ripartizione $F(x) = P(X \le x)$ |
| `q` | quantile: inversa della funzione di ripartizione (l'$x$ tale che $P(X \le x) = p$) |
| `r` | random: genera valori casuali dalla distribuzione |

Schema per una distribuzione `dist`: `ddist(x, ...)`, `pdist(x, ...)`, `qdist(p, ...)`, `rdist(n, ...)`.

### Distribuzioni principali

| Distribuzione | Nome R | Parametri |
|---|---|---|
| Normale | `norm` | `mean`, `sd` |
| Binomiale | `binom` | `size` (n), `prob` (p) |
| Poisson | `pois` | `lambda` (λ) |
| Uniforme | `unif` | `min`, `max` |
| Esponenziale | `exp` | `rate` (λ) |
| Chi-quadrato | `chisq` | `df` |
| t di Student | `t` | `df` |
| F di Fisher | `f` | `df1`, `df2` |

---

## 10. Distribuzione Normale

$X \sim N(\mu, \sigma^2)$.

### `dnorm()` — densità

```r
dnorm(1, mean = 0, sd = 1)   # N(0,1) standard → 0.2419707
dnorm(1)                     # equivalente (default mean=0, sd=1)
dnorm(c(-1, 0, 1))           # densità in più punti
```

### `pnorm()` — probabilità cumulata

$$P(X \le x) = F_X(x), \qquad P(X > x) = 1 - P(X \le x), \qquad P(a < X \le b) = P(X \le b) - P(X \le a)$$

```r
pnorm(1)                     # P(X ≤ 1) = 0.8413
pnorm(1.96)                  # ≈ 0.975
1 - pnorm(1)                 # P(X > 1) = 0.1587
pnorm(1) - pnorm(-1)         # P(-1 < X ≤ 1) = 0.6827
```

### `qnorm()` — quantili

$$qnorm(p) = x : P(X \le x) = p \quad \text{cioè} \quad x = F_X^{-1}(p)$$

```r
qnorm(0.5)                   # mediana → 0
qnorm(0.975)                 # 1.959964
```

### `rnorm()` — simulazione

```r
rnorm(1)                     # un valore casuale
set.seed(123)                # per riproducibilità
campione <- rnorm(1000, mean = 100, sd = 15)
mean(campione); sd(campione)

hist(campione, freq = FALSE, breaks = 30, col = "lightblue",
     main = "Campione da N(100, 15²)", xlab = "x")
curve(dnorm(x, mean = 100, sd = 15), add = TRUE, col = "red", lwd = 2)
```

### Esempio: N(0,4) vs N(0,1)

```r
x <- seq(-8, 8, length = 1000)
y1 <- dnorm(x, mean = 0, sd = 1)          # N(0,1)
y2 <- dnorm(x, mean = 0, sd = sqrt(4))    # N(0,4)
plot(x, y1, type = "l", lwd = 2, col = "blue", ylim = c(0, max(y1, y2)))
lines(x, y2, type = "l", lwd = 2, col = "darkgreen")
```

---

## 11. Distribuzione Binomiale

$X \sim \mathrm{Bin}(n, p)$: numero di successi in $n$ prove indipendenti, ciascuna con probabilità di successo $p$.

$$P(X = k) = \binom{n}{k} p^k (1-p)^{n-k}, \quad k = 0, 1, \dots, n$$

$$E[X] = n p, \qquad \operatorname{Var}[X] = n p (1-p)$$

### In R

```r
dbinom(3, size = 10, prob = 0.3)   # P(X = 3) = 0.2668
pbinom(5, size = 10, prob = 0.3)   # P(X ≤ 5) = 0.9527
pbinom(4, 10, 0.3)                 # P(X < 5) = P(X ≤ 4)
1 - pbinom(5, 10, 0.3)             # P(X > 5)
1 - pbinom(4, 10, 0.3)             # P(X ≥ 5)
pbinom(7, 10, 0.3) - pbinom(2, 10, 0.3)   # P(3 ≤ X ≤ 7)
qbinom(0.5, size = 10, prob = 0.3) # mediana → 3
qbinom(0.95, 10, 0.3)              # 95° percentile → 5
rbinom(1, size = 10, prob = 0.5)   # una realizzazione
```

```r
set.seed(456)
simulazioni <- rbinom(1000, size = 10, prob = 0.3)
mean(simulazioni)      # ≈ 3.085, teoria: n·p = 3
var(simulazioni)       # ≈ 2.10, teoria: n·p·(1-p) = 2.1
```

---

## 12. Distribuzione di Poisson

$X \sim \mathrm{Poisson}(\lambda)$: numero di eventi in un intervallo di tempo o spazio, con tasso medio $\lambda > 0$.

$$P(X = k) = \frac{\lambda^k e^{-\lambda}}{k!}, \quad k = 0, 1, 2, \dots$$

$$E[X] = \lambda, \qquad \operatorname{Var}[X] = \lambda$$

### In R

```r
dpois(3, lambda = 2)     # P(X = 3) = 0.1804
ppois(4, lambda = 4.5)   # P(X ≤ 4) = 0.5321
1 - ppois(4, lambda = 4.5)   # P(X > 4)
qpois(0.9, 2)            # 90° percentile
rpois(1000, lambda = 3)  # simulazione
```

**Scala temporale:** se in media arrivano $\lambda$ eventi per unità di tempo, in $t$ unità: $X \sim \mathrm{Poisson}(\lambda \cdot t)$.

---

## 13. Approssimazione Binomiale → Poisson

Quando la Binomiale ha **$n$ grande** e **$p$ piccolo** ($n > 20$, $p < 0.05$), conviene approssimarla con una Poisson di parametro:

$$\lambda = n \cdot p$$

La Poisson approssima la probabilità di eventi rari (difetti, chiamate insoddisfacenti, guasti). **Nelle condizioni di validità le due distribuzioni danno risultati quasi identici.**

| Grandezza | Binomiale $\mathrm{Bin}(n,p)$ | Poisson $\mathrm{Pois}(\lambda = np)$ |
|---|---|---|
| Valore atteso | $E[X] = np$ | $E[X] = \lambda = np$ |
| Deviazione standard | $\sqrt{np(1-p)}$ | $\sqrt{\lambda} = \sqrt{np}$ |

**Pattern d'esame $P(X \ge k)$:** si sfrutta il complementare, calcolato con la cumulata:

$$P(X \ge k) = 1 - P(X < k) = 1 - P(X \le k-1)$$

In R `pbinom`/`ppois` restituiscono $P(X \le \cdot)$: per $P(X \ge k)$ serve `1 - p*(k-1, ...)`.

### Esempio tipo esame — call center

Il 2% delle chiamate è gestito in modo insoddisfacente; in un giorno arrivano 200 chiamate. Sia $X$ = numero di chiamate insoddisfacenti.

1. **Distribuzione:** $X \sim \mathrm{Bin}(200, 0.02)$, approssimabile con $X \sim \mathrm{Pois}(\lambda = 200 \cdot 0.02 = 4)$;
2. **Valore atteso e deviazione standard:**

```r
p <- 0.02; n <- 200; lambda <- p * n          # λ = 4
dev_std    <- sqrt(n * p * (1 - p))           # binomiale → 1.98
dev_std_p  <- sqrt(lambda)                    # poisson → 2
```

3. **$P(X \ge 5)$** (almeno 5 insoddisfacenti):

$$P(X \ge 5) = 1 - P(X \le 4)$$

```r
1 - pbinom(4, n, p)           # binomiale
1 - ppois(4, lambda = lambda) # poisson (approssimazione)
```

4. **$P(X = 3)$** (esattamente 3): `dbinom(3, n, p)` vs `dpois(3, lambda)` — valori molto vicini.

**Altri pattern utili:**

```r
pbinom(2, n, p)              # P(X ≤ 2) = P(al massimo 2)
1 - pbinom(2, n, p)          # P(X > 2) = P(almeno 3)
1 - dbinom(0, 5, p)          # P(almeno 1 errore nelle prime 5 prove) = 1 - P(0 errori)
```

---

## 14. Distribuzione Uniforme

$X \sim \mathrm{Unif}(a, b)$ continua su $[a,b]$.

$$f_X(x) = \begin{cases} \frac{1}{b-a}, & a \le x \le b \\ 0, & \text{altrimenti} \end{cases}$$

$$E[X] = \frac{a+b}{2}, \qquad \operatorname{Var}[X] = \frac{(b-a)^2}{12}$$

### In R

```r
dunif(0.5, min = 0, max = 1)        # densità in 0.5 → 1
punif(0.7, min = 0, max = 1)        # P(X ≤ 0.7) → 0.7
punif(12, 5, 15) - punif(8, 5, 15)  # P(8 ≤ X ≤ 12) → 0.4
qunif(0.5, min = 5, max = 15)       # mediana → 10
runif(1000, min = 5, max = 15)      # simulazione
```

---

## 15. Distribuzione Esponenziale

$X \sim \mathrm{Exp}(\lambda)$, tasso $\lambda > 0$.

$$f_X(x) = \lambda e^{-\lambda x}, \quad x \ge 0 \qquad E[X] = \frac{1}{\lambda}, \qquad \operatorname{Var}[X] = \frac{1}{\lambda^2}$$

```r
pexp(3, rate = 0.5)      # P(X ≤ 3) = 1 - e^{-0.5·3} = 0.7769
```

---

## 16. Distribuzione t di Student

$X \sim t_\nu$ con $\nu$ gradi di libertà.

- $E[X] = 0$ se $\nu > 1$;
- $\operatorname{Var}[X] = \nu/(\nu-2)$ se $\nu > 2$;
- la PDF è definita tramite la funzione gamma.

```r
1 - pt(2, df = 5)        # P(X > 2) = 0.0510
```

**Confronto con la Normale:**
- la $t$ con $\nu=1$ ha code molto più pesanti → alta probabilità per valori estremi;
- aumentando i gradi di libertà la $t$ si avvicina alla Normale;
- per $\nu \ge 30$ la $t$ e la Normale standard sono quasi indistinguibili.

---

## 17. Distribuzione F di Fisher

$X \sim F(d_1, d_2)$, con $d_1, d_2$ gradi di libertà.

- $E[X] = d_2/(d_2-2)$ se $d_2 > 2$;
- $\operatorname{Var}[X] = \frac{2 d_2^2 (d_1 + d_2 - 2)}{d_1 (d_2-2)^2 (d_2-4)}$ se $d_2 > 4$.

```r
pf(2, df1 = 5, df2 = 10)    # P(X ≤ 2) = 0.8358
```

---

## 18. Esercizi Svolti — Distribuzioni Note

1. **Moneta truccata:** probabilità di ottenere esattamente 6 volte testa in 15 tentativi con $p = 0.4$: `dbinom(6, 15, 0.4)` → 0.2066.
2. **Almeno 8 teste in 20 tentativi, $p = 0.8$:** `1 - pbinom(7, 20, 0.8)` → 0.99998.
3. **Più di 10 teste in 25 tentativi, $p = 0.7$:** `1 - pbinom(10, 25, 0.7)` → 0.9982.
4. **Test a scelta multipla (20 domande, 4 opzioni), rispondendo a caso:**
   - $P(X = 5)$: `dbinom(5, 20, 0.25)` → 0.2023;
   - $P(X \ge 8)$: `1 - pbinom(7, 20, 0.25)` → 0.1018.
5. **Ufficio postale, $\lambda = 3$/h:** $P(X = 5)$: `dpois(5, 3)` → 0.1008.
6. **Call center, $\lambda = 1.5$/h, in 3 ore al massimo 4 chiamate:** $X \sim \mathrm{Poisson}(4.5)$: `ppois(4, 4.5)` → 0.5321.
7. **Macchinario, $\lambda = 0.5$/h, almeno 2 difetti in 1 ora:** `1 - ppois(1, 0.5)` → 0.0902.
8. **Call center, 12 chiamate/h, in mezz'ora ($\lambda = 6$):**
   - nessuna chiamata: `dpois(0, 6)` → 0.0025;
   - esattamente 5: `dpois(5, 6)` → 0.1606;
   - più di 8: `1 - ppois(8, 6)` → 0.1528.
9. **Batterie, $X \sim N(80, 10^2)$, durata > 90 ore:** `1 - pnorm(90, 80, 10)` → 0.1587.
10. **Test, $X \sim N(50, 8^2)$, 10° percentile:** `qnorm(0.10, 50, 8)` → 39.75.
11. **Peso, $X \sim N(120, 15^2)$, tra 110 e 130:** `pnorm(130, 120, 15) - pnorm(110, 120, 15)` → 0.4950.
12. **QI, $X \sim N(100, 15^2)$:**
    - $P(\text{QI} > 115)$: `1 - pnorm(115, 100, 15)` → 0.1587;
    - $P(85 \le \text{QI} \le 115)$: `pnorm(115,100,15) - pnorm(85,100,15)` → 0.6827;
    - 99° percentile: `qnorm(0.99, 100, 15)` → 134.90.
13. **Autobus ogni 15 min, attesa $\sim \mathrm{Unif}(0,15)$:**
    - meno di 5 min: `punif(5, 0, 15)` → 0.333;
    - tra 3 e 8 min: `punif(8,0,15) - punif(3,0,15)` → 0.333.
14. **Test statistico $t_5$, $P(X > 2)$:** `1 - pt(2, 5)` → 0.0510.
15. **Primo difetto entro 3 ore, $X \sim \mathrm{Exp}(0.5)$:** `pexp(3, 0.5)` → 0.7769.
16. **$F(5,10)$, $P(X \le 2)$:** `pf(2, 5, 10)` → 0.8358.

---

## 19. Teorema del Limite Centrale (Cenni)

### La media campionaria

Siano $X_1, X_2, \dots, X_n$ un campione iid (indipendenti e identicamente distribuiti) da una popolazione con media $\mu$ e varianza $\sigma^2$. La media campionaria:

$$\bar{X} = \frac{1}{n} \sum_{i=1}^{n} X_i$$

ha le seguenti proprietà:

- **Valore atteso:** $E[\bar{X}] = \mu$;
- **Varianza:** $\operatorname{Var}(\bar{X}) = \frac{\sigma^2}{n}$;
- Se la popolazione è normale, $X_i \sim N(\mu, \sigma^2)$, allora la media campionaria è **esattamente** normale:
$$\bar{X} \sim N\left(\mu, \frac{\sigma^2}{n}\right)$$

```r
set.seed(100)
n <- 20; mu <- 10; sigma2 <- 16
R <- 10000
X_bar <- replicate(R, mean(rnorm(n, mu, sqrt(sigma2))))
hist(X_bar, freq = FALSE, breaks = 50,
     main = "Distribuzione della Media Campionaria",
     xlab = expression(bar(X)), col = "lightblue")
curve(dnorm(x, mean = mu, sd = sqrt(sigma2 / n)), add = TRUE, col = "red", lwd = 2)
```

### Effetto della dimensione campionaria

All'aumentare di $n$, la varianza di $\bar{X}$ diminuisce ($\sigma^2/n$): la distribuzione di $\bar{X}$ diventa più concentrata attorno alla media.

### Teorema del Limite Centrale (TLC)

Anche se la popolazione $X$ **non è normale**, la distribuzione della media campionaria tende ad essere approssimativamente normale quando $n$ è sufficientemente grande ($n \gtrsim 25\text{–}30$):

$$\bar{X} \approx N\left(\mu, \frac{\sigma^2}{n}\right)$$

```r
# Anche partendo da una Poisson (asimmetrica), la media campionaria
# tende a una normale per n grande.
sim_small <- replicate(R, mean(rpois(20, 5)))     # n = 20
sim_large <- replicate(R, mean(rpois(100, 5)))    # n = 100
```

---

## 20. Confronto tra Distribuzioni

### Binomiale vs Poisson

Quando il numero di prove $n$ è grande e $p$ è piccola ($np < 10$), la binomiale può essere approssimata da una Poisson con:

$$\lambda = n \cdot p$$

Esempio: $\mathrm{Bin}(100, 0.03)$ vs $\mathrm{Poisson}(3)$: `dbinom(5, 100, 0.03)` = 0.10131 vs `dpois(5, 3)` = 0.10082.

### Binomiale vs Normale

Quando $n$ è sufficientemente grande e:

$$np > 5 \quad \text{e} \quad n(1-p) > 5$$

la binomiale può essere approssimata da una normale:

$$X \approx N(\mu = np, \sigma^2 = np(1-p))$$

---

## 21. Template d'esame — Esercizio 2 di tutti gli appelli 2026

La struttura è **sempre la stessa** e si riconosce a colpo d'occhio:

1. **probabilità totale** (somma pesata) → $P(B)$;
2. **Bayes**, spesso sui **complementari** → $P(A'|B')$ oppure $P(B'|A')$;
3. una **distribuzione nominata** (Poisson o Binomiale) su un conteggio.

### 21.1 Formula da avere a portata di mano

| Simbolo | Formula | Quando |
|---|---|---|
| $P(A)$ | $P(B|A)P(A) + P(B|A')P(A')$ | due soli modi di arrivare a $B$ |
| $P(A|B)$ | $\dfrac{P(B|A)P(A)}{P(B)}$ | Bayes diretto |
| $P(A'|B')$ | $\dfrac{P(B'|A')P(A')}{P(B')}$, poi $\dfrac{[1-P(B\vert A')]\,[1-P(A)]}{1-P(B)}$ | Bayes sui complementari |
| $P(B)$ con 3 cause | $P(B|R)P(R) + P(B|A)P(A) + P(B|T)P(T)$ | 22 gennaio |
| Poisson | $P(X=k) = \dfrac{\lambda^k}{k!}e^{-\lambda}$ | arrivi in un **tempo** |
| Binomiale | $P(X=k) = \binom{n}{k}p^k(1-p)^{n-k}$ | $n$ **prove indipendenti** |

> **La regola per scegliere Poisson o Binomiale**
> - Il testo dà una **media per unità di tempo** ($\lambda$ messaggi/ora, 3 studenti/ora) e chiede un conteggio in un intervallo → **Poisson**.
> - Il testo dà un **numero fisso di prove** ($n = 12$ consegne) e una **probabilità di successo per prova** → **Binomiale**.
> - Nel 25 giugno la stessa distribuzione Poisson va **riscalata**: 4 messaggi/ora ⇒ in mezz'ora $\lambda = 2$, non $4$.

### 21.2 I 7 esercizi ufficiali con i risultati verificati

```r
# --- 22 gen: tre modalita' di preparazione (R, A, T) ---
Psup <- .8*.5 + .5*.3 + .9*.2                       # 0.7300
.9*.2 / Psup                                        # 0.2466  = P(T | supera)

# --- 25 giu: biblioteca, Poisson(lambda = 4/ora) ---
Pann <- .08*.7 + .03*.3                             # 0.0650
(1-.03)*.3 / (1-Pann)                               # 0.3112  = P(tavolo | non annullata)
dpois(0, lambda = 2)                                # 0.1353  = P(0 msg in mezz'ora)
ppois(2, lambda = 4, lower.tail = FALSE)            # 0.7619  = P(>=3 msg in un'ora)

# --- 6 lug: computer/smartphone, Binomiale(n = 12, p) ---
perr <- .04*.65 + .10*.35                            # 0.0610
(1-.04)*.65 / (1-perr)                              # 0.6645  = P(computer | no errore)
dbinom(2, 12, perr)                                  # 0.1309  = P(X = 2)
pbinom(1, 12, perr)                                  # 0.8362  = P(X <= 1)

# --- 5 feb: streaming, Binomiale(n = 20, p = 0.40) ---
PB <- .85*.4 + .50*.6                                # 0.6400
(1-.50)*.4 / (1-PB)                                  # 0.8333  = P(A' | B')
pbinom(14, 20, .4, lower.tail = FALSE)               # 0.0016  = P(X >= 15)

# --- 10 apr: abitudini, Poisson(lambda = 3) ---
PB  <- .75*.6 + .35*.4                               # 0.5900
(1-.35)*.4 / (1-PB)                                  # 0.6341  = P(A' | B')
ppois(3, lambda = 3, lower.tail = FALSE)             # 0.3528  = P(X >= 4)

# --- 8 giu: distribuzione discreta da normalizzare ---
k <- 1 - (.10 + .25 + .20 + .15)                     # 0.30
EX <- sum((0:4) * c(.10,.25,k,.20,.15))              # 2.0500
sum((0:4)^2 * c(.10,.25,k,.20,.15)) - EX^2           # 1.4475  = Var
(.10)^2                                            # 0.0100  = indipendenza, 2 intervalli
```

### 21.3 I tre passaggi di metodo da NON saltare

**1. Il "totale" è quasi sempre un numero "tondo".** Se $P(B)$ non torna a un valore plausibile (0.73, 0.065, 0.061, 0.64, 0.59), quasi sempre hai scambiato una probabilità con il suo complementare. Nel 6 luglio $0.061$ è la probabilità di errore e $0.939$ quella di successo: usarne una al posto dell'altra sposta la risposta di Bayes da 0.664 a 0.335.

**2. Nei quesiti "sapendo che non…", il complemento va applicato due volte.** Se $B$ è l'evento positivo e $A$ quello negativo, $P(B'|A') = 1 - P(B|A')$, non $P(B|A')$. Errore ricorrente: $1 - 0.35 = 0.65$ va moltiplicato per $P(A') = 0.40$, non per $P(A) = 0.60$.

**3. "Almeno", "esattamente", "al massimo" → coda giusta.**

```r
P(X >= 4)  = ppois(3, 3, lower.tail = FALSE)   # >= k  -> k-1, lower.tail=FALSE
P(X <= 1)  = pbinom(1, 12, perr)               # <= k  -> k,   default
P(X >= 15) = pbinom(14, 20, .4, lower.tail = FALSE)
```
Lo sbaglio del "$k$ invece di $k-1$" cambia la risposta di una classe intera: nel 10 aprile $P(X\ge4) = 0.3528$ mentre $P(X\ge3) = 0.5768$.

### 21.4 Quando il testo chiede "individuare una distribuzione appropriata"

Bisogna **dire perché**, in una frase, prima di calcolare. Esempi pronti:

- «Il numero di messaggi in un'ora è un conteggio di eventi che si verificano con **tasso costante** e indipendenti gli uni dagli altri: è il modello canonico della **Poisson**.» (25 giu, 10 apr)
- «Le 12 consegne sono un **numero fisso di prove indipendenti**, ciascuna con probabilità di errore $p = 0.061$: il conteggio degli errori segue la **binomiale** $\mathrm{Bin}(12, 0.061)$.» (6 luglio)
- Nota la coda: $\mathrm{Bin}(12, 0.061)$ ha media $0.732$, quindi $P(\ge2) = 0.131$ è un evento raro, coerente con la disuguaglianza di Bernoulli $np \le 1$.

---

## 22. Riepilogo Comandi Principali

```r
# ===== VARIABILI ALEATORIE =====
sum(x * p)                                   # valore atteso (discreto)
integrate(function(x) x * f(x), a, b)$value  # valore atteso (continuo)
sum((x - mu)^2 * p)                          # varianza (discreto)
integrate(function(x) (x - mu)^2 * f(x), a, b)$value   # varianza (continuo)

# ===== DISTRIBUZIONI NOTE =====
# Prefissi: d = densità/massa, p = CDF, q = quantile, r = simulazione

# NORMALE: norm(x, mean, sd)
dnorm(1.96)              # densità in x=1.96
pnorm(1.96)              # P(X ≤ 1.96)
1 - pnorm(1.96)          # P(X > 1.96)
pnorm(b) - pnorm(a)      # P(a < X ≤ b)
qnorm(0.975)             # quantile 97.5%
rnorm(100, mean = 0, sd = 1)

# BINOMIALE: binom(x, size, prob)
dbinom(5, 10, 0.3)       # P(X = 5)
pbinom(5, 10, 0.3)       # P(X ≤ 5)
1 - pbinom(4, 10, 0.3)   # P(X ≥ 5)
qbinom(0.5, 10, 0.3)     # mediana
rbinom(100, 10, 0.3)

# POISSON: pois(x, lambda)
dpois(3, lambda = 2)     # P(X = 3)
ppois(3, 2)              # P(X ≤ 3)
qpois(0.9, 2)            # 90° percentile
rpois(100, 2)

# APPROSSIMAZIONE BINOMIALE → POISSON (n>20, p<0.05)
lambda <- n * p          # parametro di Poisson
1 - pbinom(4, n, p)      # P(X ≥ 5) binomiale
1 - ppois(4, lambda)     # P(X ≥ 5) poisson

# UNIFORME: unif(x, min, max)
dunif(0.5, 0, 1)         # densità
punif(0.7, 0, 1)         # P(X ≤ 0.7)
qunif(0.5, 0, 1)         # mediana
runif(100, 0, 1)

# ESPONENZIALE: exp(x, rate)
dexp(2, rate = 0.5)      # densità
pexp(2, 0.5)             # P(X ≤ 2)
qexp(0.9, 0.5)           # 90° percentile
rexp(100, 0.5)
```

---

## 23. Esercizi Finali (prova tu)

1. **Variabile continua:** $R_X = [0,1]$, $f_X(x) = 3x^2$. Calcolare $\operatorname{Var}(X)$.
2. **Lotterie:** acquisti un biglietto di ciascuna di 50 lotterie con $p = 1/100$ per vincere. $X \sim \mathrm{Bin}(50, 0.01)$. Calcolare $P(\text{almeno una vittoria})$, $P(\text{esattamente una vittoria})$, $P(\text{almeno due vittorie})$; confrontare il terzo punto con un'approssimazione normale.
3. **Voli Milano–New York:** durata $X \sim N(500, 625)$ min.
   - $P(\text{meno di 9 h} = 540 \text{ min})$;
   - $P(\text{più di 8.5 h} = 510 \text{ min})$;
   - percentuale di aerei tra 470 e 520 min;
   - rappresentare la funzione di ripartizione.
4. **Componenti elettronici:** tasso di difettosità 2%, lotto di 100 componenti. $P(X = 3)$, $P(X \le 5)$; simulare 1000 lotti e verificare.
5. **Tempo di attesa:** $X \sim \mathrm{Exp}(\lambda)$ con $E[X] = 5 \Rightarrow \lambda = 0.2$.
   - $P(X < 3)$;
   - $P(4 \le X \le 8)$;
   - tempo superato solo dal 10% dei clienti (90° percentile).
6. **Test diagnostico:** sensibilità 95%, specificità 90%, prevalenza 1%. Se il test è positivo, probabilità di essere malati (usare Bayes!).
7. **Call center:** $\lambda = 20$ chiamate/h, pausa di 30 min ($\lambda = 10$).
   - $P(\text{esattamente 15 chiamate})$;
   - $P(\text{più di 12 chiamate})$;
   - simulare 100 pause pranzo.
8. **Azienda:** vita media 1000 h con $\sigma = 100$, testati 50 prodotti.
   - distribuzione della vita media campionaria;
   - $P(\bar{X} < 980)$;
   - se osservo $\bar{X} = 970$, quanto è plausibile l'affermazione?

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Machine Learning/Probabilità]]
- [[Machine Learning/Classificatori Bayesiani]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
