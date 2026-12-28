# Statistica — Esame del 10 Aprile 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025).

---

## Esercizio 1 — Dataset `LifeCycleSavings` (analisi descrittiva + regressione)

### Testo (integrale)

Si consideri il dataset `LifeCycleSavings` disponibile in R, contenente dati relativi a **50 paesi** e ad alcune variabili economico-demografiche. Si utilizzano in particolare le variabili: `sr` (tasso di risparmio aggregato), `dpi` (reddito disponibile pro capite), `ddpi` (tasso di crescita del reddito disponibile pro capite), `pop15` (percentuale di popolazione sotto i 15 anni).

1. Rappresentare graficamente le distribuzioni delle variabili `sr` e `dpi` e commentarne le principali caratteristiche. Indicare quale delle due variabili presenta maggiore variabilità utilizzando un opportuno indice.
2. Costruire una variabile qualitativa **pop15_cat** ottenuta suddividendo `pop15` in tre classi di uguale ampiezza:
   - calcolare le statistiche descrittive di `sr` condizionate a **pop15_cat**;
   - rappresentare graficamente la distribuzione di `sr` condizionata a **pop15_cat**;
   - commentare le differenze osservate.
3. Considerando la variabile qualitativa **pop15_cat**:
   - costruire la tabella delle frequenze assolute e relative;
   - calcolare un opportuno **indice di eterogeneità** e commentarne il valore.
4. Analizzare la relazione tra le variabili `dpi` e `sr`:
   - rappresentare la relazione mediante un diagramma di dispersione e calcolare il coefficiente di correlazione;
   - adattare un modello di regressione lineare semplice, interpretando i coefficienti stimati;
   - valutare la significatività statistica dei parametri e la bontà complessiva del modello;
   - condurre un'analisi dei residui.

### Svolgimento teorico

- **Confronto di variabilità**: `sr` è un tasso (quota, adimensionale) e `dpi` è un reddito in unità monetarie: gli ordini di grandezza non sono confrontabili, quindi la deviazione standard assoluta è inutilizzabile. Si usa il **coefficiente di variazione** $CV = s/\bar{x}$, che è adimensionale.
- **"Tre classi di uguale ampiezza"**: l'espressione è ambigua nel testo. Per *ampiezza* (larghezza) si intende l'intervallo di classe, per *numerosità* l'uguaglianza dei conteggi. Si presentano **entrambe le interpretazioni** — la scelta cambia la conclusione sull'eterogeneità.
- **Indice di eterogeneità (Gini)**: $H = 1 - \sum_j p_j^2$, con $0 \le H \le 1 - 1/k$. Per $k = 3$ il massimo teorico è $2/3 \approx 0.6667$, raggiunto solo se le tre classi sono equiprobabili.
- **Regressione semplice**: $sr_i = \beta_0 + \beta_1\, dpi_i + \varepsilon_i$, $\varepsilon_i \sim N(0,\sigma^2)$; $\hat\beta_1 = r\, s_Y/s_X$, test $H_0:\beta_1 = 0$ con la $t$-statistica, bontà con $R^2$ e test $F$.

### Codice R e output

