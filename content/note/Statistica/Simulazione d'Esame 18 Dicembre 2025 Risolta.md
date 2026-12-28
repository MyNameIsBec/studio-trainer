# Statistica — Simulazione d'Esame 18 Dicembre 2025 — Soluzione Completa (Prof.)

---

> Soluzioni ufficiali del docente. Per ogni esercizio: prima il codice con commenti, poi la spiegazione riga per riga di cosa fa ogni comando.

## Esercizio 1 — Dataset `mtcars`

### 1.1 Distribuzione di `mpg`

```r
data(mtcars)
n <- length(mtcars$mpg)
media_mpg   <- mean(mtcars$mpg)
mediana_mpg <- median(mtcars$mpg)

summary(mtcars$mpg)
# La media è leggermente maggiore della mediana,
# indicando una possibile lieve asimmetria positiva della distribuzione del consumo

var_mpg     <- var(mtcars$mpg) * (n-1) / n
sd_mpg      <- sqrt(var_mpg)
cv_mpg      <- sd_mpg / media_mpg * 100
# Il coefficiente di variazione pari a circa 29.5% indica una variabilità moderata
# del consumo rispetto al valore medio.

library(labstatR)
sk_mpg <- skew(mtcars$mpg)
sk_mpg
# L'indice di asimmetria pari a 0.64 indica una asimmetria positiva lieve
# della distribuzione del consumo.
# Il risultato è coerente con il fatto che la media risulta leggermente superiore alla mediana.

boxplot(mtcars$mpg,
        col = "lightgreen",
        main = "Boxplot mpg")
# Dal boxplot non emergono outliers; il baffo superiore risulta più lungo
# di quello inferiore, coerente con l'asimmetria positiva osservata.
```

**Spiegazione riga per riga:**

- `data(mtcars)`: carica in memoria il dataset `mtcars` (32 automobili, consumo in mpg).
- `n <- length(mtcars$mpg)`: salva in `n` il numero di osservazioni (32).
- `media_mpg <- mean(...)`: media campionaria del consumo ($\bar{x}$ = 20.09).
- `mediana_mpg <- median(...)`: mediana (19.2).
- `summary(mtcars$mpg)`: stampa min, quartili, mediana, media e max in un colpo solo.
- `var_mpg <- var(mtcars$mpg) * (n-1) / n`: la funzione `var()` di R restituisce la varianza **campionaria** (divide per $n-1$); moltiplicando per $(n-1)/n$ si ottiene la varianza di **popolazione** $\sigma^2$ (divide per $n$). Serve per essere coerenti con la teoria.
- `sd_mpg <- sqrt(var_mpg)`: deviazione standard di popolazione ($\sigma$ = 5.93).
- `cv_mpg <- sd_mpg / media_mpg * 100`: coefficiente di variazione in percentuale (29.5%). È un indice **relativo** di variabilità: senza unità di misura, confrontabile tra variabili diverse.
- `library(labstatR)`: carica il pacchetto con la funzione `skew()`.
- `sk_mpg <- skew(mtcars$mpg)`: calcola l'indice di **asimmetria** (skewness) e lo salva.
- `sk_mpg`: stampa il valore (0.64 > 0 → asimmetria positiva lieve).
- `boxplot(mtcars$mpg, col = "lightgreen", main = "Boxplot mpg")`: grafico a scatola e baffi del consumo. La `col` colora la scatola, `main` dà il titolo. Il baffo superiore più lungo del boxplot conferma la coda a destra.

---

### 1.2 Confronto per tipo di trasmissione (`am`)

