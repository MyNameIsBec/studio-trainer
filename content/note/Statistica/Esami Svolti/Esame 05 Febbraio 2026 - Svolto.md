# Statistica — Esame del 05 Febbraio 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- Per lo svolgimento degli esercizi è consentito l'utilizzo del software R.
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025).

---

## Esercizio 1 — Dataset `Pima.tr` (analisi descrittiva + regressione)

### Testo (integrale)

Si consideri il dataset `Pima.tr`, disponibile nel pacchetto MASS, che contiene dati clinici relativi a donne di etnia Pima, utilizzati per lo studio del diabete mellito.

Le variabili presenti nel dataset sono: `npreg` (numero di gravidanze), `glu` (concentrazione plasmatica di glucosio), `bp` (pressione arteriosa diastolica, mmHg), `skin` (spessore della plica cutanea del tricipite, mm), `bmi` (indice di massa corporea), `ped` (funzione pedigree del diabete), `age` (età, anni), `type` (presenza di diabete: Yes/No).

1. Rappresentare graficamente le distribuzioni delle variabili `bmi` e `glu` mediante opportuni grafici e commentarne le principali caratteristiche.
2. Scegliere una variabile quantitativa e suddividerla in quattro classi di uguale numerosità. Riportare gli intervalli delle classi ottenute e commentarne l'interpretazione.
3. Considerando la variabile qualitativa `type`:
   - costruire la tabella delle frequenze assolute e relative;
   - calcolare un opportuno indice di eterogeneità e commentarne il valore.
4. Confrontare la distribuzione della variabile `glu` condizionatamente a `type`, utilizzando opportuni indici descrittivi e una rappresentazione grafica adeguata. Commentare le differenze osservate.
5. Analizzare la relazione tra le variabili `glu` e `bmi`:
   - rappresentare la relazione mediante un diagramma di dispersione;
   - calcolare il coefficiente di correlazione di Pearson e commentarne segno e intensità;
   - adattare un modello di regressione lineare semplice, interpretando i coefficienti stimati;
   - valutare la significatività statistica dei parametri e la bontà complessiva del modello;
   - condurre un'analisi dei residui.

### Svolgimento teorico
- Per le distribuzioni: boxplot + istogrammi; si confronta media/mediana per l'asimmetria.
- Classi di uguale numerosità: **quartili** ($Q_1$, mediana, $Q_3$) → 4 classi ciascuna con $\sim n/4=50$ unità.
- Indice di eterogeneità di **Gini**: $H = 1-\sum_j p_j^2$ (vale 0 se concentrazione massima, massimo quando tutte le modalità sono equiprobabili).
- Regressione semplice $glu = \beta_0+\beta_1 bmi+\varepsilon$; $R^2$ e $t$-test per la significatività.

### Codice R e output
```r
library(MASS); data(Pima.tr); d <- Pima.tr
summary(d$bmi); summary(d$glu)
sd(d$bmi)                                  # 6.130 ; sd(d$glu) = 31.667
boxplot(d$bmi); boxplot(d$glu)             # distribuzioni

q <- quantile(d$glu, c(0,.25,.5,.75,1))    # 56 100 120.5 144 199
table(cut(d$glu, breaks=q, include.lowest=TRUE))
# [56,100] (100,120] (120,144] (144,199]
#    55       45       52       48

table(d$type); prop.table(table(d$type))   # No 132 (0.66) , Yes 68 (0.34)
f <- as.vector(prop.table(table(d$type)))
1 - sum(f^2)                               # 0.4488  (Gini)

tapply(d$glu, d$type, summary)             # No: med 109.5 mean 113.1 ; Yes: med 144 mean 145.1
tapply(d$glu, d$type, sd)                  # 26.64 ; 30.12
boxplot(glu ~ type, data=d)

cor(d$glu, d$bmi)                          # 0.2168
m <- lm(glu ~ bmi, data=d)
summary(m)
shapiro.test(residuals(m))                 # p = 0.0043
```