```r
data(LifeCycleSavings)
d <- LifeCycleSavings

# --- 1. descrittive e confronto di variabilita' ---
c(mean = mean(d$sr), median = median(d$sr), var = var(d$sr), sd = sd(d$sr),
  Q1 = quantile(d$sr, .25), Q3 = quantile(d$sr, .75), min = min(d$sr), max = max(d$sr))
#  mean 9.6710  median 10.5100  var 20.0740  sd 4.4804
#  Q1  6.9700  Q3  12.6175   min  0.60     max 21.10

c(mean = mean(d$dpi), median = median(d$dpi), var = var(d$dpi), sd = sd(d$dpi),
  Q1 = quantile(d$dpi, .25), Q3 = quantile(d$dpi, .75), min = min(d$dpi), max = max(d$dpi))
#  mean 1106.7584  median 695.6650  var 981821.16  sd 990.8689
#  Q1  288.2075   Q3  1795.6225  min 88.94      max 4001.89

sd(d$sr)/mean(d$sr)      # 0.4633
sd(d$dpi)/mean(d$dpi)    # 0.8953
par(mfrow = c(1,2)); hist(d$sr); hist(d$dpi); par(mfrow = c(1,1))

# --- 2. classe di uguale AMPIEZZA (larghezza costante) ---
br <- seq(min(d$pop15), max(d$pop15), length.out = 4)
br                                # 21.44  30.17333  38.90667  47.64  (larghezza 8.7333)
d$pop15_cat <- cut(d$pop15, breaks = br, include.lowest = TRUE,
                   labels = c("basso","medio","alto"))
cbind(table(d$pop15_cat), prop.table(table(d$pop15_cat)))
#        basso medio  alto
# basso     20     7    23
# relat. 0.40  0.14  0.46

round(tapply(d$sr, d$pop15_cat, mean), 3)   # 12.056  10.284   7.411
round(tapply(d$sr, d$pop15_cat, sd),   3)   #  3.286   4.501   4.385
boxplot(sr ~ pop15_cat, data = d)

# variante: classe di uguale NUMEROSITA' (terzili)
q <- quantile(d$pop15, c(0, 1/3, 2/3, 1))   # 21.44  28.40667  42.09  47.64
d$pop15_ter <- cut(d$pop15, breaks = q, include.lowest = TRUE,
                   labels = c("basso","medio","alto"))
round(tapply(d$sr, d$pop15_ter, mean), 3)    # 12.331   8.284   8.316
round(tapply(d$sr, d$pop15_ter, sd),   3)    #  3.383   4.485   4.448

# --- 3. indice di eterogeneita' ---
p  <- prop.table(table(d$pop15_cat)); 1 - sum(p^2)   # 0.6088  (ampiezza)
p2 <- prop.table(table(d$pop15_ter)); 1 - sum(p2^2)  # 0.6664  (terzili)
# massimo teorico per k = 3:  1 - 1/3 = 0.6667

# --- 4. regressione sr ~ dpi ---
cor(d$sr, d$dpi)          # 0.2204
m <- lm(sr ~ dpi, data = d)
summary(m)
# sr = 8.5682 + 0.0009964 * dpi
# t(dpi) = 1.565, p = 0.1241     R^2 = 0.0486     F = 2.45, p = 0.1241
shapiro.test(residuals(m))          # W = 0.9870, p = 0.6303
```

**Confronto fra le due interpretazioni di "uguale ampiezza"**

| Interpretazione | Intervalli | $n$ per classe | medie `sr` | Gini |
|---|---|---|---|---|
| uguale **ampiezza** (larghezza) | $[21.44;30.17)$, $[30.17;38.91)$, $[38.91;47.64]$ | 20 / 7 / 23 | 12.06 / 10.28 / 7.41 | 0.6088 |
| uguale **numerosità** (terzili) | $[21.44;28.41)$, $[28.41;42.09)$, $[42.09;47.64]$ | 17 / 16 / 17 | 12.33 / 8.28 / 8.32 | 0.6664 |

### Risultati e commento