```r
table(mtcars$am)

boxplot(mpg ~ am,
        data = mtcars,
        col = c("lightcoral", "lightblue"),
        main = "mpg per tipo di trasmissione",
        ylab = "mpg")
# Dal boxplot si osserva che le automobili con am = 1 (trasmissione manuale)
# presentano valori di consumo (mpg) mediamente più elevati rispetto a quelle
# con am = 0 (automatiche). Non si evidenziano outlier evidenti in nessuno dei due gruppi.

tapply(mtcars$mpg, mtcars$am, mean)
# Coerentemente con quanto osservato nel boxplot, la media del consumo delle
# automobili con am = 1 (24.39 mpg) risulta sensibilmente più elevata rispetto
# a quella con am = 0 (17.15 mpg), confermando una maggiore efficienza media
# delle auto manuali.

?cv

cv_corretto <- function(x){
  n <- length(x)
  sd_x <- sqrt(var(x) * (n-1)/n)
  cv <-  sd_x / mean(x)
  cv
}

tapply(mtcars$mpg, mtcars$am, var)
# Varianze dei due gruppi.

tapply(mtcars$mpg, mtcars$am, cv_corretto)
# CV pop: 0.22 (am = 0) e 0.24 (am = 1).
# Per confrontare la variabilità tra i due gruppi di auto, dato che le medie sono
# diverse, si utilizza un indice relativo come il coefficiente di variazione.
# Il CV risulta 0.22 per le auto automatiche (am = 0) e 0.24 per le manuali (am = 1),
# indicando che la variabilità relativa del consumo è leggermente maggiore per le
# auto manuali, pur rimanendo abbastanza simile tra i due gruppi.
```

**Spiegazione riga per riga:**

- `table(mtcars$am)`: tabula la frequenza delle due trasmissioni (19 automatiche, 13 manuali).
- `boxplot(mpg ~ am, data = mtcars, ...)`: boxplot del consumo **condizionato** al tipo di trasmissione. La formula `mpg ~ am` significa "mpg per ogni livello di am". `col = c(...)` colora i due boxplot diversamente; `ylab` etichetta l'asse y.
- `tapply(mtcars$mpg, mtcars$am, mean)`: applica la funzione `mean` a `mpg` **per ogni livello** di `am`. Restituisce 17.15 (automatiche) e 24.39 (manuali).
- `?cv`: apre l'aiuto della funzione `cv` del pacchetto `labstatR` (non si usa, è solo per curiosità del prof).
- `cv_corretto <- function(x){...}`: definisce una **funzione personalizzata** che calcola il CV di popolazione: `length(x)` dà $n$, `var(x)*(n-1)/n` dà la varianza di popolazione, `sqrt(...)` la sd di popolazione, poi divide per la media. Restituisce il CV come rapporto (non percentuale).
- `tapply(mtcars$mpg, mtcars$am, var)`: varianza campionaria del consumo nei due gruppi (17.6 e 38.0).
- `tapply(mtcars$mpg, mtcars$am, cv_corretto)`: applica la funzione appena definita ai due gruppi → 0.22 e 0.24.

**Perché il CV e non la sd?** Le due medie sono diverse (17.15 vs 24.39), quindi confrontare le deviazioni standard assolute sarebbe fuorviante. Il coefficiente di variazione è *relativo* alla media: si confrontano così variabilità su basi diverse. Il CV leggermente maggiore delle manuali (0.24) significa che, *proporzionalmente alla loro media*, consumano in modo più variabile.

---

### 1.3 Variabile categoriale `peso_cat` e tabella doppia

```r
mtcars$peso_cat <- cut(mtcars$wt,
                       breaks = quantile(mtcars$wt,
                                         c(0,1/3,2/3,1)),
                       include.lowest = TRUE)

table(mtcars$peso_cat, useNA = "always")

tabella <- table(mtcars$peso_cat, mtcars$cyl)
tabella
# Dalla tabella emerge una chiara associazione tra il peso dell'auto e il numero
# di cilindri. Le auto più leggere hanno principalmente 4 cilindri, quelle di peso
# medio hanno soprattutto 6 o 8 cilindri, mentre le auto più pesanti ((3.5,5.42])
# sono quasi tutte 8 cilindri.
# Questo indica che all'aumentare del peso aumenta anche il numero di cilindri.
```

**Output tabella:**

```
               4  6  8
  [1.51,2.81]  9  2  0
  (2.81,3.5]   2  5  3
  (3.5,5.42]   0  0 11
```

**Spiegazione riga per riga:**

