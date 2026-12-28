# Statistica — Esame del 06 Luglio 2026 (Prof. Plaia) — Svolto

## Indicazioni per lo svolgimento (dal testo ufficiale)

- Gli studenti che hanno frequentato il corso nell'anno accademico **2025-2026** devono svolgere gli Esercizi **1, 2, 3 e 4**.
- Gli studenti che hanno frequentato il corso nell'anno accademico **2024-2025** possono scegliere una delle seguenti due opzioni:
  - svolgere gli Esercizi 1, 2, 3 e 4;
  - svolgere gli Esercizi 1, 2, 4 e 5 (saltando l'Esercizio 3).
- **NB:** Commentare tutti i risultati ottenuti, non limitandosi a riportare il codice.

> **Binario svolto in questa soluzione:** 1, 2, 3, 4, 5 (tipico dello studente 2024-2025).

## Esercizio 1 — Dataset `quakes` (terremoti nell'area delle Fiji)

### Testo (integrale)

Si consideri il dataset `quakes`, disponibile in R, contenente informazioni su terremoti registrati nell'area delle isole Fiji. Tra le variabili presenti si considerino in particolare: `depth` (profondità del terremoto), `mag` (magnitudo) e `stations` (numero di stazioni che hanno rilevato il terremoto).

1. Studiare le variabili quantitative `depth`, `mag` e `stations`:
   - calcolare le principali statistiche descrittive per ciascuna variabile;
   - rappresentare graficamente le distribuzioni mediante grafici appropriati;
   - confrontare la variabilità delle tre variabili, scegliendo un indice appropriato;
   - commentare la forma delle distribuzioni e l'eventuale presenza di valori estremi.
2. Creare una nuova variabile qualitativa **depth class**, uguale a `superficiale` se la profondità del terremoto è minore o uguale alla media di `depth`, e uguale a `profondo` altrimenti. Successivamente:
   - costruire la tabella delle frequenze assolute e relative di **depth class**;
   - calcolare, per ciascuna classe di profondità, la media e la deviazione standard di `mag`;
   - rappresentare graficamente la distribuzione di `mag` nei due gruppi;
   - commentare se i terremoti più profondi sembrano presentare una magnitudo diversa rispetto ai terremoti meno profondi.
3. Creare una nuova variabile qualitativa **mag class**, uguale a `high` se la magnitudo è maggiore o uguale al terzo quartile di `mag`, e uguale a `standard` altrimenti. Successivamente:
   - costruire una tabella doppia tra **depth class** e **mag class**;
   - calcolare le frequenze relative condizionate rispetto alla classe di profondità;
   - valutare se, nel campione osservato, i terremoti con magnitudo più elevata risultano più frequenti tra i terremoti profondi oppure tra i terremoti superficiali;
   - **indicare quale indice statistico si potrebbe utilizzare per studiare l'associazione tra due variabili qualitative**.
4. Analizzare la relazione tra le variabili `mag` e `stations`:
   - rappresentare la relazione mediante un diagramma di dispersione;
   - calcolare il coefficiente di correlazione di Pearson e commentarne segno e intensità;
   - adattare un modello di regressione lineare semplice, interpretando i coefficienti stimati;
   - valutare la significatività statistica dei parametri e la bontà complessiva del modello;
   - condurre un'analisi dei residui.

### Svolgimento teorico
- Variabili su scale diverse (km, magnitudo, conteggio) → variabilità confrontata col **coefficiente di variazione** $CV=s/\bar x$.
- `depth class`: `superficiale` se $depth\le\bar x$ (311.4 km), altrimenti `profondo`.
- `mag class`: `high` se $mag\ge Q_3$ (4.9), altrimenti `standard`.
- Associazione tra qualitative: $\chi^2$ e V di Cramér.

### Codice R e output
```r
data(quakes); d <- quakes
summary(d$depth); summary(d$mag); summary(d$stations)
sd(d$depth); sd(d$mag); sd(d$stations)
c(depth=sd(d$depth)/mean(d$depth), mag=sd(d$mag)/mean(d$mag),
  stations=sd(d$stations)/mean(d$stations))
# depth 0.692 ; mag 0.087 ; stations 0.655  -> depth la più variabile

m <- mean(d$depth)                                  # 311.4
depth_class <- ifelse(d$depth <= m, "superficiale", "profondo")
table(depth_class); prop.table(table(depth_class))  # 556 (0.556) / 444 (0.444)
tapply(d$mag, depth_class, mean)                    # profondo 4.525 ; superficiale 4.696
tapply(d$mag, depth_class, sd)                      # 0.380 ; 0.405
boxplot(mag ~ depth_class, data=d)

q3 <- quantile(d$mag, 0.75)                         # 4.9
mag_class <- ifelse(d$mag >= q3, "high", "standard")
table(depth_class, mag_class)
prop.table(table(depth_class, mag_class), 1)
chisq.test(table(depth_class, mag_class))           # X2 = 13.85, df 1, p = 0.0002

cor(d$mag, d$stations)                              # 0.8512
m2 <- lm(mag ~ stations, data=d)
summary(m2)
shapiro.test(residuals(m2))                         # p = 0.00011
```

**Tabella doppia `depth class` × `mag class`** (freq. relative condizionate per riga)
```
               high  standard   P(high)
profondo        86     358      0.194
superficiale   166     390      0.299
```

### Risultati e commento
- `depth`: media 311.4, mediana 247, $Q_1=99$, $Q_3=543$ → **forte asimmetria positiva** (picco di eventi superficiali e profondi); `mag`: media 4.62, $Q_3=4.9$, max 6.4 → asimmetria positiva lieve; `stations`: media 33.4, mediana 27, max 132 → **forte asimmetria positiva con valori estremi** (outlier verso l'alto).
- **`depth` ha la maggiore variabilità relativa** (CV 69%), segue `stations` (66%), molto minore `mag` (8.7%).
- I terremoti **superficiali hanno magnitudo media più alta** (4.696 vs 4.525); la distribuzione di `mag` dei due gruppi è però ampiamente sovrapposta.
- **`high mag` è più frequente tra i terremoti superficiali** (0.299 vs 0.194). $\chi^2=13.85$ (con correzione di Yates), df 1, $p=0.0002$ → **associazione significativa** tra profondità e magnitudo (V di Cramér = $\sqrt{13.85/1000}\approx0.118$, associazione debole).
- Regressione: $r=0.851$ → **correlazione positiva molto forte**. $\hat\beta_0=4.097$, $\hat\beta_1=0.01565$: **ogni stazione in più che rileva l'evento aumenta la magnitudo media di ~0.016**. $R^2=0.7245$: le stazioni spiegano il **72.4%** della variabilità della magnitudo. Residui leggermente non normali (Shapiro $p=0.0001$) per l'elevata numerosità.

---

## Esercizio 2 — Probabilità (Bayes + Binomiale) sulle consegne

### Testo (integrale)

Una piattaforma universitaria per la consegna delle esercitazioni registra se gli studenti caricano i file tramite computer oppure tramite smartphone. Il 65% delle consegne avviene tramite computer. La probabilità che una consegna presenti un errore di caricamento è pari a 0.04 se avviene tramite computer e pari a 0.10 se avviene tramite smartphone.

1. Calcolare la probabilità che una consegna scelta a caso presenti un errore di caricamento.
2. **Sapendo che** una consegna non presenta errori di caricamento, calcolare la probabilità che essa sia stata effettuata tramite computer.
3. In una sessione d'esame vengono ricevute 12 consegne indipendenti. Assumendo che la probabilità di errore di caricamento sia quella calcolata precedentemente, **individuare una distribuzione appropriata** per descrivere il numero di consegne con errore e calcolare:
   - la probabilità che esattamente 2 consegne presentino errori;
   - la probabilità che al massimo una consegna presenti errori.

### Svolgimento teorico
- Probabilità totale: $P(E)=P(E|C)P(C)+P(E|S)P(S)$.
- Bayes: $P(C|E^c)=\frac{P(E^c|C)P(C)}{P(E^c)}$.
- $X=\#$errori su 12 $\sim Bin(12,p_E)$ con $p_E=P(E)$: $P(X=k)=\binom{12}{k}p_E^k(1-p_E)^{12-k}$.

### Codice R e output
```r
pE <- 0.65*0.04 + 0.35*0.10              # 0.061
pCnotE <- 0.65*(1-0.04)/(1-pE)           # 0.6645
dbinom(2, 12, pE)                        # 0.1309
pbinom(1, 12, pE)                        # 0.8362
```

### Risultati e commento
1. **$P(\text{errore}) = 0.026+0.035 = 0.061$**.
2. **$P(\text{computer}|E^c) = 0.624/0.939 = 0.6645$**.
3. **$P(X=2)=0.1309$**; **$P(X\le1)=0.8362$** (i due eventi in coda: nessuna o una sola consegna con errore).

---

## Esercizio 3 — ANOVA a due vie su `quakes` (`stations ~ depth_class * mag_class`)

### Testo (integrale)

Si consideri il dataset `quakes`, già introdotto nell'Esercizio 1. Si vuole studiare la variabile `stations`, che indica il numero di stazioni che hanno rilevato il terremoto, in funzione delle due variabili qualitative **depth class** e **mag class** costruite nell'Esercizio 1.

1. Calcolare le medie di `stations` per ciascun livello dei due fattori **depth class** e **mag class**, e per ciascuna combinazione dei fattori.
2. Rappresentare graficamente le distribuzioni di `stations` condizionate ai due fattori mediante un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie per verificare:
   - l'effetto principale della variabile **depth class**;
   - l'effetto principale della variabile **mag class**;
   - l'eventuale presenza di interazione tra i due fattori.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo.
5. **Spiegare il significato di effetto principale e di interazione in un'ANOVA a due vie.** In particolare, chiarire come si interpreta un'interazione significativa.

### Svolgimento teorico
Modello $y_{ijk}=\mu+\alpha_i+\beta_j+(\alpha\beta)_{ij}+\varepsilon_{ijk}$. Disegno **sbilanciato** (celle 86/358, 166/390). *Effetto principale*: variazione della media della risposta dovuta a un solo fattore, mediata sull'altro. *Interazione*: l'effetto di un fattore cambia con i livelli dell'altro (le linee delle medie non sono parallele).

### Codice R e output
```r
data(quakes); d <- quakes
d$depth_class <- ifelse(d$depth <= mean(d$depth), "superficiale","profondo")
d$mag_class   <- ifelse(d$mag >= quantile(d$mag,0.75), "high","standard")
with(d, tapply(stations, list(depth_class, mag_class), mean))
#               high standard
# profondo     65.28   23.55
# superficiale 59.55   24.33
with(d, tapply(stations, depth_class, mean))    # profondo 31.63, superficiale 34.84
with(d, tapply(stations, mag_class, mean))      # high 61.51, standard 23.95
boxplot(stations ~ depth_class*mag_class, data=d)
m <- aov(stations ~ depth_class * mag_class, data=d)
summary(m)
TukeyHSD(m)
```

**Tabella ANOVA**
```
                        Df  Sum Sq  Mean Sq  F value   Pr(>F)
depth_class             1    2545     2545   11.992  0.000557 ***
mag_class               1  263416   263416 1241.359  < 2e-16 ***
depth_class:mag_class   1    1836     1836    8.654  0.003339 **
Residuals             996  211351      212
```

### Risultati e commento
- **`mag_class` altamente significativa** ($F=1241$, $p<2e-16$): i terremoti ad alta magnitudo sono rilevati da molte più stazioni (61.5 vs 24.0).
- **`depth_class` significativa** ($p=0.0006$): i terremoti superficiali hanno più stazioni (34.8 vs 31.6).
- **Interazione significativa** ($p=0.0033$): l'effetto della profondità è più marcato tra i terremoti `high` (65.3 vs 59.6, diff −5.7) che tra gli `standard` (24.3 vs 23.6).
- **Tukey HSD**: tutte le differenze tra livelli di `mag_class` e di `depth_class` sono significative. Sulle 4 combinazioni sono significativi tutti i confronti che coinvolgono classi di magnitudo diverse; l'unico confronto non significativo è `superficiale:standard` vs `profondo:standard` ($p=0.886$), dove l'effetto della profondità è assente.
- **Spiegazione**: un'*interazione significativa* significa che l'effetto di una variabile (es. profondità) **non è costante** tra i livelli dell'altra (es. magnitudo); gli effetti principali da soli descrivono male i dati.

---

## Esercizio 4 — Consumo energetico di un modello di IA (test e intervalli)

### Testo (integrale)

Un gruppo di ricerca sta valutando il consumo energetico necessario per elaborare una richiesta da parte di un modello di intelligenza artificiale. Su un campione casuale di $n = 12$ richieste si osservano i seguenti consumi, espressi in Wh:

$$x = (2.8,\ 3.4,\ 3.1,\ 3.6,\ 3.0,\ 3.7,\ 3.3,\ 3.5,\ 2.9,\ 3.6,\ 3.1,\ 3.4).$$

1. Supponendo **nota** la varianza della popolazione, pari a $\sigma^2 = 0.09$, verificare al livello di significatività $\alpha = 0.05$ se il consumo medio per richiesta è maggiore di 3.2 Wh.
2. Supponendo ora **ignota** la varianza della popolazione, stimare la varianza $\sigma^2$ e la deviazione standard $\sigma$.
3. Assumendo che i consumi energetici siano normalmente distribuiti, costruire un intervallo di confidenza al 95% per la varianza $\sigma^2$ e per la deviazione standard $\sigma$.
4. A partire dal valore noto $\sigma^2 = 0.09$, ricavare il corrispondente valore di $\sigma$. Verificare se tale valore appartiene all'intervallo di confidenza ottenuto per la deviazione standard e **commentare criticamente il risultato: il fatto che il valore appartenga, oppure non appartenga, all'intervallo era un risultato scontato? Motivare la risposta.**

### Svolgimento teorico
- Test $z$: $Z=(\bar X-3.2)/(0.3/\sqrt n)\sim N(0,1)$; rifiuto se $z>z_{0.95}=1.645$.
- Stima varianza campionaria $s^2=\frac{1}{n-1}\sum(x_i-\bar x)^2$.
- IC varianza: $\left(\frac{(n-1)s^2}{\chi^2_{n-1;0.975}};\ \frac{(n-1)s^2}{\chi^2_{n-1;0.025}}\right)$; IC per $\sigma$ = radici.
- $\bar x=3.2833$, $s=0.29797$, $s^2=0.08879$.

### Codice R e output
```r
x <- c(2.8,3.4,3.1,3.6,3.0,3.7,3.3,3.5,2.9,3.6,3.1,3.4)
n<-12; xbar<-mean(x); s<-sd(x)               # 3.2833 ; 0.29797
z <- (xbar-3.2)/(0.3/sqrt(n))                # 0.9623
qnorm(0.95); 1-pnorm(z)                      # 1.645 ; p = 0.1680
s; s^2                                       # 0.298 ; 0.0888
chi_l <- qchisq(0.025,11); chi_u <- qchisq(0.975,11)
CI_s2 <- (n-1)*var(x)/c(chi_u, chi_l)        # [0.04456 ; 0.25596]
sqrt(CI_s2)                                  # [0.2111 ; 0.5059]
0.3 > 0.2111 && 0.3 < 0.5059                 # TRUE
```

### Risultati e commento
1. **Test**: $z=0.962<1.645$, **$p=0.168$** → **non si rifiuta $H_0$**: il consumo medio non è significativamente maggiore di 3.2 Wh.
2. **$\hat\sigma^2=s^2=0.0888$**, deviazione standard stimata **$\hat\sigma=0.298$** (valori vicini alla $\sigma$ dichiarata).
3. **IC 95% per $\sigma^2$: $[0.0446;\,0.2560]$**; per $\sigma$: **$[0.211;\,0.506]$**.
4. $\sigma=0.3$ (da $\sigma^2=0.09$) **appartiene all'IC**. Il risultato **non era scontato**: l'IC per $\sigma^2$ si basa sulla stima campionaria $s^2$ (variabile casuale) ed è costruito per contenere il vero $\sigma^2$ solo con probabilità 0.95; la sua inclusione è però coerente con il fatto che $s^2\approx\sigma^2$ e che il test sulla media (che usava $\sigma^2=0.09$) non ha rifiutato.

---

## Esercizio 5 — MLE di $\theta$ (densità di Rayleigh)

### Testo (integrale)

Si consideri un campione casuale di $n$ osservazioni da una popolazione $X$ con funzione di densità

$$f(x;\theta) = \frac{2x}{\theta}\, e^{-x^2/\theta}, \qquad x > 0,\ \theta > 0$$

1. Scrivere la funzione di log-verosimiglianza di $\theta$.
2. Calcolare lo stimatore di massima verosimiglianza di $\theta$.
3. Avendo osservato il seguente campione casuale di $n = 8$ osservazioni
$$x = (0.8,\ 1.1,\ 1.3,\ 0.9,\ 1.5,\ 1.2,\ 1.0,\ 1.4),$$
determinare la stima di massima verosimiglianza di $\theta$.
4. Stabilire se è più plausibile il valore $\theta = 1.2$ oppure il valore $\theta = 1.8$, motivando la risposta sulla base della log-verosimiglianza.

### Svolgimento teorico
$$l(\theta)=\sum\log x_i+n\log 2-n\log\theta-\frac{\sum x_i^2}{\theta}.$$
$$\frac{\partial l}{\partial\theta}=-\frac{n}{\theta}+\frac{\sum x_i^2}{\theta^2}=0\;\Rightarrow\;\hat\theta_{MLE}=\frac{\sum x_i^2}{n}.$$

### Codice R e output
```r
x <- c(0.8,1.1,1.3,0.9,1.5,1.2,1.0,1.4)
sum(x^2)                          # 11
theta_hat <- 11/8                 # 1.375
ll <- function(th) sum(log(x)) + 8*log(2) - 8*log(th) - sum(x^2)/th
ll(1.2); ll(1.8)                  # -4.1266 ; -4.3148
ll(1.375)                         # -4.0490
```

### Risultati e commento
- **$\hat\theta_{MLE}=\sum x_i^2/n = 11/8 = 1.375$**.
- $l(1.2)=-4.127>l(1.8)=-4.315$ → **$\theta=1.2$ è più plausibile** di $\theta=1.8$ (è anche il più vicino al MLE 1.375).

---

## Riepilogo dei risultati principali

| Esercizio | Risultato chiave |
|---|---|
| 1 – quakes | depth più variabile (CV 69%); superficie: mag media 4.70 vs 4.53; P(high|superf.)=0.299 vs 0.194, $\chi^2=13.85$, $p=0.0002$; $r=0.851$, $R^2=0.724$ |
| 2 – Consegne | $P(\text{errore})=0.061$; $P(C|E^c)=0.665$; $P(X=2)=0.131$; $P(X\le1)=0.836$ |
| 3 – ANOVA quakes | mag_class e depth_class e interazione tutti significativi ($p<0.005$); Tukey: solo cella standard n.s. |
| 4 – Consumo IA | $z=0.962$, $p=0.168$ n.r. H0; $s^2=0.0888$; IC σ² [0.045; 0.256], IC σ [0.211; 0.506]; σ=0.3 incluso (non scontato) |
| 5 – MLE Rayleigh | $\hat\theta=1.375$; $\theta=1.2$ più plausibile di 1.8 |
