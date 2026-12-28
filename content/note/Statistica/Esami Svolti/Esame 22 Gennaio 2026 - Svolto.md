# Statistica — Esame del 22 Gennaio 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- Per lo svolgimento degli esercizi è consentito l'utilizzo del software R.
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025). Se si sceglie il binario 1-2-3-4, l'Esercizio 5 va saltato e viceversa.

---

## Esercizio 1 — Dataset `airquality` (analisi descrittiva + regressione)

### Testo (integrale)

Il dataset `airquality` di R contiene misurazioni giornaliere della qualità dell'aria a New York tra maggio e settembre 1973. Le variabili di interesse sono: concentrazione di ozono (`Ozone`, in ppb), radiazione solare (`Solar.R`, in Langleys), velocità del vento (`Wind`, in mph) e temperatura (`Temp`, in gradi Fahrenheit).

1. Rimuovere le osservazioni mancanti utilizzando la funzione `na.omit()`.
2. Rappresentare graficamente le distribuzioni delle quattro variabili (`Ozone`, `Solar.R`, `Wind`, `Temp`) e commentare le principali caratteristiche osservate. Indicare quale variabile presenta la maggiore variabilità utilizzando un indice appropriato.
3. Studiare come varia la temperatura media nei diversi mesi (`Month`). Rappresentare graficamente le medie mensili e commentare eventuali tendenze stagionali osservate.
4. Ottenere la distribuzione di frequenza doppia della variabile `Month` (mese) e una nuova variabile binaria **ozono alto** definita come segue: valore 1 se `Ozone` è superiore alla mediana, 0 altrimenti. Calcolare le distribuzioni di frequenze relative di questa nuova variabile **condizionatamente a `Month`** e commentare se esiste una relazione tra il mese e i livelli elevati di ozono.
5. Studiare la relazione tra concentrazione di ozono (`Ozone`) e velocità del vento (`Wind`):
   - Rappresentare la relazione mediante un diagramma di dispersione.
   - Calcolare il coefficiente di correlazione di Pearson e commentarne segno e intensità.
   - Adattare un modello di regressione lineare semplice e interpretare i coefficienti ottenuti.
   - Valutare la significatività statistica dei parametri e la bontà globale del modello.
   - Condurre un'analisi grafica dei residui.
   - Prevedere la concentrazione di ozono per una giornata con velocità del vento pari a 12 mph.

### Svolgimento teorico
- Dopo `na.omit()` restano **n = 111** osservazioni (42 con valori mancanti).
- Le quattro variabili hanno **unità di misura diverse** (ppb, Langleys, mph, °F): per confrontare la variabilità si usa l'indice **relativo** coefficiente di variazione $CV = s/\bar{x}$ (non la deviazione standard assoluta).
- *Mediana* di `Ozone` = **31** ppb → *ozono alto* $= \mathbb{1}\{Ozone > 31\}$.
- Modello di regressione semplice: $Ozone_i = \beta_0 + \beta_1 Wind_i + \varepsilon_i$, con $\varepsilon_i \sim N(0,\sigma^2)$. Stimatori OLS: $\hat\beta_1 = r\, s_Y/s_X$, $\hat\beta_0 = \bar y - \hat\beta_1 \bar x$. Test $H_0:\beta_j=0$ via $t$-statistica; bontà via $R^2$ e $F$.

### Codice R e output
```r
d <- na.omit(airquality)                     # rimuove i 42 record con NA
summary(d[, c("Ozone","Solar.R","Wind","Temp")])
apply(d[, c("Ozone","Solar.R","Wind","Temp")], 2, function(v) sd(v)/mean(v))
# Ozone 0.790, Solar.R 0.493, Wind 0.358, Temp 0.123  -> Ozone la più variabile

tapply(d$Temp, d$Month, mean)                # medie mensili di Temp
#     5       6       7       8       9
# 66.458  78.222  83.885  83.696  76.897

med <- median(d$Ozone)                        # 31
ozono_alto <- ifelse(d$Ozone > med, 1, 0)
table(d$Month, ozono_alto)
prop.table(table(d$Month, ozono_alto), margin = 1)   # freq. relative condizionate

cor(d$Ozone, d$Wind)                          # -0.6125
m <- lm(Ozone ~ Wind, data = d)
summary(m)                                    # R^2 = 0.3752, F = 65.44, p = 9e-13
predict(m, newdata = data.frame(Wind = 12), interval = "confidence")
#   fit    lwr    upr
# 30.296 24.545 36.047
shapiro.test(residuals(m))                    # p = 0.0022 -> normalità violata
```