- `cut(mtcars$wt, breaks = quantile(mtcars$wt, c(0,1/3,2/3,1)), include.lowest = TRUE)`: suddivide il peso `wt` in **intervalli**. `quantile(..., c(0,1/3,2/3,1))` calcola i tagli in corrispondenza del min, del terzile a 1/3, del terzile a 2/3 e del max: così le 3 classi hanno **pari numerosità** (terzili). `include.lowest = TRUE` include il valore minimo nella prima classe.
- `mtcars$peso_cat <- ...`: salva la variabile categorica come nuova colonna del dataframe. Il risultato è un `factor` con livelli `[1.51,2.81]`, `(2.81,3.5]`, `(3.5,5.42]`.
- `table(mtcars$peso_cat, useNA = "always")`: tabella di frequenza semplice della nuova variabile (mostra anche eventuali `NA`).
- `tabella <- table(mtcars$peso_cat, mtcars$cyl)`: **tabella di contingenza** (doppia) tra peso in classi e numero di cilindri.
- `tabella`: stampa la tabella → si legge l'associazione: leggere → 4 cilindri, pesanti → 8 cilindri.

**Interpretazione dell'associazione:** c'è una chiara relazione positiva tra peso e cilindri: le auto più leggere hanno quasi tutte 4 cilindri, quelle di peso intermedio sono miste tra 6 e 8, quelle più pesanti sono tutte 8 cilindri. All'aumentare del peso aumenta il numero di cilindri.

---

### 1.4 Regressione lineare `mpg ~ wt`

```r
plot(mtcars$wt, mtcars$mpg,
     pch = 19, col = "blue",
     xlab = "Peso (1000 lbs)", ylab = "mpg",
     main = "Relazione mpg ~ wt")
# Il diagramma di dispersione mostra una chiara relazione negativa tra il peso
# e il consumo: all'aumentare del peso, il consumo (mpg) diminuisce.

cor(mtcars$mpg, mtcars$wt)
# Il coefficiente di correlazione di Pearson è circa -0.87, confermando la forte
# correlazione negativa (lineare) tra peso e consumo: auto più pesanti consumano meno.

mod <- lm(mpg ~ wt, data = mtcars)
abline(mod, col = "red", lwd = 2)

summary(mod)
# Il modello di regressione lineare mostra una relazione negativa e statisticamente
# significativa tra il peso (wt) e il consumo (mpg). Il coefficiente di wt (-5.34)
# indica che, mediamente, un aumento di 1000 libbre comporta una riduzione di circa
# 5.34 mpg, con un p-value estremamente basso che conferma la significatività.
# L'intercetta (37.29) rappresenta il consumo medio per un'auto di peso zero
# (in questo caso senza significato pratico).
# La bontà di adattamento, con R² pari a 0.75, indica che il modello spiega gran
# parte della variabilità del consumo, confermando che wt è un predittore rilevante.

plot(mod)

predict(mod,
        newdata = data.frame(wt = 3),
        interval = "confidence", level = 0.95)
```

**Output `summary(mod)`:**

```
Coefficients:
            Estimate Std. Error t value Pr(>|t|)
(Intercept)  37.2851     1.8776  19.858  < 2e-16 ***
wt           -5.3445     0.5591  -9.559 1.29e-10 ***

Residual standard error: 3.046 on 30 degrees of freedom
Multiple R-squared:  0.7528,    Adjusted R-squared:  0.7446
F-statistic: 91.38 on 1 and 30 DF,  p-value: 1.294e-10
```

**Spiegazione riga per riga:**

