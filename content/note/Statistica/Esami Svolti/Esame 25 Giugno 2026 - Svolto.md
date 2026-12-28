# Statistica — Esame del 25 Giugno 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025).

## Esercizio 1 — Dataset `CO2` (assorbimento di anidride carbonica)

### Testo (integrale)

Si consideri il dataset `CO2`, disponibile in R, contenente dati relativi all'assorbimento di anidride carbonica in piante sottoposte a diverse condizioni sperimentali. Tra le variabili presenti si considerino in particolare: `Plant` (identificativo della pianta), `Type` (origine della pianta), `Treatment` (trattamento applicato), `conc` (concentrazione di CO2) e `uptake` (assorbimento di CO2).

1. Studiare le due variabili quantitative `conc` e `uptake`:
   - calcolare le principali statistiche descrittive per entrambe le variabili;
   - rappresentare graficamente le distribuzioni delle due variabili mediante grafici appropriati;
   - confrontare la variabilità delle due variabili, scegliendo un indice appropriato e motivando la scelta;
   - commentare i risultati ottenuti.
2. Considerare la variabile `Plant` e studiare il comportamento delle singole piante:
   - calcolare, per ciascuna pianta, il valore medio, il valore massimo e il valore minimo di `uptake`;
   - individuare la pianta con il valore medio di `uptake` più alto e quella con il valore medio più basso;
   - rappresentare graficamente i valori medi di `uptake` per pianta;
   - commentare le differenze osservate tra le piante.
3. Studiare le distribuzioni marginali delle variabili qualitative `Type` e `Plant`:
   - costruire le tabelle delle frequenze assolute e relative per entrambe le variabili;
   - confrontare il grado di eterogeneità delle due distribuzioni, utilizzando un indice statistico appropriato e commentare i risultati.
4. Analizzare la relazione tra le variabili `conc` e `uptake`:
   - rappresentare la relazione mediante un diagramma di dispersione;
   - calcolare il coefficiente di correlazione di Pearson e commentarne segno e intensità;
   - adattare un modello di regressione lineare semplice, interpretando i coefficienti stimati;
   - valutare la significatività statistica dei parametri e la bontà complessiva del modello;
   - condurre un'analisi dei residui.

### Svolgimento teorico
- Variabili su scale diverse (μmol/m²·s vs mL/L) → variabilità confrontata col **coefficiente di variazione**.
- Eterogeneità di **Gini**: $H=1-\sum_j p_j^2$; valore massimo con $M$ modalità equiprobabili: $1-1/M$.
- Regressione semplice $uptake=\beta_0+\beta_1 conc+\varepsilon$.

### Codice R e output
```r
data(CO2)
summary(CO2$conc); summary(CO2$uptake)
sd(CO2$conc); sd(CO2$uptake)
c(conc=sd(CO2$conc)/mean(CO2$conc), uptake=sd(CO2$uptake)/mean(CO2$uptake))
# conc 0.680 ; uptake 0.397   -> conc più variabile

tapply(CO2$uptake, CO2$Plant, mean)      # Qn3 max 37.61 ; Mc2 min 12.14
tapply(CO2$uptake, CO2$Plant, max)       # max uptake: Qn3 = 45.5
tapply(CO2$uptake, CO2$Plant, min)       # min uptake: Mc2 = 7.7
barplot(sort(tapply(CO2$uptake, CO2$Plant, mean)))   # medie per pianta

table(CO2$Type); prop.table(table(CO2$Type))   # Quebec 42 (0.5), Mississippi 42 (0.5)
table(CO2$Plant)                               # 12 piante x 7 misure
H_type  <- 1 - sum(prop.table(table(CO2$Type))^2)    # 0.5
H_plant <- 1 - sum(prop.table(table(CO2$Plant))^2)   # 0.9167

cor(CO2$conc, CO2$uptake)                    # 0.4852
m <- lm(uptake ~ conc, data=CO2)
summary(m)
shapiro.test(residuals(m))                   # p = 0.0523
```