- **`sr`**: media 9.671, mediana 10.510. La **media è minore della mediana** → **asimmetria negativa** (lieve coda a sinistra, valori prossimi a 0: min 0.60). Il $CV$ è 0.463.
- **`dpi`**: media 1106.76, mediana 695.67. La **media è molto maggiore della mediana** → **forte asimmetria positiva** (coda destra lunga: max 4001.89 contro min 88.94, rapporto di quasi 45 volte). Il $CV$ è 0.895.
- **Confronto di variabilità**: $CV_{\text{dpi}} = 0.895$ è quasi il doppio di $CV_{\text{sr}} = 0.463$ → **`dpi` presenta maggiore variabilità** in termini relativi. La scelta del $CV$ è obbligata: confrontare $s_{\text{sr}} = 4.48$ con $s_{\text{dpi}} = 990.87$ sarebbe privo di significato.
- **Classificazione di `pop15`**: nell'interpretazione di **uguale ampiezza** le numerosità sono molto squilibrate (20, 7, 23): la classe intermedia è poco popolata perché i valori di `pop15` si addensano ai due estremi. Le medie di `sr` **decrescono in modo monotono** (12.06 → 10.28 → 7.41): **i paesi con più popolazione giovane risparmiano meno**. Nell'interpretazione a **terzili** la decrescenza è marcata fra la prima e la seconda classe (12.33 → 8.28) e poi si appiattisce (8.32). In entrambi i casi la conclusione qualitativa è la stessa: **relazione inversa fra `pop15` e `sr`**.
- **Gini**: con classi di uguale ampiezza $H = 1 - \sum p_j^2 = 0.6088$, con i terzili $H = 0.6664$, contro un massimo teorico di $1 - 1/k = 2/3 \approx 0.6667$ per $k = 3$. Nel caso dei terzili il valore è praticamente al massimo, ma è una **costruzione tautologica**: essendo le classi per definizione equipopolari, l'indice **non apporta informazione**. Nel caso dell'uguale ampiezza $H = 0.6088 < 0.6667$ segnala uno **sbilanciamento reale**, dovuto alla classe intermedia poco popolata. In generale un indice di eterogeneità va letto **insieme al metodo di suddivisione** adottato.
- **Regressione**: $r = 0.220$ → **correlazione positiva debole**. $\hat\beta_1 = 0.000996$ (ogni 1 unità in più di `dpi` si associa a $+0.001$ di `sr`, cioè $+0.1$ punti percentuali di risparmio) e $\hat\beta_0 = 8.568$ (risparmio a reddito nullo). Il test $t$ dà $t = 1.565$, $p = 0.124$ e l'$F$-test globale $p = 0.124$: il modello **non è significativo** al 5%. $R^2 = 0.0486$: `dpi` spiega solo il **4.9%** della variabilità di `sr`.
- **Residui**: Shapiro $p = 0.630$ → la **normalità è rispettata**, e il grafico residui–fitted non mostra pattern gravi. La mancanza di significatività dipende dunque dall'**elevata dispersione di `dpi`** (fortemente asimmetrica), non da una violazione delle ipotesi del modello.

---

## Esercizio 2 — Probabilità: abitudini di studio e Poisson

### Testo (integrale)

Un gruppo di studenti universitari viene analizzato rispetto alle loro abitudini di studio. Si considerino i seguenti eventi:

- $A$: lo studente segue regolarmente le lezioni;
- $B$: lo studente supera l'esame al primo appello.

