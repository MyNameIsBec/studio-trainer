# Statistica — Esame del 19 Febbraio 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025).

---

## Esercizio 1 — Dataset `Boston` (analisi descrittiva + regressione)

### Testo (integrale)

Si consideri il dataset `Boston` del pacchetto MASS, contenente dati sulle abitazioni di Boston. Si utilizzano le variabili `medv` (valore delle abitazioni, in $1000), `lstat` (percentuale della popolazione con status socio-economico basso), `rm` (numero medio di stanze per abitazione) e `chas` (indicatore binario: 1 se il tratto confina con il fiume Charles, 0 altrimenti).

1. Rappresentare graficamente le distribuzioni delle variabili `medv` e `lstat` e commentare le principali caratteristiche osservate. Indicare quale delle due variabili presenta maggiore variabilità utilizzando un opportuno indice.
2. Studiare come varia il valore delle abitazioni (`medv`) in funzione della vicinanza al fiume (`chas`):
   - calcolare le statistiche descrittive di `medv` per ciascun valore di `chas`;
   - rappresentare graficamente la distribuzione di `medv` condizionata a `chas` e commentare eventuali differenze.
3. Suddividere la variabile `medv` in due classi utilizzando il 75° percentile, creando la nuova variabile binaria **high medv**.
   - Costruire la tabella di contingenza fra `chas` e **high medv**.
   - Calcolare le frequenze relative di **high medv** condizionate a `chas` e commentare se sembra esserci una relazione tra le due variabili.
4. Studiare la relazione tra `lstat` e `medv`:
   1. rappresentare la relazione con un diagramma di dispersione;
   2. calcolare il coefficiente di correlazione di Pearson e commentarne segno e intensità;
   3. adattare un modello di regressione lineare semplice; riportare i coefficienti stimati e interpretarne il significato nel contesto. Valutare la significatività statistica dei parametri e la bontà complessiva del modello;
   4. condurre un'analisi dei residui e discutere eventuali violazioni delle assunzioni.

### Svolgimento teorico
- Variabili su scale diverse ($) e % → confronto di variabilità con **coefficiente di variazione** $CV=s/\bar x$.
- `high medv`: $1$ se `medv` > $Q_3$ (75° percentile = **25**).
- Regressione semplice $medv=\beta_0+\beta_1 lstat+\varepsilon$; $H_0:\beta_1=0$ tramite $t$; bontà con $R^2$.

### Codice R e output
```r
library(MASS); data(Boston); d <- Boston
summary(d$medv); summary(d$lstat)
c(medv=sd(d$medv)/mean(d$medv), lstat=sd(d$lstat)/mean(d$lstat))
# medv 0.408 ; lstat 0.564   -> lstat più variabile

tapply(d$medv, d$chas, summary)      # chas=0: mean 22.09 ; chas=1: mean 28.44
boxplot(medv ~ chas, data=d)

q75 <- quantile(d$medv, 0.75)        # 25
high_medv <- ifelse(d$medv > q75, 1, 0)
table(d$chas, high_medv)
prop.table(table(d$chas, high_medv), 1)

cor(d$lstat, d$medv)                 # -0.7377
m <- lm(medv ~ lstat, data=d)
summary(m)
shapiro.test(residuals(m))           # p < 2.2e-16
```

**Tabella di contingenza `chas` × `high medv`**
```
           high_medv
chas         0    1
  0        363  108
  1         19   16
```
Frequenze relative condizionate: $P(\text{high}|chas=0)=0.229$, $P(\text{high}|chas=1)=0.457$.

### Risultati e commento
- `medv`: media 22.53, mediana 21.2, $Q_3=25$, max 50 → **asimmetria positiva** (coda verso valori alti); `lstat`: media 12.65, mediana 11.36, min 1.73, max 37.97 → **asimmetria positiva**.
- **`lstat` presenta maggiore variabilità relativa** ($CV=0.564$ vs 0.408).
- Le case sul fiume (`chas=1`) valgono mediamente **28.44** vs 22.09 ($1000): la distribuzione di `medv` con `chas=1` è più elevata. La probabilità di essere `high medv` è **quasi doppia** per le case sul fiume (0.457 vs 0.229) → **relazione tra `chas` e `high medv`** (verificabile con $\chi^2$).
- Regressione: $r=-0.738$ → **correlazione negativa forte**. $\hat\beta_0=34.55$, $\hat\beta_1=-0.950$: **ogni punto percentuale di `lstat` in più riduce il valore medio delle case di ~$950**; entrambi significativi ($p<2e-16$). $R^2=0.544$: `lstat` spiega il **54.4%** della variabilità di `medv`.
- **Residui**: Shapiro $p<2.2e-16$ → **normalità violata**; il pattern residui–fitted mostra eteroschedasticità e non linearità (relazione in realtà curvilinea per `lstat` alti). Le assunzioni del modello lineare non sono pienamente soddisfatte.

