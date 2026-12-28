# Statistica — Esame del 08 Giugno 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025).

---

## Esercizio 1 — Dataset `state.x77` (reddito, analfabetismo, regioni)

### Testo (integrale)

Si consideri il dataset `state.x77`, disponibile in R, contenente alcune informazioni socio-demografiche ed economiche relative ai 50 stati degli Stati Uniti. Tra queste: `Income` (reddito pro capite), `Illiteracy` (tasso di analfabetismo) e `Life.Exp` (aspettativa di vita).

Si consideri inoltre la variabile `state.region`, disponibile in R come oggetto separato, che indica la regione geografica di appartenenza di ciascuno stato.

1. Costruire un nuovo dataset eseguendo il comando `dati <- as.data.frame(state.x77)`.
   - Analizzare la distribuzione della variabile `Income`;
   - aggiungere la variabile `state.region` come nuova colonna di dati;
   - calcolare per ogni regione il numero di stati e il reddito medio;
   - commentare i risultati.
2. Studiare come varia `Illiteracy` in funzione della variabile `state.region`:
   - calcolare le principali statistiche descrittive di `Illiteracy` per ciascuna regione;
   - rappresentare graficamente la distribuzione di `Illiteracy` condizionata a `state.region`;
   - commentare le differenze osservate.
3. Creare una variabile qualitativa **low income**, ottenuta suddividendo la variabile `Income` in due classi: `low`, se `Income` è minore o uguale al primo quartile; `standard`, se `Income` è superiore al primo quartile. Successivamente:
   - costruire la tabella doppia tra `state.region` e **low income**;
   - calcolare, per ciascuna regione, la distribuzione relativa di **low income**;
   - commentare i risultati ottenuti e **indicare quale indice statistico si potrebbe utilizzare per valutare l'eventuale associazione tra le due variabili**.
4. Analizzare la relazione tra le variabili `Illiteracy` e `Life.Exp`:
   - rappresentare la relazione mediante un diagramma di dispersione;
   - calcolare il coefficiente di correlazione di Pearson e commentarne segno e intensità;
   - adattare un modello di regressione lineare semplice, interpretando i coefficienti stimati;
   - valutare la significatività statistica dei parametri e la bontà complessiva del modello;
   - condurre un'analisi dei residui.

### Svolgimento teorico
- Dato che le due variabili per l'ANOVA hanno unità diverse (reddito in $, aspettativa in anni), le tabelle per regione si basano su medie e deviazioni standard.
- `low income = low` se $Income\le Q_1$ (primo quartile = **3992.75**), altrimenti `standard`.
- Per l'associazione tra due qualitative: **chi-quadrato** $\chi^2=\sum_{ij}\frac{(n_{ij}-e_{ij})^2}{e_{ij}}$ e **V di Cramér** $V=\sqrt{\chi^2/(N(\min(r,c)-1))}$.
- Regressione semplice $Life.Exp=\beta_0+\beta_1 Illiteracy+\varepsilon$.

### Codice R e output
```r
d <- as.data.frame(state.x77)
d$state.region <- state.region
summary(d$Income)                       # mean 4436, mediana 4519, Q1 3992.75
table(d$state.region)                   # NE 9, South 16, NC 12, West 13
tapply(d$Income, d$state.region, mean)
# Northeast 4570.2  South 4011.9  North Central 4611.1  West 4702.6
tapply(d$Illiteracy, d$state.region, summary)
tapply(d$Illiteracy, d$state.region, sd)   # 0.278 / 0.552 / 0.141 / 0.608
boxplot(Illiteracy ~ state.region, data=d)

d$low_income <- ifelse(d$Income <= quantile(d$Income, 0.25), "low", "standard")
table(d$state.region, d$low_income)
prop.table(table(d$state.region, d$low_income), 1)
chisq.test(table(d$state.region, d$low_income))
# X-squared = 17.627, df = 3, p-value = 0.0005

cor(d$Illiteracy, d[["Life Exp"]])      # -0.5885
m <- lm(`Life Exp` ~ Illiteracy, data=d)
summary(m)
shapiro.test(residuals(m))              # p = 0.0685
```

**Tabella doppia `state.region` × `low income`** (con freq. relative condizionate per riga)
```
                  low  standard   P(low)
Northeast           2      7      0.222
South              10      6      0.625
North Central       0     12      0.000
West                1     12      0.077
```