### Risultati e commento
- `conc`: media 435, mediana 350, $Q_1=175$, $Q_3=675$ → **forte asimmetria positiva** (livelli crescenti 95→1000). `uptake`: media 27.21, mediana 28.30, min 7.7, max 45.5, circa simmetrica.
- **`conc` più variabile** (CV 68% vs 39.7%).
- Piante: la media di `uptake` più alta è **Qn3 (37.61)**, la più bassa **Mc2 (12.14)**; massimo uptake **Qn3 = 45.5**, minimo **Mc2 = 7.7**. Le piante del Quebec assorbono molto più di quelle del Mississippi e delle `Mc` (non raffreddate del Mississippi) in generale.
- `Type`: 50%–50% → **eterogeneità massima ($H=0.5$)**. `Plant`: 12 modalità equiprobabili (1/12) → **eterogeneità massima ($H=0.9167=1-1/12$)**. Entrambe le distribuzioni sono al massimo di eterogeneità, ma quella di `Plant` (più modalità) ha Gini molto più alto.
- Regressione: $r=0.485$ → **correlazione positiva moderata**. $\hat\beta_0=19.50$, $\hat\beta_1=0.0177$: **ogni mL/L in più di CO2 aumenta l'uptake medio di ~0.018 μmol/m²·s**. Parametri significativi ($p=2.9e-06$), $R^2=0.235$. Residui accettabilmente normali (Shapiro $p=0.052$), leggera curvatura nel plot residui–fitted.

---

## Esercizio 2 — Probabilità (Bayes + Poisson) sulla biblioteca UNIPA

### Testo (integrale)

La biblioteca UNIPA utilizza un gruppo Telegram per prenotare i posti in aula studio. Le prenotazioni possono essere per un posto singolo oppure per un tavolo di gruppo. Il 70% delle prenotazioni riguarda posti singoli. La probabilità che una prenotazione venga annullata è pari a 0.08 se riguarda un posto singolo e pari a 0.03 se riguarda un tavolo di gruppo.

1. Calcolare la probabilità che una prenotazione scelta a caso venga annullata.
2. **Sapendo che** una prenotazione non è stata annullata, calcolare la probabilità che essa riguardasse un tavolo di gruppo.
3. Durante il periodo degli esami, il gruppo Telegram della biblioteca riceve in media 4 messaggi di richiesta di informazioni ogni ora. Individuare una distribuzione appropriata per descrivere il numero di messaggi ricevuti in un intervallo di tempo e calcolare:
   - la probabilità che in mezz'ora non arrivi alcun messaggio;
   - la probabilità che in un'ora arrivino almeno 3 messaggi.