---

## Esercizio 2 — Probabilità: abbonamento premium e visione di film

### Testo (integrale)

Una piattaforma di streaming analizza il comportamento degli utenti rispetto a due eventi:

- $A$: l'utente ha un abbonamento premium;
- $B$: l'utente guarda almeno un film durante la settimana.

Dati raccolti mostrano che: $P(A) = 0.40$; $P(B\,|\,A) = 0.85$; $P(B\,|\,A^c) = 0.50$.

Si richiede di calcolare:

1. La probabilità che un utente guardi almeno un film durante la settimana.
2. La probabilità che un utente non abbia un abbonamento premium **sapendo che** non ha guardato alcun film.
3. Si considerino 20 utenti selezionati casualmente e si assuma indipendenza tra di loro. Calcolare la probabilità che almeno 15 di essi abbiano un abbonamento premium.

### Svolgimento teorico
- $P(B)=P(B|A)P(A)+P(B|A^c)P(A^c)$ (probabilità totale).
- Bayes: $P(A^c|B^c)=\frac{P(B^c|A^c)P(A^c)}{P(B^c)}$, con $P(B^c|A^c)=1-0.5$.
- $X=\#$premium su 20 $\sim Bin(20,0.4)$: $P(X\ge15)=1-P(X\le14)$.

### Codice R e output
```r
pB <- 0.4*0.85 + 0.6*0.5              # 0.64
pAcBc <- 0.5*0.6/(1-pB)               # 0.8333
1 - pbinom(14, 20, 0.4)               # 0.001612
```

### Risultati e commento
1. **$P(B)=0.34+0.30=0.64$**.
2. **$P(A^c|B^c)=0.30/0.36=0.8333$**: chi non guarda film è per lo più utente non-premium.
3. **$P(X\ge15)=0.0016$** (0.16%): con $p=0.4$ è un evento **molto raro** (media attesa solo 8 premium su 20).

**Errore comune:** usare $\sum_{k=15}^{20}\binom{20}{k}p^k(1-p)^{20-k}$ con $p=0.85$ invece di $p=P(A)=0.40$: la domanda 3 riguarda il premium, non la visione di film.

---

## Esercizio 3 — ANOVA a due vie su `Boston` (`medv ~ lstat_cat * rm_cat`)

### Testo (integrale)

Si consideri il dataset `Boston` (Dataset esercizio 1). Si definiscano le seguenti variabili:

- `lstat_cat`: ottenuta suddividendo la variabile `lstat` in tre classi (basso, medio, alto);
- `rm_cat`: ottenuta suddividendo la variabile `rm` in due classi (poche, molte).

Si richiede di analizzare la variabile `medv` (valore delle abitazioni) in funzione dei due fattori `lstat_cat` e `rm_cat`.

1. Calcolare le medie di `medv` per ciascun livello dei due fattori e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni di `medv` condizionate ai due fattori mediante un grafico appropriato e commentare eventuali differenze.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare:
   - l'effetto principale della variabile `lstat_cat`;
   - l'effetto principale della variabile `rm_cat`;
   - l'eventuale presenza di interazione tra i due fattori.

   Riportare la tabella ANOVA completa e commentare dettagliatamente i risultati ottenuti al livello di significatività $\alpha = 0.05$.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi differiscono in modo significativo.

### Svolgimento teorico
Classi costruite con i **quantili**: `lstat_cat` con terzili ($8.32$, $14.70$), `rm_cat` con la mediana di `rm` ($6.2085$). Modello $y_{ijk}=\mu+\alpha_i+\beta_j+(\alpha\beta)_{ij}+\varepsilon_{ijk}$; disegno sbilanciato (celle 149/20, 60/108, 44/125).