### Risultati e commento
- `bmi`: media 32.31, mediana 32.80, $Q_1=27.6$, $Q_3=36.5$, min 18.2, max 47.9 → **circa simmetrica**, leggera asimmetria negativa.
- `glu`: media 124.0, mediana 120.5, $Q_1=100$, $Q_3=144$, min 56, max 199 → **asimmetria positiva** (media > mediana), coda destra.
- **Classi di `glu`** (uguale numerosità): $[56;100]$, $(100;120]$, $(120;144]$, $(144;199]$ con numerosità 55, 45, 52, 48 (non esattamente 50 per i valori ripetuti ai quartili).
- `type`: No 132 (66%), Yes 68 (34%). **Gini $H = 0.4488$**; eterogeneità medio-alta (massimo teorico 0.5).
- **`glu` condizionata a `type`**: le donne con diabete hanno `glu` sensibilmente più alto (media **145.1** vs **113.1**, mediana 144 vs 109.5). Le due distribuzioni si sovrappongono poco: differenza marcata.
- Regressione: $r=0.217$ → **correlazione positiva debole**. $\hat\beta_0=87.79$, $\hat\beta_1=1.120$: **per ogni unità di `bmi` in più, la glicemia media cresce di ~1.12 mg/dl**. Parametri significativi ($p=0.002$), ma $R^2=0.047$: **il modello spiega solo il 4.7%** della variabilità. Residui non normali (Shapiro $p=0.004$).

---

## Esercizio 2 — Probabilità: caffè e dolcetti

### Testo (integrale)

Un bar vuole analizzare le abitudini dei clienti in merito all'acquisto di caffè e dolcetti. Dati raccolti in precedenza mostrano che:

- la probabilità che un cliente acquisti un dolcetto è 0.65;
- la probabilità che acquisti un caffè **dato che** ha già acquistato un dolcetto è 0.75;
- la probabilità che un cliente non acquisti né caffè né dolcetto è 0.10.

Sulla base di questi dati, il candidato calcoli:

1. la probabilità che un cliente acquisti sia un caffè che un dolcetto;
2. la probabilità che un cliente acquisti un dolcetto **dato che** ha acquistato un caffè;
3. la probabilità che un cliente non acquisti un caffè **dato che** non ha acquistato un dolcetto.

### Svolgimento teorico
Probabilità condizionata $P(A|B)=P(A\cap B)/P(B)$; teorema di Bayes.
- $P(C\cap D)=P(C|D)P(D)=0.75\cdot0.65$.
- Per $P(C)$: $P(C^c)=P(C^c\cap D)+P(C^c\cap D^c)$ con $P(C^c\cap D)=P(D)-P(C\cap D)$.

### Codice R e output
```r
pD <- 0.65; pCgD <- 0.75; pCcDc <- 0.10
pCD   <- pCgD*pD                    # 0.4875
pC    <- 1 - ((pD - pCD) + pCcDc)   # 0.7375
pDgC  <- pCD/pC                     # 0.6610
pCgDc <- pCcDc/(1-pD)               # 0.2857
```

### Risultati e commento
1. **$P(C\cap D)=0.4875$** (48.75% dei clienti acquista sia caffè che dolcetto).
2. **$P(D|C)=0.4875/0.7375=0.6610$**.
3. **$P(C^c|D^c)=0.10/0.35=0.2857$**: il 28.6% di chi non prende dolcetti non prende nemmeno il caffè.

---

## Esercizio 3 — ANOVA a due vie su `Pima.tr` (`glu ~ type * npreg_cat`)

### Testo (integrale)

Si consideri il dataset `Pima.tr` (Dataset esercizio 1). Si definisca una nuova variabile `npreg_cat` ottenuta suddividendo la variabile `npreg` (numero di gravidanze) in tre classi: basso, medio e alto.

Si richiede di analizzare la variabile `glu` in funzione di due fattori: `type` (Yes/No) e `npreg_cat`.

1. Calcolare le medie di `glu` per ciascun livello dei due fattori e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni di `glu` condizionate ai due fattori, utilizzando un grafico appropriato (ad esempio boxplot).
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare:
   - l'effetto principale della variabile `type`;
   - l'effetto principale della variabile `npreg_cat`;
   - l'eventuale presenza di interazione tra i due fattori.

   Riportare la tabella ANOVA completa e commentare dettagliatamente i risultati ottenuti al livello di significatività $\alpha = 0.05$.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi differiscono in modo significativo.

### Svolgimento teorico
Modello $y_{ijk}=\mu+\alpha_i+\beta_j+(\alpha\beta)_{ij}+\varepsilon_{ijk}$. Classi di `npreg` costruite con i **terzili** (bassi ≤ 33° percentile, ecc.): $[0,1]$, $[2,3]$, $[4,14]$ con numerosità 73, 65, 62. Disegno **sbilanciato**: si usa la somma dei quadrati di tipo I di `aov()`.