### Risultati e commento
- Le distribuzioni sono asimmetriche: `Ozone` è **fortemente asimmetrica a destra** (media 42.1 > mediana 31, massimo 168), `Wind` asimmetrica a destra, `Solar.R` e `Temp` circa simmetriche (per `Temp` media 77.8 ≈ mediana 79).
- L'indice $CV$ indica che **`Ozone` presenta la maggiore variabilità** (79%), seguono `Solar.R` (49%), `Wind` (36%) e `Temp` (12%).
- La temperatura media **cresce da maggio (66.5 °F) a luglio (83.9 °F), resta stazionaria ad agosto (83.7) e cala a settembre (76.9)**: andamento stagionale a campana.
- **`ozono alto` è molto più frequente a luglio (0.81) e agosto (0.65)**, mentre a maggio, giugno e settembre la quota di giorni ad alto ozono è tra 0.29 e 0.33. Esiste quindi una **relazione tra mese e livelli elevati di ozono**.
- Regressione: $r = -0.6125$ → **correlazione negativa di intensità moderato-forte**. $\hat\beta_1 = -5.729$ ppb/mph: **ad ogni mph in più del vento, l'ozono medio cala di ~5.73 ppb**; $\hat\beta_0 = 99.04$ (ozono atteso a vento nullo). Entrambi i parametri sono significativi ($p<0.001$). $R^2 = 0.375$: il vento spiega il **37.5%** della variabilità dell'ozono. I residui **violano la normalità** (Shapiro $p=0.002$) e il grafico residui–fitted mostra eteroschedasticità: assunzioni non perfettamente rispettate (coerente con la forma dei dati).
- **Predizione a 12 mph: $\hat{Ozone} = 30.30$ ppb**, IC 95% $[24.54;\,36.05]$.

---

## Esercizio 2 — Probabilità (Bayes): preparazione all'esame

### Testo (integrale)

Un'università vuole analizzare come gli studenti si preparano per l'esame finale scegliendo una sola modalità di preparazione tra tre possibili:

- lezioni di recupero (evento $R$)
- studio autonomo (evento $A$)
- tutoraggio individuale (evento $T$)

Si osserva che:

- il 50% degli studenti sceglie le lezioni di recupero, il 30% lo studio autonomo e il 20% il tutoraggio individuale;
- la probabilità di superare l'esame è 0.8 per chi segue le lezioni di recupero, 0.5 per chi studia autonomamente e 0.9 per chi usa il tutoraggio individuale.

1. Calcolare la probabilità che uno studente scelto a caso superi l'esame.
2. Supponendo che uno studente abbia superato l'esame, calcolare la probabilità che abbia utilizzato il tutoraggio individuale.

### Svolgimento teorico
Legge della probabilità totale e teorema di Bayes:
$$P(S)=\sum_{i} P(S|M_i)P(M_i), \qquad P(M_i|S)=\frac{P(S|M_i)P(M_i)}{P(S)}.$$

### Codice R e output
```r
P_S <- 0.5*0.8 + 0.3*0.5 + 0.2*0.9      # 0.73
P_TS <- 0.2*0.9 / P_S                   # 0.2466
```

### Risultati e commento
1. **$P(\text{supera}) = 0.4 + 0.15 + 0.18 = 0.73$**.
2. **$P(T|\text{supera}) = 0.18/0.73 = 0.2466$**: il 24.66% degli studenti che hanno superato aveva usato il tutoraggio individuale.

**Errore comune:** confondere $P(T|S)$ con $P(S|T)=0.9$: senza Bayes la domanda 2 non è risolvibile.

---

## Esercizio 3 — ANOVA a due vie su `warpbreaks` (rotture dei fili di lana)

### Testo (integrale)

Il dataset `warpbreaks` disponibile in R contiene dati provenienti da un esperimento sul numero di rotture di fili di lana (`breaks`) durante la tessitura. L'esperimento considera due fattori:

- `wool`: tipo di lana utilizzata (A o B)
- `tension`: livello di tensione applicata (L = bassa, M = media, H = alta)

Ogni combinazione di fattori è stata replicata 9 volte.

Si richiede di:

1. Calcolare le medie del numero di rotture per ciascun livello dei due fattori e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni del numero di rotture condizionatamente ai due fattori, utilizzando un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare:
   - l'effetto principale del tipo di lana (`wool`);
   - l'effetto principale del livello di tensione (`tension`);
   - l'eventuale presenza di interazione tra i due fattori.

   Riportare la tabella ANOVA completa e commentare dettagliatamente i risultati ottenuti al livello di significatività $\alpha = 0.05$.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo.

### Svolgimento teorico
Modello $y_{ijk} = \mu + \alpha_i + \beta_j + (\alpha\beta)_{ij} + \varepsilon_{ijk}$, con vincoli di somma nulla. Decomposizione $SST = SS_{wool}+SS_{tension}+SS_{inter}+SSE$; statistiche $F = MS/ MSE$ con opportuni gradi di libertà. Dati **bilanciati** (9×2×3 = 54).