### Codice R e output
```r
library(MASS); data(Boston); d <- Boston
q <- quantile(d$lstat, c(0,1/3,2/3,1))
d$lstat_cat <- cut(d$lstat, breaks=q, include.lowest=TRUE,
                   labels=c("basso","medio","alto"))
d$rm_cat <- ifelse(d$rm > median(d$rm), "molte", "poche")
with(d, tapply(medv, list(lstat_cat,rm_cat), mean))
#            molte   poche
# basso    32.048  22.995
# medio    23.108  20.970
# alto     14.507  15.016
boxplot(medv ~ lstat_cat*rm_cat, data=d)
m <- aov(medv ~ lstat_cat * rm_cat, data=d)
summary(m)
TukeyHSD(m)
```

**Tabella ANOVA**
```
                  Df  Sum Sq  Mean Sq  F value   Pr(>F)
lstat_cat          2   22044    11022   289.42  < 2e-16 ***
rm_cat             1     573      573    15.05  0.000119 ***
lstat_cat:rm_cat   2    1057      528    13.87  1.37e-06 ***
Residuals        500   19042       38
```

### Risultati e commento
- **`lstat_cat` altamente significativo** ($F=289$, $p<2e-16$): valore medio decrescente da classe bassa (30.98) ad alta (14.88).
- **`rm_cat` significativo** ($p=0.0001$): case con molte stanze valgono di più (26.88 vs 18.19).
- **Interazione significativa** ($p=1.4e-06$): l'effetto del numero di stanze è **più forte nelle classi basse/medie di `lstat`** (per `lstat` alto il numero di stanze non cambia quasi nulla: 14.51 vs 15.02).
- **Tukey HSD**: tutte le differenze tra classi di `lstat_cat` sono significative (alto−basso = −16.09, $p\approx0$) e anche `poche−molte` (−1.78, $p=0.001$). Tra le combinazioni, sono significativi quasi tutti i confronti che coinvolgono classi diverse di `lstat_cat`; i confronti all'interno della stessa classe (`basso:poche` vs `basso:molte`...) indicano dove l'effetto `rm_cat` è assente.

---

## Esercizio 4 — Voti all'esame di Statistica (test e intervalli)

### Testo (integrale)

Si consideri un campione casuale di 10 voti (in trentesimi) ottenuti all'esame di Statistica:

$$x = (22,\ 18,\ 25,\ 30,\ 16,\ 21,\ 15,\ 24,\ 17,\ 20)$$

Si assuma che i voti provengano da una popolazione normale $X \sim N(\mu,\sigma^2)$ con $\mu$, $\sigma^2$ ignoti.

1. Testare al livello di significatività $\alpha = 0.01$ l'ipotesi
$$H_0 : \mu = 20 \quad \text{vs} \quad H_1 : \mu > 20$$
2. Supponendo ora che la varianza della popolazione sia nota e pari a $\sigma^2 = 8$, costruire un intervallo di confidenza al 95% per la media $\mu$.
3. Considerando come "sufficiente" un voto maggiore o uguale a 18, stimare la proporzione $p$ di studenti sufficienti e costruire un intervallo di confidenza al 95% per $p$ utilizzando l'approssimazione normale.

### Svolgimento teorico
- Test con $\sigma$ ignota: $T=(\bar X-20)/(s/\sqrt n)\sim t_{9}$; rifiuto se $T>t_{9;0.99}$.
- Varianza nota: $\bar x\pm z_{0.975}\sqrt{\sigma^2/n}$.
- Proporzione: $\hat p=m/n$ con $m=\#$voti $\ge18$; IC $\hat p\pm z_{0.975}\sqrt{\hat p(1-\hat p)/n}$.
- $\bar x=20.8$, $s=4.6387$.

### Codice R e output
```r
x <- c(22,18,25,30,16,21,15,24,17,20)
n<-10; xbar<-mean(x); s<-sd(x)            # 20.8 ; 4.6387
t <- (xbar-20)/(s/sqrt(n))                # 0.5455
qt(0.99, n-1); 1-pt(t, n-1)               # 2.8214 ; p = 0.2993
CI <- xbar + c(-1,1)*qnorm(0.975)*sqrt(8/10)   # [19.047 ; 22.553]
sum(x>=18)                                # 7
phat <- 7/10                              # 0.7
CIp <- phat + c(-1,1)*qnorm(0.975)*sqrt(phat*(1-phat)/10)   # [0.4160 ; 0.9840]
```