### Codice R e output
```r
library(MASS); data(Pima.tr); d <- Pima.tr
q <- quantile(d$npreg, c(0,1/3,2/3,1))
d$npreg_cat <- cut(d$npreg, breaks=q, include.lowest=TRUE,
                   labels=c("basso","medio","alto"))
table(d$npreg_cat)                    # basso 73, medio 65, alto 62
with(d, tapply(glu, list(type,npreg_cat), mean))
#        basso  medio  alto
# No   109.02 114.48 118.14
# Yes  151.05 135.85 144.88
boxplot(glu ~ type*npreg_cat, data=d)
m <- aov(glu ~ type * npreg_cat, data=d)
summary(m)
TukeyHSD(m)
```

**Tabella ANOVA**
```
                Df  Sum Sq  Mean Sq  F value   Pr(>F)
type             1   45822    45822   59.182  7.08e-13 ***
npreg_cat        2     471      236    0.304    0.738
type:npreg_cat   2    3063     1532    1.978    0.141
Residuals      194  150204      774
```

### Risultati e commento
- **`type` altamente significativo** ($F=59.2$, $p=7.1\times10^{-13}$): la glicemia media differisce tra diabetiche e non (media $Yes=145.1$ vs $No=113.1$).
- **`npreg_cat` non significativo** ($p=0.738$); **interazione non significativa** ($p=0.141$): l'effetto del diabete non cambia con il numero di gravidanze.
- **Tukey HSD**: solo `type` mostra differenze significative (Yes−No diff = 31.95, IC [23.76; 40.14], $p\approx 0$); nessun confronto tra classi di `npreg_cat` è significativo. Il confronto multiplo conferma che la variabile che discrimina la glicemia è la presenza di diabete.

---

## Esercizio 4 — Caffeina negli energy drink (test e intervalli)

### Testo (integrale)

Un'azienda produce energy drink e vuole verificare se la quantità media di caffeina in una bottiglia sia almeno 80 mg. Si misura la quantità di caffeina su un campione casuale di 12 bottiglie, ottenendo i seguenti valori (in mg):

$$x = (78.5,\ 81.2,\ 79.8,\ 82.0,\ 80.5,\ 79.9,\ 80.1,\ 79.7,\ 81.0,\ 78.8,\ 79.5,\ 80.3)$$

Si assume che la quantità di caffeina segua una distribuzione normale $X \sim N(\mu, \sigma^2)$. Si richiede di:

1. Testare al livello di significatività $\alpha = 0.05$ l'ipotesi
$$H_0 : \mu = 80 \quad \text{vs} \quad H_1 : \mu > 80$$
2. Costruire un intervallo di confidenza al 95% per la media $\mu$.
3. Costruire un intervallo di confidenza al 95% per la varianza $\sigma^2$ e per la deviazione standard $\sigma$.

### Svolgimento teorico
- Test unilaterale con $\sigma$ ignota: $T=(\bar X-\mu_0)/(s/\sqrt n)\sim t_{n-1}$; rifiuto se $T>t_{n-1;0.95}$.
- IC per la media: $\bar x \pm t_{n-1;0.975}\, s/\sqrt n$.
- IC per la varianza: $\left(\frac{(n-1)s^2}{\chi^2_{n-1;0.975}};\ \frac{(n-1)s^2}{\chi^2_{n-1;0.025}}\right)$; per $\sigma$ si prendono le radici.
- $\bar x = 80.1083$, $s = 1.0236$, $s^2 = 1.0477$.

### Codice R e output
```r
x <- c(78.5,81.2,79.8,82.0,80.5,79.9,80.1,79.7,81.0,78.8,79.5,80.3)
n <- 12; xbar <- mean(x); s <- sd(x)          # 80.1083 ; 1.0236
t <- (xbar-80)/(s/sqrt(n))                    # 0.3800
qt(0.95, n-1); 1-pt(t, n-1)                   # 1.7959 ; p = 0.3556
CI_mu <- xbar + c(-1,1)*qt(0.975,n-1)*s/sqrt(n)     # [79.4808 ; 80.7358]
chi_l <- qchisq(0.025,11); chi_u <- qchisq(0.975,11)
CI_s2 <- (n-1)*var(x)/c(chi_u, chi_l)         # [0.4895 ; 2.8118]
sqrt(CI_s2)                                   # [0.6996 ; 1.6768]
```