- `plot(mtcars$wt, mtcars$mpg, pch = 19, col = "blue", ...)`: diagramma di dispersione con peso in ascissa e consumo in ordinata. `pch = 19` rende i punti pieni (cerchi), `col` il colore, `xlab`/`ylab` le etichette, `main` il titolo.
- `cor(mtcars$mpg, mtcars$wt)`: coefficiente di **correlazione di Pearson** = −0.87. Segno negativo → relazione inversa; modulo vicino a 1 → forte relazione **lineare**.
- `mod <- lm(mpg ~ wt, data = mtcars)`: stima il **modello di regressione lineare semplice** $y = \beta_0 + \beta_1 x + \varepsilon$ con il metodo dei minimi quadrati e lo salva in `mod`.
- `abline(mod, col = "red", lwd = 2)`: sovrappone la retta di regressione al grafico (intercetta e pendenza stimate). `lwd = 2` la rende più spessa.
- `summary(mod)`: stampa coefficienti stimati, errori standard, test t, $R^2$, test F. Da qui si leggono $\hat\beta_0 = 37.29$, $\hat\beta_1 = -5.34$ (p < 0.001), $R^2 = 0.75$.
- `plot(mod)`: produce i **grafici diagnostici** dei residui (residui vs fitted, Q-Q plot, Scale-Location, Cook distance) per verificare le assunzioni del modello (linearità, normalità, omoschedasticità).
- `predict(mod, newdata = data.frame(wt = 3), interval = "confidence", level = 0.95)`: **previsione** del consumo per un'auto di peso 3 (migliaia di libbre). `interval = "confidence"` restituisce anche l'intervallo di confidenza al 95% **per la media** del consumo. `newdata` deve essere un dataframe con la colonna `wt`.

**Previsione:** $\hat{y} = 37.29 - 5.34 \cdot 3 = 21.25$ mpg, IC 95% per la media ≈ [19.96, 22.55].

**Sintesi dei risultati:**
- Correlazione $r = -0.87$ → forte relazione lineare negativa.
- $\hat\beta_1 = -5.34$: ogni 1000 lbs in più → circa 5.34 mpg in meno (significativo, p < 0.001).
- $\hat\beta_0 = 37.29$: consumo atteso a peso 0, senza significato pratico (extrapolazione).
- $R^2 = 0.753$: il modello spiega il 75.3% della variabilità del consumo.
- Previsione per wt = 3: 21.25 mpg.

---

## Esercizio 2 — Probabilità Streaming

**Soluzione del prof: "VEDI PDF"** — la traccia era su supporto cartaceo. Di seguito la soluzione completa dal PDF originale.

### Dati

| Simbolo | Valore | Significato |
|---|---|---|
| $P(\bar{A})$ | 0.25 | Probabilità di NON abbonarsi ad A |
| $P(\bar{B} \mid \bar{A})$ | 0.85 | Probabilità di NON abbonarsi a B dato che non si è abbonati ad A |
| $P(A \cap \bar{B})$ | 0.40 | Probabilità di abbonarsi ad A e NON abbonarsi a B |

### Richieste

**1. $P(A)$**

$$P(A) = 1 - P(\bar{A}) = 1 - 0.25 = \mathbf{0.75}$$

**2. $P(A \mid \bar{B})$**

Prima calcoliamo $P(\bar{A} \cap \bar{B})$:

$$P(\bar{B} \mid \bar{A}) = \frac{P(\bar{A} \cap \bar{B})}{P(\bar{A})} \Rightarrow 0.85 = \frac{P(\bar{A} \cap \bar{B})}{0.25} \Rightarrow P(\bar{A} \cap \bar{B}) = 0.85 \times 0.25 = 0.2125$$

Ora $P(\bar{B})$ per probabilità totale (partizione $A$, $\bar{A}$):

$$P(\bar{B}) = P(A \cap \bar{B}) + P(\bar{A} \cap \bar{B}) = 0.40 + 0.2125 = 0.6125$$

Infine:

$$P(A \mid \bar{B}) = \frac{P(A \cap \bar{B})}{P(\bar{B})} = \frac{0.40}{0.6125} = \mathbf{0.6531}$$

**3. $P(A \cup B)$**

Completiamo la tabella di contingenza delle probabilità:

| | $B$ | $\bar{B}$ | Tot |
|---|---|---|---|
| $A$ | 0.3125 | 0.40 | 0.75 |
| $\bar{A}$ | 0.0375 | 0.2125 | 0.25 |
| Tot | 0.35 | 0.6125 | 1.00 |

$$P(A \cup B) = P(A) + P(B) - P(A \cap B) = 0.75 + 0.35 - 0.3125 = \mathbf{0.7875}$$

### Verifica R