### Risultati e commento
1. **Test**: $t=0.5455 < t_{0.99;9}=2.821$, **$p=0.299$** → **non si rifiuta $H_0$**: la media dei voti non è significativamente superiore a 20 (α=0.01).
2. **IC 95% per $\mu$ (σ²=8): $[19.05;\,22.55]$**.
3. Sufficienti: $m=7$ su 10 → **$\hat p=0.70$**, **IC 95% $[0.416;\,0.984]$** (intervallo molto ampio: $n=10$ è piccolo e l'approssimazione normale è al limite).

---

## Esercizio 5 — MLE di $\lambda$ (densità Gamma di forma 3)

### Testo (integrale)

Si consideri un campione casuale di $n$ osservazioni da una popolazione $X$ con funzione di densità

$$f(x;\lambda) = \frac{1}{2\lambda^3}\, x^2\, e^{-x/\lambda}, \qquad x > 0,\ \lambda > 0$$

1. Scrivere la funzione di log-verosimiglianza di $\lambda$.
2. Calcolare lo stimatore di massima verosimiglianza di $\lambda$.
3. Avendo osservato il seguente campione di $n = 8$ osservazioni
$$x = (0.5,\ 0.8,\ 1.2,\ 0.7,\ 1.4,\ 1.5,\ 0.3,\ 0.6),$$
è più plausibile il valore $\lambda = 1.5$ o $\lambda = 2$?

### Svolgimento teorico
La densità è una $Gamma(3, 1/\lambda)$:
$$l(\lambda)=2\sum\log x_i-n\log 2-3n\log\lambda-\frac{\sum x_i}{\lambda}.$$
$$\frac{\partial l}{\partial\lambda}=-\frac{3n}{\lambda}+\frac{\sum x_i}{\lambda^2}=0\;\Rightarrow\;\hat\lambda_{MLE}=\frac{\sum x_i}{3n}=\frac{\bar x}{3}.$$

### Codice R e output
```r
x <- c(0.5,0.8,1.2,0.7,1.4,1.5,0.3,0.6)
sum(x)                 # 7
sum(x)/(3*8)           # 0.2916667
ll <- function(l) -8*log(2) - 3*8*log(l) - sum(x)/l
ll(1.5); ll(2)         # -19.943 ; -25.681
ll_full <- function(l) 2*sum(log(x)) - 8*log(2) - 3*8*log(l) - sum(x)/l
ll_full(1.5); ll_full(2)   # -24.069 ; -29.808
```

> **Attenzione — costante additiva.** La log-verosimiglianza esatta è
> $l(\lambda) = 2\sum\log x_i - n\log 2 - 3n\log\lambda - \frac{\sum x_i}{\lambda}$.
> Il termine $2\sum_i \log x_i$ dipende solo dai dati, **non da $\lambda$**: omittinglo non cambia il MLE né il confronto fra $\lambda=1.5$ e $\lambda=2$ (le differenze $l(1.5)-l(2)$ sono identiche nei due casi). Si omettere per semplicità nei calcoli numerici.

### Risultati e commento
- **$\hat\lambda_{MLE}=\bar x/3=0.2917$**.
- $l(1.5)=-19.94 > l(2)=-25.68$ → **$\lambda=1.5$ è più plausibile** (entrambi lontani dal MLE, ma 1.5 è il più vicino).

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – Boston | lstat più variabile (CV 0.564); P(high|chas=1)=0.457 vs 0.229; $r=-0.738$, $\hat\beta_1=-0.95$, $R^2=0.544$; residui non normali |
| 2 – Premium | $P(B)=0.64$; $P(A^c|B^c)=0.833$; $P(X\ge15)=0.0016$ |
| 3 – ANOVA | lstat_cat e rm_cat e interazione tutti significativi ($p<0.001$); Tukey: tutte le classi di lstat differiscono |
| 4 – Voti | $t=0.546$, $p=0.299$ n.r. H0 (α=0.01); IC μ [19.05; 22.55]; $\hat p=0.70$, IC [0.416; 0.984] |
| 5 – MLE Gamma | $\hat\lambda=0.2917$; $\lambda=1.5$ più plausibile di 2 |