### Risultati e commento
1. **Test**: $t=0.380 < t_{0.95;11}=1.796$, **$p=0.356$** → **non si rifiuta $H_0$**: non c'è evidenza che la caffeina media sia superiore a 80 mg (dichiarazione aziendale sostenuta dai dati).
2. **IC 95% per $\mu$: $[79.48;\,80.74]$ mg** (contiene 80, coerente con il test).
3. **IC 95% per $\sigma^2$: $[0.49;\,2.81]$ mg²**, quindi **per $\sigma$: $[0.70;\,1.68]$ mg**.

---

## Esercizio 5 — MLE di $\phi=1/\theta$ (densità di Rayleigh)

### Testo (integrale)

Si consideri un campione casuale di $n$ osservazioni da una popolazione $Y$ con funzione di densità

$$f(y;\theta) = \frac{y}{\theta}\, e^{-\frac{y^2}{2\theta}}, \qquad y > 0$$

1. Scrivere la funzione di log-verosimiglianza di $\theta$.
2. Calcolare lo stimatore di massima verosimiglianza di $\phi = 1/\theta$.
3. Per quale dei due campioni seguenti il valore di $\theta = 3$ è maggiormente plausibile?

$$y_1 = (3.5,\ 2.7,\ 4.0,\ 2.9,\ 3.1,\ 2.6,\ 3.2,\ 2.4), \qquad y_2 = (5.1,\ 4.6,\ 4.3,\ 5.2,\ 3.9,\ 4.4,\ 4.2,\ 5.0)$$

### Svolgimento teorico
$$l(\theta)=\sum\log y_i-n\log\theta-\frac{\sum y_i^2}{2\theta}.$$
$$\frac{\partial l}{\partial\theta}=-\frac{n}{\theta}+\frac{\sum y_i^2}{2\theta^2}=0\;\Rightarrow\;\hat\theta=\frac{\sum y_i^2}{2n}.$$
Per la **proprietà di invarianza**: $\hat\phi=1/\hat\theta=\frac{2n}{\sum y_i^2}$. Per decidere quale campione rende $\theta=3$ più plausibile si confrontano le log-verosimiglianze $l(3)$ dei due campioni.

### Codice R e output
```r
y1 <- c(3.5,2.7,4.0,2.9,3.1,2.6,3.2,2.4)
y2 <- c(5.1,4.6,4.3,5.2,3.9,4.4,4.2,5.0)
sum(y1^2); sum(y2^2)                      # 76.32 ; 169.91
sum(y1^2)/(16); sum(y2^2)/(16)            # th_hat: 4.77 ; 10.62
ll <- function(th,y) sum(log(y))-8*log(th)-sum(y^2)/(2*th)
ll(3,y1); ll(3,y2)                        # -12.686 ; -24.958
```

### Risultati e commento
- $\hat\theta_1 = 76.32/16 = \textbf{4.77}$, $\hat\phi_1=16/76.32=\textbf{0.2096}$; $\hat\theta_2 = 169.91/16 = \textbf{10.62}$, $\hat\phi_2=\textbf{0.0942}$.
- Log-verosimiglianza a $\theta=3$: $l_{y_1}(3)=-12.69 > l_{y_2}(3)=-24.96$ → **$\theta=3$ è più plausibile per il campione $y_1$** (il suo MLE, 4.77, è il più vicino a 3).

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – Pima.tr | CV: variabilità maggiore in `glu` (sd 31.7); classi `glu`: [56,100],(100,120],(120,144],(144,199]; Gini(type)=0.449; glu media 145.1 (Yes) vs 113.1 (No); $r=0.217$, $R^2=0.047$ |
| 2 – Caffè/dolcetti | $P(C\cap D)=0.4875$; $P(D|C)=0.661$; $P(C^c|D^c)=0.286$ |
| 3 – ANOVA | type $p=7.1e-13$ ***; npreg_cat $p=0.738$ n.s.; interazione $p=0.141$ n.s.; Tukey: solo type differisce |
| 4 – Caffeina | $t=0.380$, $p=0.356$ n.r. H0; IC μ [79.48; 80.74]; IC σ² [0.49; 2.81], IC σ [0.70; 1.68] |
| 5 – MLE Rayleigh | $\hat\theta_1=4.77$, $\hat\theta_2=10.62$; θ=3 più plausibile per $y_1$ |