```r
P_notA <- 0.25
P_notB_given_notA <- 0.85
P_A_and_notB <- 0.40

P_A <- 1 - P_notA
P_notA_and_notB <- P_notB_given_notA * P_notA
P_notB <- P_A_and_notB + P_notA_and_notB
P_A_given_notB <- P_A_and_notB / P_notB
P_A_and_B <- P_A - P_A_and_notB
P_B <- 1 - P_notB
P_A_or_B <- P_A + P_B - P_A_and_B

cat("P(A)          =", P_A, "\n")
cat("P(A | not B)  =", P_A_given_notB, "\n")
cat("P(A or B)     =", P_A_or_B, "\n")
```

**Spiegazione riga per riga:**

- `P_notA <- 0.25`: probabilità assegnata $P(\bar A)$.
- `P_notB_given_notA <- 0.85`: probabilità condizionata $P(\bar B \mid \bar A)$.
- `P_A_and_notB <- 0.40`: probabilità congiunta $P(A \cap \bar B)$.
- `P_A <- 1 - P_notA`: evento complementare → $P(A) = 1 - 0.25 = 0.75$.
- `P_notA_and_notB <- P_notB_given_notA * P_notA`: regola della probabilità composta → $P(\bar A \cap \bar B) = P(\bar B \mid \bar A)\cdot P(\bar A) = 0.85 \cdot 0.25 = 0.2125$.
- `P_notB <- P_A_and_notB + P_notA_and_notB`: probabilità totale su $A$/$\bar A$ → $P(\bar B) = 0.40 + 0.2125 = 0.6125$.
- `P_A_given_notB <- P_A_and_notB / P_notB`: **teorema di Bayes** → $P(A \mid \bar B) = 0.40/0.6125 = 0.6531$.
- `P_A_and_B <- P_A - P_A_and_notB`: $P(A \cap B) = P(A) - P(A \cap \bar B) = 0.75 - 0.40 = 0.3125$.
- `P_B <- 1 - P_notB`: $P(B) = 1 - 0.6125 = 0.35$.
- `P_A_or_B <- P_A + P_B - P_A_and_B`: formula dell'unione → $0.75 + 0.35 - 0.3125 = 0.7875$.
- `cat(...)`: stampa i tre risultati richiesti.

---

## Esercizio 3 — ANOVA su `ToothGrowth`

### 3.1 Medie marginali e condizionate

```r
data(ToothGrowth)
library(tidyverse)

mean(ToothGrowth$len)
# Media globale della lunghezza dei denti.

tapply(ToothGrowth$len, ToothGrowth$supp, mean)
# OJ: 20.66, VC: 16.96 → in media, i porcellini che hanno ricevuto vitamina C
# tramite succo d'arancia hanno denti più lunghi rispetto a quelli che hanno
# ricevuto acido ascorbico, senza considerare la dose.

boxplot(len ~ supp, data = ToothGrowth, col = c("lightblue"))
# Conferma grafica dell'effetto del supplemento sulla lunghezza dei denti.

tapply(ToothGrowth$len, ToothGrowth$dose, mean)
# 0.5: 10.61, 1: 19.74, 2: 26.10 → la lunghezza dei denti aumenta chiaramente
# con la dose di vitamina C, indipendentemente dal tipo di supplemento.

boxplot(len ~ dose, data = ToothGrowth, col = "lightcoral")
# Conferma grafica dell'effetto crescente della dose.

boxplot(len ~ supp * dose, data = ToothGrowth)
# Boxplot per tutte le 6 combinazioni supplemento × dose.

tapply(ToothGrowth$len,
       list(ToothGrowth$supp, ToothGrowth$dose),
       mean)
# Medie condizionate: a basse dosi (0.5 e 1 mg) il succo d'arancia sembra più
# efficace dell'acido ascorbico; alla dose più alta (2 mg) entrambi i metodi
# portano a denti di lunghezza simile (~26.1), suggerendo un possibile effetto
# di interazione tra tipo di supplemento e dose.

interaction.plot(x.factor = ToothGrowth$dose,
                 trace.factor = ToothGrowth$supp,
                 response = ToothGrowth$len,
                 fun = mean,
                 type = "b",
                 ylab = "Media di len")
# Interaction plot con legenda automatica.

interaction.plot(x.factor = ToothGrowth$dose,
                 trace.factor = ToothGrowth$supp,
                 response = ToothGrowth$len,
                 fun = mean,
                 type = "b",
                 ylab = "Media di len",
                 legend = FALSE)
legend("topleft",
       legend = c("Succo d'arancia", "Acido ascorbico"),
       lty = 1:2)
# Interaction plot con legenda manuale più chiara.
```