### Codice R e output
```r
with(warpbreaks, tapply(breaks, wool, mean))          # A:31.04  B:25.26
with(warpbreaks, tapply(breaks, tension, mean))       # L:36.39 M:26.39 H:21.67
with(warpbreaks, tapply(breaks, interaction(wool,tension), mean))
# A.L 44.56  B.L 28.22  A.M 24.00  B.M 28.78  A.H 24.56  B.H 18.78
boxplot(breaks ~ wool * tension, data = warpbreaks)   # grafico condizionato

m <- aov(breaks ~ wool * tension, data = warpbreaks)
summary(m)
TukeyHSD(m, "tension")
TukeyHSD(m, "wool:tension")
```

**Tabella ANOVA**
```
              Df  Sum Sq  Mean Sq  F value   Pr(>F)
wool           1    451    450.7    3.765   0.05821 .
tension        2   2034   1017.1    8.498   0.00069 ***
wool:tension   2   1003    501.4    4.189   0.02104 *
Residuals     48   5745    119.7
```

### Risultati e commento
- **Tensione**: altamente significativa ($F=8.50$, $p=0.0007$) → il numero di rotture dipende dal livello di tensione.
- **Tipo di lana**: $p=0.0582 > 0.05$ → effetto principale **non significativo** al 5% (border-line).
- **Interazione**: $p=0.021 < 0.05$ → **l'effetto della tensione è diverso a seconda della lana**; gli effetti principali vanno interpretati con cautela.
- **Tukey HSD su `tension`**: differenze significative **M−L** (diff = −10.0, $p=0.0229$) e **H−L** (diff = −14.7, $p=0.0006$); **H−M non significativa** ($p=0.405$). La tensione bassa produce più rotture di M e H, che non differiscono tra loro.
- **Tukey HSD sulle combinazioni**: differiscono in particolare **A:L vs B:H** (−25.78), **A:L vs A:M** (−20.56) e **A:L vs A:H** (−20.0); le celle con lana A a bassa tensione hanno il numero medio di rotture più alto.

---

## Esercizio 4 — Intervalli di confidenza e test sulla temperatura dei sensori

### Testo (integrale)

Un'azienda produttrice di smartwatch dichiara che la temperatura media interna dei sensori durante l'uso continuo è pari a 37 °C. Un laboratorio indipendente vuole verificare se, in realtà, la temperatura media sia significativamente inferiore a quanto dichiarato.

Si assume che la temperatura misurata, indicata con $X$, sia una variabile casuale distribuita normalmente con media $\mu$ e varianza $\sigma^2$.

Da un campione casuale di $n = 12$ smartwatch si ottengono le seguenti misurazioni della temperatura interna (in °C):

$$x = (36.5,\ 37.2,\ 36.8,\ 37.5,\ 36.9,\ 37.0,\ 36.6,\ 36.7,\ 37.1,\ 36.4,\ 36.3,\ 36.8)^\top$$

Si richiede al candidato di:

**(a)** Supponendo che la varianza sia nota e pari a $\sigma^2 = 2$, costruire un intervallo di confidenza al 95% per il parametro $\mu$.

**(b)** Nello stesso contesto con varianza nota, condurre un test d'ipotesi al livello di significatività $\alpha = 0.05$ per:
$$H_0 : \mu = 37 \quad \text{vs} \quad H_1 : \mu < 37$$

**(c)** Ora si assuma che la varianza sia ignota.

1. Costruire l'intervallo di confidenza al 95% per $\mu$ utilizzando la deviazione standard campionaria.
2. Ripetere il test di ipotesi del punto (b) ($H_0 : \mu = 37$ vs $H_1 : \mu < 37$) usando l'approccio corretto per varianza ignota.
3. Confrontare i risultati ottenuti con quelli del test con varianza nota:
   - Quale dei due intervalli di confidenza è più ampio? Motivare la differenza.
   - Il risultato del test cambia? Confrontare i risultati.

### Svolgimento teorico
- **Varianza nota**: $\bar X \pm z_{1-\alpha/2}\,\sigma/\sqrt{n}$; test $Z = (\bar X-\mu_0)/(\sigma/\sqrt n)\sim N(0,1)$.
- **Varianza ignota**: $\bar X \pm t_{n-1;1-\alpha/2}\, s/\sqrt{n}$; test $T = (\bar X-\mu_0)/(s/\sqrt n)\sim t_{n-1}$.
- Media campionaria $\bar x = 36.8167$, dev. std. campionaria $s = 0.3486$, $s^2 = 0.1215$.