### Risultati e commento
- `Income`: media 4436, mediana 4519, $Q_1=3993$, $Q_3=4814$, min 3098, max 6315 → **asimmetria negativa lieve**. Il **Sud** ha il reddito medio più basso (4012) e solo il **North Central** nessuno stato in classe `low`; il **Sud concentra 10 dei 13 stati `low`** (62.5%).
- `Illiteracy`: il **Sud** ha il valore più alto (media 1.74, mediana 1.75) e la variabilità maggiore (sd 0.552); North Central il più basso (0.7).
- Associazione `region` × `low income`: **$\chi^2=17.63$ (df 3), $p=0.0005$ → associazione significativa**; $V$ di Cramér = **0.594** (associazione forte).
- Regressione: $r=-0.588$ → **correlazione negativa moderata**. $\hat\beta_0=72.39$, $\hat\beta_1=-1.296$: **ogni punto percentuale in più di analfabetismo riduce l'aspettativa di vita di ~1.30 anni**. Parametri significativi ($p=6.97e-06$), $R^2=0.346$. Residui **normali** (Shapiro $p=0.069$).

---

## Esercizio 2 — Variabile aleatoria discreta (notifiche)

### Testo (integrale)

Il numero di notifiche ricevute da uno studente sul telefono durante una lezione di 10 minuti è descritto dalla variabile aleatoria discreta $X$, con la seguente distribuzione di probabilità:

| $x$ | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| $P(X=x)$ | 0.10 | 0.25 | $k$ | 0.20 | 0.15 |

1. Determinare il valore di $k$ affinché la funzione assegnata sia una distribuzione di probabilità.
2. Calcolare:
   - $P(X \ge 2)$;
   - $P(1 \le X \le 3)$;
   - il valore atteso $E(X)$.
3. Calcolare la varianza e la deviazione standard di $X$.
4. Si considerino 2 intervalli indipendenti di 10 minuti. Calcolare la probabilità che in entrambi gli intervalli lo studente non riceva alcuna notifica.

### Svolgimento teorico
- Normalizzazione: $\sum_x P(X=x)=1$.
- $E(X)=\sum_x x\,p(x)$; $Var(X)=E(X^2)-[E(X)]^2$.
- Indipendenza: $P(X_1=0,\ X_2=0)=P(X=0)^2$.

### Codice R e output
```r
k <- 1 - (0.10+0.25+0.20+0.15)          # 0.30
px <- c(0.10,0.25,k,0.20,0.15); x <- 0:4
sum(px[x>=2])                           # 0.65
sum(px[x>=1 & x<=3])                    # 0.75
EX <- sum(x*px)                         # 2.05
EX2 <- sum(x^2*px); Var <- EX2-EX^2     # 5.65 - 4.2025 = 1.4475
sqrt(Var)                               # 1.2031
0.10^2                                  # 0.01
```

### Risultati e commento
1. **$k=0.30$** (la distribuzione è normalizzata: $1-0.70=0.30$).
2. **$P(X\ge2)=0.30+0.20+0.15=0.65$**; **$P(1\le X\le3)=0.25+0.30+0.20=0.75$**; **$E(X)=0.25+0.60+0.60+0.60=2.05$** notifiche in 10 minuti.
3. **$Var(X)=1.4475$**, deviazione standard **$1.203$**.
4. **$P(\text{nessuna notifica in entrambi})=(0.10)^2=0.01$**.

---

## Esercizio 3 — ANOVA a due vie su `Life.Exp` (region × low income)

### Testo (integrale)

Si consideri il dataset costruito nell'Esercizio 1 a partire da `state.x77` e `state.region`. Si vuole studiare la variabile `Life.Exp` in funzione di due fattori:

- `state.region`: regione geografica di appartenenza dello stato;
- **low income**: classe di reddito, uguale a `low` se `Income` è minore o uguale al primo quartile e a `standard` se `Income` è superiore al primo quartile.

1. Calcolare le medie di `Life.Exp` per ciascun livello dei due fattori e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni di `Life.Exp` condizionate ai due fattori mediante un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare:
   - l'effetto principale della variabile `state.region`;
   - l'effetto principale della variabile **low income**;
   - l'eventuale presenza di interazione tra i due fattori.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo.

### Svolgimento teorico
Modello $y_{ijk}=\mu+\alpha_i+\beta_j+(\alpha\beta)_{ij}+\varepsilon_{ijk}$. Nota: la cella *North Central + low* è **vuota** (0 stati): il disegno non è completo, l'interazione ha solo 2 gradi di libertà e alcune differenze Tukey non sono stimabili (NA).

### Codice R e output
```r
d <- as.data.frame(state.x77)
d$region <- state.region
d$LowIncome <- ifelse(d$Income <= quantile(d$Income,0.25), "low","standard")
with(d, tapply(`Life Exp`, list(region, LowIncome), mean))
#                 low standard
# Northeast     71.015   71.336
# South         69.484   70.077
# North Central   NA    71.767
# West          70.320   71.311
boxplot(`Life Exp` ~ region*LowIncome, data=d)
m <- aov(`Life Exp` ~ region * LowIncome, data=d)
summary(m)
TukeyHSD(m)
```

**Tabella ANOVA**
```
                 Df  Sum Sq  Mean Sq  F value   Pr(>F)
region            3   34.44   11.481    9.591  5.73e-05 ***
LowIncome         1    2.12    2.123    1.773   0.190
region:LowIncome  2    0.26    0.130    0.109   0.897
Residuals        43   51.47    1.197
```