**Medie condizionate:**

```
     0.5     1     2
OJ 13.23 22.70 26.06
VC  7.98 16.77 26.14
```

**Spiegazione riga per riga:**

- `data(ToothGrowth)`: carica il dataset (60 osservazioni, lunghezza denti `len`, supplemento `supp`, dose `dose`).
- `library(tidyverse)`: carica il set di pacchetti (per manipolazione; qui non strettamente necessario).
- `mean(ToothGrowth$len)`: media globale = 18.81.
- `tapply(ToothGrowth$len, ToothGrowth$supp, mean)`: media di `len` **per livello** di `supp` → OJ 20.66, VC 16.96.
- `boxplot(len ~ supp, ...)`: boxplot della lunghezza condizionata al supplemento.
- `tapply(ToothGrowth$len, ToothGrowth$dose, mean)`: medie per dose → 10.61, 19.74, 26.10.
- `boxplot(len ~ dose, ...)`: boxplot per dose.
- `boxplot(len ~ supp * dose, ...)`: boxplot per le 6 combinazioni. L'operatore `*` nella formula crea **tutte le combinazioni** dei due fattori.
- `tapply(ToothGrowth$len, list(ToothGrowth$supp, ToothGrowth$dose), mean)`: medie per **combinazione** dei due fattori: il secondo argomento è una lista con i due fattori. Da qui si vede l'interazione: alle dosi basse OJ supera VC, a dose 2 le medie convergono (26.06 vs 26.14).
- `interaction.plot(...)`: **grafico di interazione**: sull'asse x la dose (`x.factor`), le due linee sono i livelli di `supp` (`trace.factor`), sull'asse y la media di `len` (`response`, con `fun = mean`). `type = "b"` traccia punti e linee. Linee **non parallele** suggeriscono interazione.
- `legend("topleft", legend = ..., lty = 1:2)`: aggiunge a mano la legenda (le due linee hanno tratteggio 1 e 2). `lty` imposta il tipo di linea per ciascun livello.

**Interazione:** le due curve si avvicinano a dose = 2: l'effetto del supplemento non è costante al variare della dose → possibile interazione, da verificare con l'ANOVA.

---

### 3.2 ANOVA a due vie

```r
# Trasformo supp e dose in fattori
ToothGrowth$supp <- factor(ToothGrowth$supp)
ToothGrowth$dose <- factor(ToothGrowth$dose)

anova_mod <- aov(len ~ supp * dose, data = ToothGrowth)
summary(anova_mod)
```

**Output:**

```
            Df Sum Sq Mean Sq F value   Pr(>F)
supp         1  205.4   205.4  15.572 0.000231 ***
dose         2 2426.4  1213.2  92.000  < 2e-16 ***
supp:dose    2  108.3    54.2   4.107 0.021860 *
Residuals   54  712.1    13.2
```

**Spiegazione riga per riga:**

- `ToothGrowth$supp <- factor(ToothGrowth$supp)`: converte `supp` in **fattore** (variabile categorica) così R lo tratta come categorie, non come testo libero.
- `ToothGrowth$dose <- factor(ToothGrowth$dose)`: converte la dose in fattore con 3 livelli (0.5, 1, 2). Senza questa conversione R tratterebbe la dose come **variabile numerica** (regressione lineare) invece che come fattore.
- `aov(len ~ supp * dose, data = ToothGrowth)`: **analisi della varianza a due vie**. La formula `supp * dose` equivale a `supp + dose + supp:dose`, cioè stima i due effetti principali **e l'interazione**. Il risultato è salvato in `anova_mod`.
- `summary(anova_mod)`: stampa la tavola dell'ANOVA con df, somme dei quadrati, quadrati medi, statistiche F e p-value.