### Codice R e output
```r
x <- E
n <- 12; xbar <- mean(x); s <- sd(x)           # 36.8167 ; 0.3486
# (a) sigma nota
CI_a <- xbar + c(-1,1)*qnorm(0.975)*sqrt(2/n)  # [36.0165 ; 37.6168]
# (b) test sigma nota
z <- (xbar-37)/(sqrt(2)/sqrt(n))               # -0.4491
qnorm(0.05); pnorm(z)                          # -1.6449 ; p = 0.3267
# (c) sigma ignota
CI_c <- xbar + c(-1,1)*qt(0.975,n-1)*s/sqrt(n) # [36.5952 ; 37.0382]
t <- (xbar-37)/(s/sqrt(n))                     # -1.8219
qt(0.05, n-1); pt(t, n-1)                      # -1.7959 ; p = 0.0479
```

### Risultati e commento
- (a) **IC 95% (σ nota): $[36.017;\,37.617]$ °C**, ampiezza **1.600**.
- (b) $z = -0.449$ > valore critico $z_{0.05}=-1.645$, $p=0.327$ → **non si rifiuta $H_0$**: i dati non danno evidenza che la temperatura sia inferiore a 37 °C.
- (c) **IC 95% (σ ignota): $[36.595;\,37.038]$ °C**, ampiezza **0.443**. $t=-1.822 < t_{0.05;11}=-1.796$, **$p=0.0479<0.05$ → si rifiuta $H_0$**.
- **Confronto**: l'intervallo con varianza nota è **più ampio** perché la varianza dichiarata $\sigma^2=2$ è molto maggiore della varianza campionaria ($s^2=0.1215$): un errore standard $\sigma/\sqrt n=0.408$ vs $s/\sqrt n=0.101$. **Il risultato del test cambia**: con varianza nota non si rifiuta, con varianza ignota si rifiuta (marginalmente, $p=0.048$). La scelta tra $\sigma$ nota e ignota può quindi ribaltare la decisione.

**Errore comune:** usare il test $z$ quando $\sigma$ è ignota; se $\sigma^2=2$ fosse un valore "di comodo" eccessivo, il test è poco potente.

---

## Esercizio 5 — MLE di $\lambda$ (densità Weibull)

### Testo (integrale)

Si consideri un campione casuale di $n$ osservazioni da una popolazione $Y$ con funzione di densità

$$f(y;\lambda,\theta) = \lambda\theta\, y^{\theta-1}\, e^{-\lambda y^\theta}, \qquad y \ge 0,\ \lambda > 0,\ \theta > 0$$

1. Assumendo $\theta$ noto, scrivere la funzione di log-verosimiglianza di $\lambda$.
2. Calcolare lo stimatore di massima verosimiglianza di $\lambda$.
3. Supponendo di aver osservato il seguente campione di $n = 8$ osservazioni,
$$y = (2.5,\ 3.1,\ 2.7,\ 2.4,\ 3.2,\ 2.6,\ 2.9,\ 3.0),$$
e assumendo $\theta = 1$, determinare la stima di massima verosimiglianza di $\lambda$.

### Svolgimento teorico
Per osservazioni i.i.d.:
$$l(\lambda)=n\log\lambda+n\log\theta+(\theta-1)\sum\log y_i-\lambda\sum y_i^\theta.$$
$$\frac{\partial l}{\partial\lambda}=\frac{n}{\lambda}-\sum y_i^\theta = 0 \;\Rightarrow\; \hat\lambda_{MLE}=\frac{n}{\sum y_i^\theta}.$$
Con $\theta=1$ la densità diventa esponenziale e $\hat\lambda=1/\bar y$.

### Codice R e output
```r
y <- c(2.5,3.1,2.7,2.4,3.2,2.6,2.9,3.0)
mean(y)          # 2.8
1/mean(y)        # 0.3571429
```

### Risultati e commento
- $\hat\lambda_{MLE}=n/\sum y_i^\theta$, **per $\theta=1$: $\hat\lambda = 1/\bar y = 1/2.8 = 0.3571$**.
- Interpretazione: essendo $\mathbb E(Y)=1/\lambda$, il MLE impone la stima del valor medio esponenziale pari alla media campionaria.

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – airquality | $n=111$; variabilità max in `Ozone` (CV 79%); picco ozono alto a luglio (0.81); $r=-0.61$, $\hat\beta_1=-5.73$, $R^2=0.375$; predizione a 12 mph = 30.30 ppb |
| 2 – Bayes | $P(\text{supera})=0.73$; $P(T\mid\text{supera})=0.2466$ |
| 3 – warpbreaks | tension $p=0.0007$ ***; wool $p=0.058$ n.s.; interazione $p=0.021$ *; Tukey: M−L e H−L significative |
| 4 – IC e test | σ nota: IC [36.017; 37.617], $p=0.327$ n.r. H0; σ ignota: IC [36.595; 37.038], $p=0.048$ rifiuto H0 |
| 5 – MLE Weibull | $\hat\lambda = 0.3571$ (θ=1) |