### Risultati e commento
- **`region` significativa** ($F=9.59$, $p=5.7e-05$): l'aspettativa di vita varia tra regioni.
- **`LowIncome` non significativa** ($p=0.190$): non c'è evidenza che il reddito basso riduca l'aspettativa di vita (dati regioni).
- **Interazione non significativa** ($p=0.897$): l'effetto della regione è lo stesso nelle due classi di reddito.
- **Tukey HSD su `region`**: differiscono significativamente **South vs Northeast** (−1.56, $p=0.007$), **North Central vs South** (+2.06, $p=0.00007$) e **West vs South** (+1.53, $p=0.003$): il **Sud** ha l'aspettativa di vita media più bassa. Le differenze con la cella North Central+low sono NA perché la cella è vuota.

---

## Esercizio 4 — Proporzione di studenti che usano R

### Testo (integrale)

In un corso universitario si vuole stimare la proporzione di studenti che utilizzano regolarmente R per lo studio e le esercitazioni. Su un campione casuale di $n = 80$ studenti, 48 dichiarano di utilizzare regolarmente R.

1. Stimare la proporzione $p$ di studenti che utilizzano regolarmente R.
2. Costruire un intervallo di confidenza al 95% per la proporzione $p$, utilizzando l'approssimazione normale.
3. Spiegare **a parole** cosa accadrebbe (e perché) all'ampiezza dell'intervallo di confidenza:
   - se la numerosità campionaria aumentasse, mantenendo invariata la proporzione campionaria osservata;
   - se si passasse da un livello di confidenza del 95% a un livello di confidenza del 99%.

### Svolgimento teorico
- $\hat p = m/n$.
- IC normale: $\hat p\pm z_{1-\alpha/2}\sqrt{\hat p(1-\hat p)/n}$, valido se $n\hat p\ge5$ e $n(1-\hat p)\ge5$ (qui 48 e 32 ✓).
- Ampiezza $=2z\sqrt{\hat p(1-\hat p)/n}$: decresce come $1/\sqrt n$; cresce con $z_{1-\alpha/2}$.

### Codice R e output
```r
phat <- 48/80                              # 0.6
SE <- sqrt(phat*(1-phat)/80)               # 0.05477
CI <- phat + c(-1,1)*qnorm(0.975)*SE       # [0.4926 ; 0.7074]
qnorm(0.975)                               # 1.96
qnorm(0.995)                               # 2.5758 (per il 99%)
```

### Risultati e commento
1. **$\hat p=48/80=0.60$**.
2. **IC 95%: $[0.493;\,0.707]$** (ampiezza 0.215).
3. - Se **$n$ aumenta** a parità di $\hat p$, l'ampiezza **diminuisce** (l'errore standard $\propto 1/\sqrt n$): più informazione → stima più precisa.
  - Se si passa al **99%**, $z_{0.995}=2.576>1.96$: l'ampiezza **aumenta** — a maggiore confidenza corrisponde un intervallo più largo (costi in precisione).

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
$$l(\lambda)=2\sum\log x_i-n\log 2-3n\log\lambda-\frac{\sum x_i}{\lambda}\quad\Rightarrow\quad \hat\lambda_{MLE}=\frac{\bar x}{3}.$$

### Codice R e output
```r
x <- c(0.5,0.8,1.2,0.7,1.4,1.5,0.3,0.6)
sum(x)/24                                 # 0.2916667
ll <- function(l) -8*log(2) - 3*8*log(l) - sum(x)/l
ll(1.5); ll(2)                            # -19.943 ; -25.681
```

### Risultati e commento
- **$\hat\lambda_{MLE}=\bar x/3=0.2917$**.
- $l(1.5)=-19.94>l(2)=-25.68$ → **$\lambda=1.5$ più plausibile** di $\lambda=2$.

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – state.x77 | Sud: reddito più basso (4012) e analfabetismo più alto (1.74); $\chi^2=17.6$, $p=0.0005$, $V=0.594$; $r=-0.588$, $\hat\beta_1=-1.30$, $R^2=0.346$ |
| 2 – Discreta | $k=0.30$; $P(X\ge2)=0.65$; $P(1\le X\le3)=0.75$; $E(X)=2.05$; $Var=1.4475$, sd 1.203; $P=0.01$ |
| 3 – ANOVA | region $p=5.7e-05$ ***; LowIncome $p=0.190$ n.s.; interazione $p=0.897$ n.s.; Sud differisce da tutte |
| 4 – Proporzione | $\hat p=0.60$; IC 95% [0.493; 0.707]; $n\uparrow$→intervallo più stretto, 99%→più largo |
| 5 – MLE Gamma | $\hat\lambda=0.2917$; $\lambda=1.5$ più plausibile |