**Commento (soluzione del prof):**
- **supp:** F(1,54) = 15.57, p = 0.0002 → il tipo di supplemento ha un effetto significativo sulla lunghezza dei denti.
- **dose:** F(2,54) = 92.00, p < 0.001 → la dose ha un effetto altamente significativo.
- **supp:dose:** F(2,54) = 4.11, p = 0.022 → **l'interazione è significativa**: l'effetto della dose dipende dal tipo di supplemento.

Concludiamo che sia gli effetti principali sia l'interazione influenzano significativamente la crescita dei denti. La significatività dell'interazione conferma quanto suggerito dal grafico: a dose 2 i due supplementi convergono.

---

### 3.3 Tukey HSD

```r
tukey <- TukeyHSD(anova_mod, c("supp","dose"))
tukey

par(mfrow = c(2,1))
plot(tukey)
```

**Output rilevante:**

```
$supp
         diff       lwr       upr     p adj
VC-OJ -3.7 -6.898355 -0.5016452 0.0252866

$dose
        diff       lwr       upr   p adj
1-0.5  9.130  6.362873 11.897127 0.0e+00
2-0.5 15.495 12.727873 18.262127 0.0e+00
2-1    6.365  3.597873  9.132127 2.5e-06
```

**Spiegazione riga per riga:**

- `TukeyHSD(anova_mod, c("supp","dose"))`: test di **Tukey (HSD)** per i confronti multipli a posteriori sui due fattori specificati. `c("supp","dose")` limita i confronti agli effetti principali (senza l'interazione). Restituisce differenze tra medie (`diff`), intervalli di confidenza (`lwr`, `upr`) e p-value aggiustati (`p adj`).
- `tukey`: stampa i risultati.
- `par(mfrow = c(2,1))`: divide l'area grafica in 2 righe e 1 colonna, così i due plot di Tukey (supp e dose) vengono affiancati in verticale.
- `plot(tukey)`: disegna i confronti con i loro intervalli di confidenza (un intervallo che non include 0 → differenza significativa).

**Commento (soluzione del prof):** Tutti i confronti mostrano differenze significative tra i gruppi: ogni media è diversa dalle altre. In particolare, i porcellini trattati con VC hanno denti più corti rispetto a quelli con succo d'arancia, e le lunghezze dei denti aumentano progressivamente con la dose di vitamina C. Il valore critico di Tukey controlla l'errore di primo tipo **complessivo** nei confronti multipli (ecco perché i p-value sono "aggiustati").

---

## Esercizio 4 — Batterie Ricaricabili

### Dati

```r
x <- c(992, 1003, 995, 987, 1001, 998, 990, 996, 1005, 991)
n <- length(x)          # 10
media <- mean(x)        # 995.8
sd_x <- sd(x)           # 5.94
```

**Spiegazione riga per riga:**

- `x <- c(...)`: crea il vettore con le 10 durate osservate (in ore).
- `n <- length(x)`: numero di osservazioni = 10.
- `media <- mean(x)`: media campionaria $\bar x$ = 995.8.
- `sd_x <- sd(x)`: deviazione standard campionaria $s$ = 5.94 (divide per $n-1$). Nota: qui si usa la sd **campionaria** perché $\sigma$ è ignota.

---

### 4.1 Intervallo di confidenza al 95% per $\mu$ ($\sigma^2$ ignota)

```r
# Livello di significatività
alpha <- 0.05

# Valore critico della distribuzione t di Student
# qt(p, df) restituisce il quantile della t con df gradi di libertà
tcrit <- qt(1 - alpha/2, n - 1)   # df = n - 1 = 9

# Formula intervallo di confidenza:
# IC = media ± tcrit * (sd / sqrt(n))
IC <- c(media - tcrit * sd_x / sqrt(n),
        media + tcrit * sd_x / sqrt(n))
IC
```

**Output:**

```
[1]  991.5505 1000.05
```

**Spiegazione riga per riga:**

- `alpha <- 0.05`: livello di significatività $\alpha$ (IC al 95%).
- `tcrit <- qt(1 - alpha/2, n - 1)`: quantile **t di Student** con $df = n-1 = 9$ gradi di libertà e probabilità $1-\alpha/2 = 0.975$ → $t_{0.975,9}$ = 2.262. `qt(p, df)` è l'inversa della funzione di ripartizione: dato $p$ restituisce il valore $t$ tale che $P(T \le t) = p$. Si usa $\alpha/2$ perché il test è **bilaterale** (code su entrambi i lati).
- `IC <- c(media - tcrit * sd_x / sqrt(n), media + tcrit * sd_x / sqrt(n))`: costruisce il vettore con gli estremi dell'intervallo: $\bar x \pm t_{0.975,9} \cdot s/\sqrt{n}$. L'errore standard della media è $s/\sqrt{n} = 5.94/3.16 = 1.88$, quindi il margine è $2.26 \times 1.88 = 4.25$.
- `IC`: stampa l'intervallo $[991.55,\ 1000.05]$ ore.

**Interpretazione:** con confidenza del 95%, la durata media delle batterie è compresa tra 991.55 e 1000.05 ore. L'intervallo **include 1000** (solo per un soffio, l'estremo superiore è 1000.05).