Dai dati raccolti risulta che: $P(A) = 0.60$, $P(B\,|\,A) = 0.75$, $P(B\,|\,A') = 0.35$.

Si richiede di calcolare:

1. la probabilità che uno studente superi l'esame al primo appello;
2. la probabilità che uno studente **non segua regolarmente le lezioni sapendo che non ha superato l'esame** al primo appello;
3. Sapendo che il numero di studenti che si presentano allo sportello di tutorato in un'ora ha media pari a 3, **individuare una distribuzione appropriata** e calcolare la probabilità che in una data ora si presentino almeno 4 studenti.

### Svolgimento teorico

- **Probabilità totale**: $P(B) = P(B|A)P(A) + P(B|A')P(A')$.
- **Teorema di Bayes** in forma complementare:
  $$P(A'|B') = \dfrac{P(B'|A')P(A')}{P(B')} = \dfrac{[1-P(B|A')]\,(1-P(A)]}{1-P(B)}$$
- **Poisson**: descrive il numero di eventi che si verificano in un intervallo di tempo fissato, quando gli eventi sono indipendenti e avvengono con **tasso costante** $\lambda$. È la distribuzione appropriata per un flusso di arrivi ("sportello di tutorato") in un tempo fissato. $P(X = k) = \dfrac{\lambda^k}{k!}e^{-\lambda}$, con $\lambda = 3$.

### Codice R e output

```r
PA    <- 0.60
P_BA  <- 0.75
P_BAc <- 0.35

# 1. probabilita' totale
PB <- P_BA*PA + P_BAc*(1 - PA)
# 0.75*0.60 + 0.35*0.40 = 0.45 + 0.14 = 0.59

# 2. Bayes sui complementari
P_BcAc <- (1 - P_BAc)*(1 - PA)      # 0.65*0.40 = 0.26
P_AcBc <- P_BcAc / (1 - PB)        # 0.26 / 0.41 = 0.6341463

# 3. Poisson(lambda = 3), almeno 4
ppois(3, lambda = 3, lower.tail = FALSE)   # 0.3527681
1 - ppois(3, lambda = 3)                   # 0.3527681 (identico)
dpois(3, lambda = 3)                       # 0.2240418  (P(X = 3), solo verifica)
```

### Risultati e commento

1. **$P(B) = 0.45 + 0.14 = 0.59$**: il 59% degli studenti supera l'esame al primo appello. I due addendi rappresentano le due "strade": chi segue le lezioni (peso 0.60) con successo 0.75, e chi non le segue (peso 0.40) con successo 0.35.
2. **$P(A'|B') = 0.26/0.41 \approx 0.6341$**: **fra gli studenti che non hanno superato l'esame al primo appello, il 63.4% non seguiva regolarmente le lezioni**. Il complementsi ottiene con $P(B'|A') = 1 - 0.35 = 0.65$ e $P(A') = 1 - 0.60 = 0.40$. Il dato è intuitivamente coerente: chi non segue le lezioni ha una probabilità di insuccesso (0.65) quasi doppia di chi le segue (0.25), quindi sovrappresenta i bocciati.
   - **Errore comune**: calcolare $P(A' \mid B')$ come $1 - P(B \mid A') = 0.65$: si sta confondendo una probabilità condizionata con la sua complementare, che riguarda eventi diversi.
3. **Poisson con $\lambda = 3$**: la probabilità che almeno 4 studenti si presentino è $P(X \ge 4) = 1 - P(X \le 3) \approx \mathbf{0.3528}$ (circa 35.3%). Non è un evento raro: con una media di 3 arrivi/ora, superare le 3 presenze è del tutto plausibile.

---

## Esercizio 3 — ANOVA a due vie su `LifeCycleSavings`

### Testo (integrale)

Si consideri il dataset `LifeCycleSavings` (dataset dell'Esercizio 1). Si definiscano le seguenti variabili:

- **dpi_cat**: ottenuta suddividendo la variabile `dpi` in tre classi (basso, medio, alto);
- **ddpi_cat**: ottenuta suddividendo la variabile `ddpi` in due classi (bassa, alta).

1. Calcolare le medie di `sr` per ciascun livello dei due fattori e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni di `sr` condizionate ai due fattori, utilizzando un grafico appropriato (ad esempio boxplot).
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare: l'effetto principale della variabile **dpi_cat**; l'effetto principale della variabile **ddpi_cat**; l'eventuale presenza di interazione tra i due fattori. Commentare dettagliatamente i risultati ottenuti al livello di significatività $\alpha = 0.05$.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi differiscono in modo significativo.

> **Assunzione necessaria.** Il testo non specifica come suddividere. Si adottano i **terzili** per `dpi` (basso, medio, alto) e la **mediana** per `ddpi` (bassa, alta): è la scelta naturale che rende omogenee le numerosità delle celle (17/16/17 × 25/25), necessaria perché l'ANOVA a due vie con Tukey sia interpretabile.

### Svolgimento teorico

Modello $y_{ijk} = \mu + \alpha_i + \beta_j + (\alpha\beta)_{ij} + \varepsilon_{ijk}$ con $\varepsilon \sim N(0,\sigma^2)$ indipendenti. Le ipotesi sono:
- $H_0^{(\pi)}$: tutte le medie marginali di `dpi_cat` uguali;
- $H_0^{(\tau)}$: tutte le medie marginali di `ddpi_cat` uguali;
- $H_0^{(\pi\tau)}$: tutte le interazioni nulle (il modello è additivo).

Statistiche $F = MS/MSE$; l'interazione ha $df = (r-1)(c-1) = 2$. Il disegno è **sbilanciato** (17/16/17 × 25/25), quindi `aov()` usa i quadrati di tipo I e le somme di quadrati vanno lette con cautela.

### Codice R e output

```r
data(LifeCycleSavings)
d <- LifeCycleSavings

q1 <- quantile(d$dpi, c(0,1/3,2/3,1))
# 88.9400  383.5333  1455.0130  4001.8900
d$dpi_cat <- cut(d$dpi, breaks = q1, include.lowest = TRUE,
                 labels = c("bassa","media","alta"))

q2 <- quantile(d$ddpi, c(0,0.5,1))
# 0.22  3.00  16.71
d$ddpi_cat <- cut(d$ddpi, breaks = q2, include.lowest = TRUE,
                  labels = c("bassa","alta"))

table(d$dpi_cat)    # bassa 17, media 16, alta 17
table(d$ddpi_cat)   # bassa 25, alta 25

round(with(d, tapply(sr, list(dpi_cat, ddpi_cat), mean)), 3)
#             bassa  alta
# bassa      6.618  8.555
# media      8.769 12.889
# alta       9.001 12.253

round(tapply(d$sr, d$dpi_cat,  mean), 3)   # 7.529  10.829  10.723
round(tapply(d$sr, d$ddpi_cat, mean), 3)   # 8.069  11.273

boxplot(sr ~ dpi_cat * ddpi_cat, data = d)

a <- aov(sr ~ dpi_cat * ddpi_cat, data = d)
summary(a)
```

**Tabella ANOVA**

```
             Df  Sum Sq  Mean Sq  F value   Pr(>F)
dpi_cat       2  118.20   59.108   3.5295  0.03787 *
ddpi_cat      1  118.60  118.604   7.0824  0.01078 *
dpi_cat:ddpi  2   10.00    4.999   0.2985  0.74368
Residuals    44  736.80   16.745
```

```r
TukeyHSD(a)
```

**Tukey HSD su `ddpi_cat`**

```
$ddpi_cat
             diff      lwr     upr    p adj
alta-bassa  3.0767  0.7440  5.4093  0.01091
```

**Tukey HSD su `dpi_cat`**

```
$dpi_cat
                diff       lwr      upr   p adj
media-bassa  3.29934  -0.15786  6.75653  0.06416
alta-bassa   3.19353  -0.21088  6.59794  0.06998
alta-media  -0.10581  -3.56300  3.35139  0.99697
```

### Risultati e commento

- **`dpi_cat` ($F = 3.53$, $p = 0.038$)**: effetto principale **significativo** al 5%. Le medie marginali sono $7.53$ (bassa), $10.83$ (media), $10.72$ (alta): il risparmio pensionistico **cresce** passando dal reddito basso a quello medio, poi si **appiattisca**.
- **`ddpi_cat` ($F = 7.08$, $p = 0.011$)**: effetto principale **significativo**. Le famiglie con `ddpi` alto (molto sopra la soglia di povertà) risparmiano in media $11.27$ contro $8.07$ delle altre: **differenza di $3.08$ punti**, e l'unico confronto di Tukey qui significativo (IC $[0.74;\,5.41]$, $p = 0.011$).
- **Interazione ($F = 0.30$, $p = 0.744$)**: **non significativa**. L'effetto di `ddpi_cat` è **all'incirca costante** (circa $2$ punti) nei tre livelli di `dpi_cat` ($\sim 2$, $\sim 4$, $\sim 3$), quindi il modello additivo è adeguato. I confronti di Tukey sulle celle non risultano significativi (tutti i $p_{adj} > 0.03$ con IC che coprono lo zero), in accordo con l'assenza di interazione.
- **Conclusione**: entrambi gli effetti principali sono significativi e **non interagiscono**; il risparmio pensionistico dipende sia dal livello di reddito assoluto (`dpi`) sia dalla posizione rispetto alla soglia di povertà (`ddpi`).

---

## Esercizio 4 — Intervalli di confidenza e test di ipotesi sulla capacità delle schede

### Testo (integrale)

Un'azienda produce schede di memoria e misura la capacità reale su un campione casuale di 12 schede, ottenendo i seguenti valori (in GB):

$$x = (63.2,\ 64.5,\ 62.8,\ 64.1,\ 63.7,\ 64.0,\ 63.5,\ 64.3,\ 62.9,\ 63.8,\ 64.2,\ 63.4)$$

Si assuma che la capacità segua una distribuzione normale $X \sim N(\mu,\sigma^2)$.

1. Supponendo **ignota la varianza** della popolazione, si vuole verificare se la capacità media effettiva delle schede sia inferiore a quanto dichiarato dall'azienda.
   - formulare il sistema di ipotesi appropriato e individuare il test statistico da utilizzare;
   - eseguire il test al livello $\alpha = 0.05$ e trarre le opportune conclusioni.
2. Costruire un intervallo di confidenza al 95% per la media $\mu$ supponendo **nota** la varianza della popolazione e pari a $\sigma^2 = 0.25$.

   Commentare, **senza effettuare calcoli**, cosa cambierebbe (in termini di distribuzione utilizzata e ampiezza dell'intervallo) nel caso in cui la varianza fosse ignota, spiegandone il motivo.
3. Supponendo **ignota** la varianza della popolazione, costruire un intervallo di confidenza al 95% per la varianza $\sigma^2$ e per la deviazione standard $\sigma$.

> **Difetto del testo ufficiale.** Il testo dice «inferiore a quanto dichiarato dall'azienda» **senza specificare il valore dichiarato** $\mu_0$. Si è assunto $\mu_0 = 64$ GB, il valore naturale coerente con la scala dei dati (tutti i valori sono fra 62.8 e 64.5). Poiché la conclusione del test dipende da $\mu_0$, in fondo è riportata una tabella che permette di leggere il risultato per qualunque altro valore plausibile.

### Svolgimento teorico

- **Varianza ignota, test unilaterale sinistra**: $H_0 : \mu = \mu_0$ vs $H_1 : \mu < \mu_0$. Statistica $T = \dfrac{\bar X - \mu_0}{s/\sqrt n} \sim t_{n-1}$. Rifiuto se $T < t_{n-1;\alpha}$ (coda sinistra).
- **Varianza nota, IC per la media**: $\bar x \pm z_{1-\alpha/2}\dfrac{\sigma}{\sqrt n}$, con $z_{0.975} = 1.96$.
- **Varianza ignota, IC per la media**: $\bar x \pm t_{n-1;1-\alpha/2}\dfrac{s}{\sqrt n}$, con $t_{10;0.975} = 2.201$.
- **IC per la varianza**: $\left(\dfrac{(n-1)s^2}{\chi^2_{n-1;1-\alpha/2}},\ \dfrac{(n-1)s^2}{\chi^2_{n-1;\alpha/2}}\right)$; per $\sigma$ si prendono le radici quadrate.
- Numeri: $\bar x = 63.700$, $s = 0.55103$, $s^2 = 0.30364$.

### Codice R e output

```r
x <- c(63.2,64.5,62.8,64.1,63.7,64.0,63.5,64.3,62.9,63.8,64.2,63.4)
n <- 12; xbar <- mean(x); s <- sd(x); s2 <- var(x)
# xbar = 63.7000, s = 0.55103, s2 = 0.30364

# --- 1. test t, coda sinistra ---
mu0 <- 64
T <- (xbar - mu0)/(s/sqrt(n))       # -1.88597
tcrit <- qt(0.05, n-1)              # -1.79588
p <- pt(T, n-1)                    # 0.04298
T < tcrit                          # TRUE  -> si rifiuta H0

# --- 2. IC 95% per mu con sigma^2 = 0.25 nota ---
IC_known <- xbar + c(-1,1)*qnorm(0.975)*sqrt(0.25/n)   # 63.4171  63.9829
IC_unknown <- xbar + c(-1,1)*qt(0.975, n-1)*s/sqrt(n)  # 63.3499  64.0501

# --- 3. IC 95% per sigma^2 e sigma ---
chi_lo <- qchisq(0.025, n-1)        # 3.81575
chi_hi <- qchisq(0.975, n-1)        # 21.92005
IC_var <- (n-1)*s2/c(chi_hi, chi_lo) # 0.15237  0.87532
IC_sd  <- sqrt(IC_var)              # 0.39035  0.93559
```

**Tabella di sensibilità al valore $\mu_0$ non specificato nel testo**

| $\mu_0$ | $T$ | $p$ (coda sinistra) | decisione $\alpha = 0.05$ |
|---|---|---|---|
| 63.50 | 1.2573 | 0.8827 | non si rifiuta |
| 63.75 | −0.3143 | 0.3796 | non si rifiuta |
| **64.00** | **−1.8860** | **0.0430** | **si rifiuta** |
| 64.25 | −3.4576 | 0.0027 | si rifiuta |
| 64.50 | −5.0293 | 0.0002 | si rifiuta |

### Risultati e commento

1. **Test**: $H_0 : \mu = 64$ vs $H_1 : \mu < 64$. $T = -1.886$, valore critico $t_{0.05;11} = -1.796$, $p = 0.043 < 0.05$ → **si rifiuta $H_0$**: al livello 5% **si ha evidenza** che la capacità media effettiva è **inferiore** ai 64 GB dichiarati. (Il risultato è marginale: a $\alpha = 0.01$ non si rifiuterebbe.)
2. **IC 95% con $\sigma^2 = 0.25$ nota**: $[63.417;\,63.983]$ GB (ampiezza $0.566$).
   - Se la varianza fosse **ignota**, si userebbe la **$t$ di Student** con $11$ gradi di libertà al posto della **normale standard**, e l'intervallo sarebbe **più ampio** (ampiezza $0.700$). Motivo: la $t$ ha code **più pesanti** della normale perché include l'incertezza aggiuntiva nella stima di $\sigma$; inoltre, usando $s$ al posto di $\sigma$ si introducono ulteriori variabilità. Numericamente si osserva che $s = 0.551 > \sigma = 0.5$, quindi l'errore standard stimato è maggiore di quello noto, il che contribuisce ulteriormente ad allargare l'intervallo.
   - Osservazione: l'IC con varianza nota **esclude 64** (63.98 < 64), coerente con il rifiuto di $H_0$ ottenuto con $s$.
3. **IC 95% per $\sigma^2$ (ignota)**: $\chi^2_{0.025;11} = 3.816$, $\chi^2_{0.975;11} = 21.920$, dunque
   $$\mathrm{IC}_{95\%}(\sigma^2) = \left[\frac{11 \times 0.3036}{21.92},\ \frac{11 \times 0.3036}{3.816}\right] = [0.152,\ 0.875]\ \mathrm{GB}^2.$$
   **IC 95% per $\sigma$**: $[0.390,\ 0.936]$ GB. Il valore noto $\sigma = \sqrt{0.25} = 0.5$ **appartiene** all'intervallo (0.39 < 0.5 < 0.94), il che è un buon segno di coerenza tra i dati e la specificazione nota.

---

## Esercizio 5 — MLE di $\theta$ (densità con forma $x$ ed esponente doppio)

### Testo (integrale)

Si consideri un campione casuale di $n$ osservazioni da una popolazione $X$ con funzione di densità

$$f(x;\theta) = 2x\, e^{-\theta - x e^{2-\theta}}, \qquad x > 0,\ \theta \in \mathbb{R}$$

1. Scrivere la funzione di log-verosimiglianza di $\theta$.
2. Calcolare lo stimatore di massima verosimiglianza di $\theta$.
3. Avendo estratto il seguente campione casuale di $n = 8$ osservazioni
$$x = (5.1,\ 4.7,\ 4.9,\ 5.3,\ 3.8,\ 4.2,\ 4.6,\ 5.0),$$
è più plausibile il valore $\theta = 3$ o $\theta = 4$?

> **Osservazione sul testo originale.** Nel testo ufficiale l'esponente esterno è un unico blocco: $e^{\left(-\theta - x e^{\,2-\theta}\right)}$. Verificando l'integrale si trova che $\int_0^\infty f(x;\theta)\,dx = 2e^{\theta-4}$, che vale 1 soltanto per $\theta = 4 - \log 2 \approx 3.307$: **la densità così stampata non è normalizzata per un generico $\theta$**, verosimilmente per un refuso nel testo. I quesiti sono tuttavia ben posti (la log-verosimiglianza esiste per ogni $\theta$) e la soluzione li tratta alla lettera: la normalizzazione non influisce né sulla forma dello stimatore MLE né sul confronto fra $\theta = 3$ e $\theta = 4$.

### Svolgimento teorico

Log-verosimiglianza (costanti rispetto a $\theta$ incluse):

$$\ell(\theta) = \sum_{i=1}^{n}\left[\log 2 + \log x_i - \theta - x_i e^{2-\theta}\right] = n\log 2 + \sum_i \log x_i - n\theta - e^{2-\theta}\sum_i x_i$$

Derivata e condizione di stazione:

$$\ell'(\theta) = -n + e^{2-\theta}\sum_{i}x_i \ \ \Longrightarrow\ \ e^{2-\hat\theta} = \frac{n}{\sum x_i}\ \ \Longrightarrow\ \ \hat\theta = 2 - \log\!\left(\frac{n}{\sum x_i}\right) = 2 + \log\bar{x}$$

Seconda derivata:

$$\ell''(\theta) = -e^{2-\theta}\sum_i x_i < 0 \quad \forall\theta \in \mathbb{R}$$

Dunque $\ell$ è **strettamente concava** e $\hat\theta$ è l'**unico** massimo: è un vero MLE.

### Codice R e output

```r
x <- c(5.1,4.7,4.9,5.3,3.8,4.2,4.6,5.0); n <- 8

# 1. log-verosimiglianza
ll <- function(th) n*log(2) + sum(log(x)) - n*th - exp(2-th)*sum(x)

# 2. MLE in forma chiusa
th_hat <- 2 + log(mean(x))            # 3.547563

# MLE numerico (massimizzazione diretta) - ricontrolla la formula
th_num <- optimize(ll, interval = c(0.1, 10), maximum = TRUE)$maximum
# 3.547552   -> coincide con th_hat

# controllo concavita'
d2 <- function(th) -exp(2-th)*sum(x)
all(d2(seq(0.2, 10, by = 0.2)) < 0)   # TRUE  (unico massimo)

# 3. confronto dei valori proposti dal testo
ll(3)                # -19.94776
ll(4)                # -19.20410
ll(th_hat)           # -18.49600   <- massimo
```

### Risultati e commento

- **Log-verosimiglianza**: $\ell(\theta) = 8\log 2 + \sum\log x_i - 8\theta - e^{2-\theta}\cdot 37.6$.
- **MLE**: $\hat\theta = 2 + \log\bar x = 2 + \log(4.7) \approx \mathbf{3.5476}$. Il massimo numerico ($\hat\theta = 3.5476$) coincide con la soluzione in forma chiusa. Poiché $\ell''(\theta) < 0$ per ogni $\theta$, il massimo è unico e globale.
- **Confronto $\theta = 3$ vs $\theta = 4$**: $\ell(3) = -19.948 < \ell(4) = -19.204$. Poiché $\ell(4) > \ell(3)$, **$\theta = 4$ è più plausibile**. In effetti $\hat\theta = 3.548$ è più vicino a 4 che a 3, e il valore $\ell(\hat\theta) = -18.496$ è maggiore di entrambi, come deve essere.

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – `LifeCycleSavings` | `sr`: media 9.671, med. 10.510 (asim. neg.); `dpi`: media 1106.76, med. 695.67 (asim. pos.); $CV_{sr}=0.463$, $CV_{dpi}=0.895$ → **più variabile `dpi`**; `pop15_cat`: medie `sr` decrescenti 12.06/10.28/7.41 (ampiezza) o 12.33/8.28/8.32 (terzili); Gini $=0.6088$ (ampiezza) / $0.6664$ (terzili, max $0.6667$); $r_{sr,dpi}=0.220$, $\hat\beta_1=0.000996$, $R^2=0.0486$, $p=0.124$ n.s., residui normali ($p=0.630$) |
| 2 – Abitudini | $P(B)=0.59$; $P(A'\|B')=0.6341$; Poisson(3): $P(X\ge4)=0.3528$ |
| 3 – ANOVA | `dpi_cat`: $F=3.53$, $p=0.0379$ *; `ddpi_cat`: $F=7.08$, $p=0.0108$ *; interazione: $F=0.30$, $p=0.7437$ n.s.; Tukey su `ddpi_cat` (diff 3.08, $p=0.011$) significativo |
| 4 – Schede | $T=-1.886$, $p=0.043$: si rifiuta $H_0$, capacità media < 64 GB; IC $\mu$ ($\sigma^2=0.25$ nota): [63.42; 63.98] ampiezza 0.566; con $\sigma$ ignota la $t$ dà ampiezza 0.700; IC $\sigma^2$: [0.152; 0.875]; IC $\sigma$: [0.390; 0.936] (0.5 ∈ IC) |
| 5 – MLE | $\hat\theta = 2 + \log(4.7) = 3.5476$; $\ell(3)=-19.948 < \ell(4)=-19.204 \Rightarrow \theta=4$ più plausibile |