### Svolgimento teorico
- Probabilità totale: $P(A)=P(A|S)P(S)+P(A|G)P(G)$.
- Bayes: $P(G|A^c)=\frac{P(A^c|G)P(G)}{P(A^c)}$.
- **Poisson**: $P(X=k)=e^{-\lambda}\lambda^k/k!$; in 30 min $\lambda=2$, in 1 h $\lambda=4$ (proporzionalità all'intervallo).

### Codice R e output
```r
pAnn <- 0.7*0.08 + 0.3*0.03            # 0.065
pGnot <- 0.3*(1-0.03)/(1-pAnn)         # 0.3112
dpois(0, 2)                            # 0.1353  (30 min, lambda=2)
ppois(2, 4, lower.tail=FALSE)          # 0.7619  (1 h, P(X>=3))
```

### Risultati e commento
1. **$P(\text{annullata}) = 0.056+0.009 = 0.065$**.
2. **$P(\text{gruppo}|\text{non annullata}) = 0.291/0.935 = 0.3112$**.
3. Distribuzione **Poisson** (eventi rari, in media 4/h): **$P(0\text{ in }30')=e^{-2}=0.1353$**; **$P(X\ge3\text{ in }1h)=1-P(X\le2)=1-e^{-4}(1+4+8)=0.7619$**.

---

## Esercizio 3 — ANOVA a due vie su `CO2` (`uptake ~ Type * Treatment`)

### Testo (integrale)

Si consideri il dataset `CO2`. Si vuole studiare la variabile `uptake` in funzione dei due fattori `Type` e `Treatment`.

1. Calcolare le medie di `uptake` per ciascun livello dei due fattori e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni di `uptake` condizionate ai due fattori mediante un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare:
   - l'effetto principale della variabile `Type`;
   - l'effetto principale della variabile `Treatment`;
   - l'eventuale presenza di interazione tra i due fattori.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo.

### Svolgimento teorico
Modello $y_{ijk}=\mu+\alpha_i+\beta_j+(\alpha\beta)_{ij}+\varepsilon_{ijk}$; disegno bilanciato (4 celle × 21).

### Codice R e output
```r
data(CO2)
with(CO2, tapply(uptake, list(Type, Treatment), mean))
#            nonchilled chilled
# Quebec       35.333    31.752
# Mississippi  25.952    15.814
with(CO2, tapply(uptake, Type, mean))          # Quebec 33.54, Miss. 20.88
with(CO2, tapply(uptake, Treatment, mean))     # nonchilled 30.64, chilled 23.78
boxplot(uptake ~ Type*Treatment, data=CO2)
m <- aov(uptake ~ Type * Treatment, data=CO2)
summary(m)
TukeyHSD(m)
```

**Tabella ANOVA**
```
                 Df Sum Sq Mean Sq F value   Pr(>F)
Type             1   3366    3366  52.509  2.38e-10 ***
Treatment        1    988     988  15.416  0.000182 ***
Type:Treatment   1    226     226   3.522  0.0642 .
Residuals       80   5128      64
```

### Risultati e commento
- **`Type` altamente significativo** ($F=52.5$, $p=2.4e-10$): Quebec assorbe molto più del Mississippi (33.5 vs 20.9).
- **`Treatment` significativo** ($p=0.00018$): nonchilled assorbe più di chilled (30.6 vs 23.8).
- **Interazione non significativa al 5%** ($p=0.064$): borderline; l'effetto del trattamento appare però **più forte nel Mississippi** (25.95→15.81, diff −10.1) che nel Quebec (35.33→31.75, diff −3.58).
- **Tukey HSD**: differenze significative per `Type` (Mississippi−Quebec = −12.66) e `Treatment` (chilled−nonchilled = −6.86). Sulle 4 combinazioni, tutte le differenze sono significative tranne `Quebec:chilled` vs `Quebec:nonchilled` ($p=0.473$) e `Quebec:chilled` vs `Mississippi:nonchilled` ($p=0.096$).

---

## Esercizio 4 — Tempi di completamento di una procedura (IC e test)

### Testo (integrale)

In un laboratorio informatico si vuole valutare il tempo necessario per completare una procedura automatizzata. Su un campione casuale di $n = 12$ esecuzioni si osservano i seguenti tempi, espressi in secondi:

$$x = (38.4,\ 41.2,\ 39.7,\ 42.5,\ 40.1,\ 37.9,\ 43.0,\ 39.2,\ 41.8,\ 40.6,\ 38.8,\ 42.1).$$

Inoltre, su un secondo campione indipendente di 100 esecuzioni della stessa procedura, 18 hanno richiesto più di 42 secondi.

1. Costruire un intervallo di confidenza al 99% per il tempo medio $\mu$, assumendo ignota la varianza della popolazione (**non usare la funzione `t.test`**).
2. Verificare, al livello di significatività $\alpha = 0.05$, se il tempo medio della procedura è diverso da 40 secondi (**non usare la funzione `t.test`**).
3. Utilizzando il secondo campione, stimare la proporzione $p$ di esecuzioni che richiedono più di 42 secondi e costruire un intervallo di confidenza al 99% per $p$, utilizzando l'approssimazione normale.
4. Spiegare il significato di **livello di confidenza** e di **livello di significatività** $\alpha$, evidenziando la differenza tra un intervallo di confidenza e un test di ipotesi.

### Svolgimento teorico
- IC: $\bar x\pm t_{n-1;1-\alpha/2}\,s/\sqrt n$.
- Test bilaterale: $T=(\bar X-40)/(s/\sqrt n)\sim t_{n-1}$; rifiuto se $|T|>t_{n-1;0.975}$.
- Proporzione: $\hat p=18/100$, IC $\hat p\pm z_{0.995}\sqrt{\hat p(1-\hat p)/n}$.
- $\bar x = 40.4417$, $s = 1.6932$.

### Codice R e output
```r
x <- c(38.4,41.2,39.7,42.5,40.1,37.9,43.0,39.2,41.8,40.6,38.8,42.1)
n<-12; xbar<-mean(x); s<-sd(x)               # 40.4417 ; 1.6932
tcrit99 <- qt(0.995, n-1)                    # 3.1058
CI <- xbar + c(-1,1)*tcrit99*s/sqrt(n)       # [38.924 ; 41.959]
t <- (xbar-40)/(s/sqrt(n))                   # 0.9040
qt(0.975, n-1); 2*(1-pt(abs(t), n-1))        # 2.2010 ; p = 0.3854
phat <- 18/100                               # 0.18
SE <- sqrt(phat*(1-phat)/100)                # 0.03842
CIp <- phat + c(-1,1)*qnorm(0.995)*SE        # [0.0810 ; 0.2790]
```

### Risultati e commento
1. **IC 99% per $\mu$: $[38.924;\,41.959]$ s**.
2. **Test**: $t=0.904<2.201$, **$p=0.385$** → **non si rifiuta $H_0$**: il tempo medio non è diverso da 40 s.
3. **$\hat p=0.18$**; **IC 99% per $p$: $[0.081;\,0.279]$** (la proporzione di esecuzioni oltre 42 s).
4. Il **livello di confidenza** (1−α) è la probabilità che il *procedimento* di costruzione dell'intervallo produca un intervallo contenente il parametro; il **livello di significatività α** è la probabilità di errore di I tipo (rifiutare $H_0$ quando è vera). L'IC fornisce un insieme di valori plausibili per il parametro; il test produce una **decisione** (rifiutare/non rifiutare $H_0$) basata sulla compatibilità dei dati con $H_0$. Qui entrambi sono coerenti: l'IC 95% per $\mu$ conterrebbe 40 e il test non rifiuta.

---

## Esercizio 5 — MLE di $e^\alpha$ (densità di Weibull a 2 parametri)

### Testo (integrale)

Si consideri un campione casuale di $n$ osservazioni da una popolazione $Y$ con funzione di densità

$$f(y;\alpha,\beta) = e^{\alpha}\,e^{\beta}\, y^{\,e^{\beta}-1}\, e^{\left\{ -\, e^{\alpha}\, y^{e^{\beta}} \right\}}, \qquad y \ge 0,\ \alpha \in \mathbb{R},\ \beta \in \mathbb{R}$$

Si supponga che $\beta$ sia noto e fissato.

1. Scrivere la funzione di log-verosimiglianza di $\alpha$.
2. Calcolare lo stimatore di massima verosimiglianza di $\exp(\alpha)$.
3. Avendo osservato il campione $y = (0.6,\ 1.1,\ 1.4,\ 0.9,\ 1.7,\ 1.2,\ 0.8,\ 1.5)$ e $\beta = \log 2$, determinare la stima di massima verosimiglianza di $\alpha$.

> **Nota sulla notazione.** Nel testo ufficiale l'ultimo fattore è stampato come $e^{\{\, -e^{\alpha}y^{e^{\beta}} \,\}}$: le graffe sono un artefatto tipografico, non hanno significato matematico. Scrivendo $c = e^{\beta}$ e $\lambda = e^{\alpha}$ la densità è
> $$f(y) = \lambda c\, y^{c-1} e^{-\lambda y^c},$$
> cioè una **Weibull** con forma $c$ e tasso $\lambda$: si verifica in R che $\int_0^\infty f(y)\,dy = 1$ per ogni $\alpha,\beta\in\mathbb{R}$.

### Svolgimento teorico
Nota: $e^\beta$ è il parametro di forma; si tratta di una **Weibull** con shape $e^\beta$ e rate $e^\alpha$.
$$l(\alpha)=n\alpha+n e^\beta+(e^\beta-1)\sum\log y_i-e^\alpha\sum y_i^{e^\beta}.$$
$$\frac{\partial l}{\partial\alpha}=n-e^\alpha\sum y_i^{e^\beta}=0\;\Rightarrow\;\widehat{e^\alpha}=\frac{n}{\sum y_i^{e^\beta}}.$$
Con $\beta=\log 2$ si ha $e^\beta=2$, quindi $\widehat{e^\alpha}=n/\sum y_i^2$ e $\hat\alpha=\log\widehat{e^\alpha}$.

### Codice R e output
```r
y <- c(0.6,1.1,1.4,0.9,1.7,1.2,0.8,1.5)
beta <- log(2); exp(beta)                 # 2
sum(y^2)                                  # 11.56
8/sum(y^2)                                # e_alpha_hat = 0.6920
log(8/sum(y^2))                           # alpha_hat = -0.3681
```

### Risultati e commento
- **$\widehat{e^\alpha}=n/\sum y_i^{e^\beta}=8/11.56=0.6920$**, quindi **$\hat\alpha=\log(0.6920)=-0.3681$**.
- Interpretazione: essendo $e^\alpha$ il parametro di rate della Weibull, il MLE equipara il momento $E(Y^{e^\beta})$ al suo analogo empirico.

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – CO2 | conc più variabile (CV 68%); pianta max uptake Qn3 (37.61), min Mc2 (12.14); Gini Type 0.5 e Plant 0.917; $r=0.485$, $\hat\beta_1=0.0177$, $R^2=0.235$ |
| 2 – Biblioteca | $P(\text{annullata})=0.065$; $P(\text{gruppo}|\overline{\text{ann}})=0.311$; $P(0$ in 30')$=0.135$; $P(\ge3$ in 1h)$=0.762$ |
| 3 – ANOVA CO2 | Type $p=2.4e-10$ ***; Treatment $p=0.0002$ ***; interazione $p=0.064$ n.s.; Tukey: solo cella chilled-Quebec n.s. |
| 4 – Tempi | IC 99% μ [38.92; 41.96]; test $t=0.904$, $p=0.385$ n.r. H0; $\hat p=0.18$, IC 99% [0.081; 0.279] |
| 5 – MLE Weibull | $\widehat{e^\alpha}=0.6920$; $\hat\alpha=-0.3681$ |