---

### 4.2 Test di ipotesi $H_0: \mu = 1000$ vs $H_1: \mu < 1000$, $\alpha = 0.05$

```r
# Statistica di test t per campione piccolo e sigma sconosciuta:
# t = (media - mu0) / (sd / sqrt(n))
t_stat <- (media - 1000) / (sd_x / sqrt(n))
t_stat

# P-value per test unilaterale (mu < 1000)
# pt(t, df) restituisce la probabilità cumulativa della t con df gradi di libertà
p_value <- pt(t_stat, n - 1)
p_value

# P-value bilaterale (alternativa mu != 1000)
2 * (1 - pt(abs(t_stat), n - 1))
```

**Output:**

```
t_stat  = -2.235786
p_value = 0.02610062
p bil   = 0.05220125
```

**Spiegazione riga per riga:**

- `t_stat <- (media - 1000) / (sd_x / sqrt(n))`: statistica test del **t-test a un campione**: $t = \frac{\bar x - \mu_0}{s/\sqrt{n}} = \frac{995.8 - 1000}{1.88} = -2.236$. Al numeratore la distanza della media campionaria dal valore ipotizzato $\mu_0 = 1000$, al denominatore l'errore standard. Sotto $H_0$, $t \sim t_{n-1}$.
- `p_value <- pt(t_stat, n - 1)`: p-value per l'**alternativa unilaterale sinistra** ($\mu < 1000$). `pt(t, df)` restituisce $P(T \le t)$: la coda **a sinistra** di $-2.236$ con 9 df = 0.0261. Poiché la direzione dell'alternativa è "inferiore a", si usa direttamente la coda sinistra, senza il valore assoluto.
- `2 * (1 - pt(abs(t_stat), n - 1))`: p-value **bilaterale** ($\mu \neq 1000$): si prende la coda destra di $|t|$ (con `1 - pt(abs(t), df)`) e si moltiplica per 2 → 0.0522. Serve solo per verificare; il test richiesto è unilaterale.
- **Decisione:** $p = 0.026 < \alpha = 0.05$ → **si rifiuta $H_0$** al 5%.

**Conclusione (soluzione del prof):** il p-value (~0.026) è < 0.05, quindi rifiutiamo H₀. Possiamo affermare che la durata media delle batterie risulta **significativamente inferiore a 1000 ore** con un livello di confidenza pari al 95%.

> **Nota (punto chiave):** l'intervallo di confidenza bilaterale include 1000, ma il test unilaterale rifiuta H₀. **Non è un controsenso**: l'IC considera deviazioni sopra e sotto la media (limite superiore 1000.05, appena sopra 1000), mentre il test unilaterale guarda solo se la media è significativamente più **bassa** di 1000. La corrispondenza esatta tra test bilaterale e IC vale solo per test **bilaterali**: per un test unilaterale al 5%, l'IC "equivalente" sarebbe unilaterale al 90%.

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/Regressione Lineare con R]]
- [[Statistica/ANOVA con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Statistica/Probabilità e Teorema di Bayes]]
