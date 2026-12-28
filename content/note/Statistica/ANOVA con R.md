# Statistica — ANOVA con R

Riferimento: Laboratorio R — Analisi della Varianza (ANOVA)

---

## 1. Il Problema Fondamentale

Come confrontare le **medie di tre o più gruppi** contemporaneamente?

**Esempio:** tre fertilizzanti (A, B, C) vengono testati su parcelle di terreno per valutare la resa del raccolto. Vogliamo sapere se producono **rese medie diverse**.

```r
# Dati: resa in kg/ha per ciascun fertilizzante
fertilizzante_A <- c(42, 45, 47, 43)
fertilizzante_B <- c(49, 51, 50, 52)
fertilizzante_C <- c(46, 44, 45, 43)

# Combiniamo i dati
resa <- c(fertilizzante_A, fertilizzante_B, fertilizzante_C)
gruppo <- factor(rep(c("A", "B", "C"), each = 4))

# Medie di gruppo
medie <- tapply(resa, gruppo, mean)
print(round(medie, 2))
#    A     B     C
# 44.25 50.50 44.50
```

**Domanda:** le differenze osservate tra le medie sono dovute al caso o sono **significative**? L'ANOVA risponde a questa domanda!

### Visualizzazione dei dati

```r
# Boxplot usando base R
boxplot(resa ~ gruppo,
        col = c("lightblue", "lightgreen", "lightcoral"),
        main = "Confronto Rese per Fertilizzante",
        xlab = "Fertilizzante",
        ylab = "Resa (kg/ha)",
        ylim = c(40, 55))

# Aggiungiamo le medie
points(1:3, medie, pch = 19, col = "red", cex = 1.5)
legend("topleft", legend = "Media", pch = 19, col = "red")
```

Il gruppo B sembra avere rese più alte, ma serve un **test statistico** per confermarlo.

---

## 2. ANOVA a Una Via (One-Way ANOVA)

### Il modello

L'ANOVA confronta le medie di $k \geq 2$ gruppi.

**Ipotesi:**

- $H_0$: $\mu_1 = \mu_2 = \dots = \mu_k$ (tutte le medie sono uguali)
- $H_1$: **almeno una media differisce**

**Modello:**

$$Y_{ij} = \mu + \alpha_i + \varepsilon_{ij}$$

dove:

- $\mu$ = media generale
- $\alpha_i$ = effetto del gruppo $i$
- $\varepsilon_{ij} \sim \mathcal{N}(0, \sigma^2)$ = errore casuale

**Assunzioni:**

1. **Indipendenza:** le osservazioni sono indipendenti
2. **Normalità:** i residui seguono una distribuzione normale
3. **Omoschedasticità:** le varianze sono uguali tra i gruppi

### Scomposizione della variabilità

L'idea chiave dell'ANOVA è scomporre la variabilità totale in due componenti:

$$\mathrm{SST} = \mathrm{SSB} + \mathrm{SSW}$$

$$\mathrm{SST} = \sum_{i=1}^{k}\sum_{j=1}^{n_i} (Y_{ij} - \bar{Y})^2$$

$$\mathrm{SSB} = \sum_{i=1}^{k} n_i \, (\bar{Y}_i - \bar{Y})^2$$

$$\mathrm{SSW} = \sum_{i=1}^{k}\sum_{j=1}^{n_i} (Y_{ij} - \bar{Y}_i)^2$$

con:

- $\bar{Y}$ = media generale
- $\bar{Y}_i$ = media del gruppo $i$
- $n_i$ = numerosità del gruppo $i$
- $k$ = numero di gruppi
- $N = \sum_{i=1}^{k} n_i$ = numerosità totale

| Componente | Significato |
|---|---|
| **SST** (Total Sum of Squares) | Variabilità totale |
| **SSB** (Between Sum of Squares) | Variabilità **tra** gruppi |
| **SSW** (Within Sum of Squares) | Variabilità **entro** i gruppi |

### Statistica test

$$F = \frac{\mathrm{MSB}}{\mathrm{MSW}} = \frac{\mathrm{SSB}/(k-1)}{\mathrm{SSW}/(N-k)} \sim F_{k-1,\,N-k}$$

**Logica del test:**

- Se SSB è **grande** rispetto a SSW → le medie dei gruppi sono molto diverse → F grande → possibile **rifiuto di $H_0$**
- Se SSB è **piccola** rispetto a SSW → la variabilità è dovuta soprattutto al caso → F vicino a 1 → **non si rifiuta $H_0$**

**Decisione:**

- Se p-value < $\alpha$ (es. 0.05) → **rifiutiamo $H_0$**: almeno una media è diversa
- Altrimenti → **non rifiutiamo $H_0$**: non ci sono evidenze di differenze tra le medie

### ANOVA in R

```r
# Dati
resa <- c(42, 45, 47, 43,   # Fertilizzante A
          49, 51, 50, 52,   # Fertilizzante B
          46, 44, 45, 43)   # Fertilizzante C
gruppo <- factor(rep(c("A", "B", "C"), each = 4))
dati <- data.frame(resa, gruppo)

# Statistiche descrittive
media_generale <- mean(dati$resa)               # 46.41667
medie_gruppo <- tapply(dati$resa, dati$gruppo, mean)
#    A     B     C
# 44.25 50.50 44.50

n_i <- table(dati$gruppo)
k <- length(n_i)        # numero di gruppi = 3
N <- length(dati$resa)  # numero totale di osservazioni = 12

# SST: Total Sum of Squares
SST <- sum((dati$resa - media_generale)^2)      # 124.9167

# SSB: Between Sum of Squares (tra i gruppi)
SSB <- sum(n_i * (medie_gruppo - media_generale)^2)   # 100.1667

# SSW: Within Sum of Squares (entro i gruppi)
SSW <- sum((dati$resa - rep(medie_gruppo, each = 4))^2)   # 24.75

# Controllo: SST = SSB + SSW → TRUE
SST == (SSB + SSW)

# ANOVA con aov()
modello_anova <- aov(resa ~ gruppo, data = dati)
summary(modello_anova)
```

**Output:**
```
            Df Sum Sq Mean Sq F value   Pr(>F)
gruppo       2 100.17   50.08   18.21 0.000686 ***
Residuals    9  24.75    2.75
---
Signif. codes:  0 '***' 0.001 '**' 0.01 '*' 0.05 '.' 0.1 ' ' 1
```

```r
# Estrazione dei risultati
anova_summary <- summary(modello_anova)[[1]]
p_value <- anova_summary$`Pr(>F)`[1]            # 0.000686

# H₀: μ_A = μ_B = μ_C vs H₁: almeno una media differisce
cat("p-value =", format.pval(p_value, digits = 4), "\n")

if(p_value < 0.05) {
  cat("Decisione: RIFIUTO H₀ (p < 0.05)\n")
  cat("Le medie dei tre fertilizzanti sono significativamente diverse\n")
  cat("→ Ma QUALE fertilizzante è migliore? Serve un test POST-HOC!\n")
} else {
  cat("Decisione: NON RIFIUTO H₀ (p ≥ 0.05)\n")
}
```

---

## 3. Test Post-Hoc di Tukey (HSD)

Dopo aver rifiutato $H_0$ con l'ANOVA, sappiamo che **almeno una media differisce**, ma non sappiamo **quale**. Il test di Tukey HSD (**H**onestly **S**ignificant **D**ifference) confronta tutte le coppie di gruppi mantenendo sotto controllo l'errore complessivo di I specie.

### Come funziona

1. Calcoliamo la **MSE** (Mean Square Error) dall'ANOVA, cioè la varianza residua entro i gruppi:

$$\mathrm{MSE} = \frac{\mathrm{SSW}}{N - k}$$

2. Calcoliamo il valore critico $q_{\alpha}$ della distribuzione **Studentized Range** (tiene conto di quanti gruppi stiamo confrontando e dei gradi di libertà dell'errore).

3. La **HSD** è la differenza minima significativa tra due medie:

$$\mathrm{HSD} = q_{\alpha}(k, df_E) \, \sqrt{\frac{\mathrm{MSE}}{n}}$$

**Nella pratica:**

- calcoliamo un unico HSD e poi confrontiamo tutte le coppie di medie
- se la differenza tra due medie è **maggiore o uguale a HSD**, la differenza è **significativa**

### Tukey in R

```r
library(stats)

# Test di Tukey
tukey_result <- TukeyHSD(modello_anova, conf.level = 0.95)
print(tukey_result)
```

**Output:**
```
  Tukey multiple comparisons of means
    95% family-wise confidence level

Fit: aov(formula = resa ~ gruppo, data = dati)

$gruppo
     diff       lwr       upr     p adj
B-A  6.25  2.976083  9.523917 0.0012342
C-A  0.25 -3.023917  3.523917 0.9753216
C-B -6.00 -9.273917 -2.726083 0.0016346
```

**Regola di interpretazione:**
- Se l'intervallo di confidenza **NON include 0** → differenza **significativa**
- Se l'intervallo **INCLUDE 0** → differenza **non significativa**

| Confronto | Differenza | p adj | Conclusione |
|---|---|---|---|
| B - A | 6.25 | 0.0012 | **Significativa** (B > A) |
| C - A | 0.25 | 0.9753 | Non significativa |
| C - B | -6.00 | 0.0016 | **Significativa** (B > C) |

Il fertilizzante **B** è significativamente migliore di A e C; A e C non differiscono.

```r
# Grafico
plot(tukey_result, las = 1, col = "blue")
abline(v = 0, lty = 2, col = "red", lwd = 2)
```

---

## 4. ANOVA a Due Vie (Two-Way ANOVA)

L'ANOVA a due vie permette di studiare l'effetto di **due fattori** contemporaneamente e di valutare la loro **interazione**.

**Esempio:** effetto del metodo di produzione (A1, A2) e della temperatura (B1, B2, B3) sulla quantità prodotta.

$$Y_{ijk} = \mu + \alpha_i + \beta_j + (\alpha\beta)_{ij} + \varepsilon_{ijk}$$

dove:

- $\mu$ = media generale
- $\alpha_i$ = effetto del fattore A al livello $i$
- $\beta_j$ = effetto del fattore B al livello $j$
- $(\alpha\beta)_{ij}$ = effetto di **interazione** tra i livelli di A e B
- $\varepsilon_{ijk} \sim \mathcal{N}(0, \sigma^2)$ = errore casuale

### Ipotesi da testare

1. $H_0^A$: il fattore A non ha effetto ($\alpha_i = 0 \ \forall i$)
2. $H_0^B$: il fattore B non ha effetto ($\beta_j = 0 \ \forall j$)
3. $H_0^{AB}$: nessuna interazione tra A e B ($(\alpha\beta)_{ij} = 0 \ \forall i,j$)

Si leggono **tre valori F e tre p-value**: uno per il fattore A, uno per il fattore B, uno per l'interazione A×B.

### Concetto di interazione

L'effetto di un fattore **dipende dal livello** dell'altro fattore.

- **NESSUNA interazione:** l'effetto del fattore A è lo **STESSO** per tutti i livelli del fattore B → **linee parallele**
- **CON interazione:** l'effetto del fattore A **DIPENDE** dal livello del fattore B → **linee che si incrociano**

> Se c'è interazione significativa, gli **effetti principali vanno interpretati con cautela**!

### Decomposizione della variabilità

$$SS_T = SS_A + SS_B + SS_{AB} + SS_E$$

dove:

$$SS_T = \sum_{i=1}^{a}\sum_{j=1}^{b}\sum_{k=1}^{n_{ij}}\left(Y_{ijk} - \bar{Y}\right)^2 \quad \text{(variabilità totale)}$$

$$SS_A = \sum_{i=1}^{a} n_i \left(\bar{Y}_{A_i} - \bar{Y}\right)^2 \quad \text{(variabilità spiegata dal fattore A)}$$

$$SS_B = \sum_{j=1}^{b} n_j \left(\bar{Y}_{B_j} - \bar{Y}\right)^2 \quad \text{(variabilità spiegata dal fattore B)}$$

$$SS_{AB} = \sum_{i=1}^{a}\sum_{j=1}^{b} n_{ij} \left(\bar{Y}_{A_i B_j} - \bar{Y}_{A_i} - \bar{Y}_{B_j} + \bar{Y}\right)^2 \quad \text{(variabilità dovuta all'interazione)}$$

$$SS_E = \sum_{i=1}^{a}\sum_{j=1}^{b}\sum_{k=1}^{n_{ij}}\left(Y_{ijk} - \bar{Y}_{A_i B_j}\right)^2 \quad \text{(variabilità interna alle combinazioni A×B)}$$

### Medie dei quadrati e statistiche F

$$\mathrm{MS}_A = \frac{SS_A}{a-1}, \quad \mathrm{MS}_B = \frac{SS_B}{b-1}, \quad \mathrm{MS}_{AB} = \frac{SS_{AB}}{(a-1)(b-1)}, \quad \mathrm{MSE} = \frac{SS_E}{\sum_{i,j}(n_{ij}-1)}$$

$$F_A = \frac{\mathrm{MS}_A}{\mathrm{MSE}} \sim F_{a-1,\,df_E}, \quad F_B = \frac{\mathrm{MS}_B}{\mathrm{MSE}} \sim F_{b-1,\,df_E}, \quad F_{AB} = \frac{\mathrm{MS}_{AB}}{\mathrm{MSE}} \sim F_{(a-1)(b-1),\,df_E}$$

con $df_E = \sum_{i,j}(n_{ij}-1)$.

| Simbolo | Significato |
|---|---|
| $a$ | numero di livelli del fattore A |
| $b$ | numero di livelli del fattore B |
| $n_{ij}$ | osservazioni nella combinazione A livello $i$, B livello $j$ |
| $n_i$ | osservazioni totali nel livello $i$ del fattore A |
| $n_j$ | osservazioni totali nel livello $j$ del fattore B |
| $N$ | numero totale di osservazioni |

Confrontando ciascun F con il valore critico (o col p-value), decidiamo se rifiutare $H_0$ per il fattore A, B o l'interazione.

---

## 5. Esempio in R: ANOVA a Due Vie

Studiamo l'effetto di:

- **Fattore A:** metodo di produzione (A1, A2)
- **Fattore B:** temperatura (B1, B2, B3)

sulla produzione (unità prodotte). N = 18 osservazioni (3 repliche per cella).

```r
# Dati
produzione <- c(
  9, 10, 11,      # A1-B1
  11, 12, 13,     # A1-B2
  13, 14, 15,     # A1-B3
  10, 11, 12,     # A2-B1
  12, 13, 14,     # A2-B2
  12, 13, 14      # A2-B3
)

metodo <- factor(rep(c("A1", "A2"), each = 9))
temperatura <- factor(rep(rep(c("B1", "B2", "B3"), each = 3), 2))

dati_prod <- data.frame(produzione, metodo, temperatura)

# Medie di cella (ogni combinazione A×B)
dati_prod |>
  group_by(metodo, temperatura) |>
  summarize(medie_cond = mean(produzione))
# A1: B1 = 10, B2 = 12, B3 = 14
# A2: B1 = 11, B2 = 13, B3 = 13

# Medie marginali per metodo → A1 = 12, A2 = 12.3
# Medie marginali per temperatura → B1 = 10.5, B2 = 12.5, B3 = 13.5
# Media generale = 12.16667

# Boxplot
boxplot(produzione ~ metodo, data = dati_prod,
        main = "Distribuzione della produzione per Metodo (A)",
        xlab = "Metodo", ylab = "Produzione", las = 2)

boxplot(produzione ~ temperatura, data = dati_prod,
        main = "Distribuzione della produzione per Temperatura (B)",
        xlab = "Temperatura", ylab = "Produzione", las = 2)

boxplot(produzione ~ metodo * temperatura, data = dati_prod,
        main = "Distribuzione per Combinazione A×B",
        xlab = "Metodo:Temperatura", ylab = "Produzione", las = 2)

# ANOVA a due vie (con interazione)
modello <- aov(produzione ~ metodo * temperatura, data = dati_prod)
summary(modello)
```

**Output:**
```
                   Df Sum Sq Mean Sq F value   Pr(>F)
metodo             1    0.5     0.5     0.5 0.493004
temperatura        2   28.0    14.0    14.0 0.000729 ***
metodo:temperatura 2    4.0     2.0     2.0 0.177979
Residuals         12   12.0     1.0
---
Signif. codes:  0 '***' 0.001 '**' 0.01 '*' 0.05 '.' 0.1 ' ' 1
```

### Interpretazione

1. **Fattore metodo (A):** $F = 0.5$, p = 0.493 → **non significativo**. I due metodi di produzione (A1 e A2) non differiscono in modo significativo sulla produzione.
2. **Fattore temperatura (B):** $F = 14.0$, p = 0.0007 → **molto significativo**. La temperatura ha un effetto non trascurabile: almeno una temperatura differisce dalle altre.
3. **Interazione metodo × temperatura:** $F = 2.0$, p = 0.178 → **non significativa**. L'effetto del metodo non dipende dalla temperatura; gli effetti sono **additivi**.

**Conclusione:** la temperatura è il fattore più influente; il metodo da solo non è significativo; non c'è interazione, quindi possiamo considerare gli effetti separatamente.

### Test post-hoc per il fattore significativo

La temperatura è l'unico fattore significativo → usiamo Tukey HSD per capire **quali livelli** differiscono.

```r
# Test di Tukey per il fattore temperatura
tukey_temp <- TukeyHSD(modello, "temperatura")
tukey_temp
```

**Output:**
```
$temperatura
      diff        lwr      upr     p adj
B2-B1    2  0.4597082 3.540292 0.0120491
B3-B1    3  1.4597082 4.540292 0.0006043
B3-B2    1 -0.5402918 2.540292 0.2337352
```

| Confronto | Differenza media | IC 95% | p adj | Conclusione |
|---|---|---|---|---|
| B2 vs B1 | 2 | [0.46, 3.54] | 0.012 | **Significativo** (B2 produce più di B1) |
| B3 vs B1 | 3 | [1.46, 4.54] | 0.001 | **Molto significativo** (B3 produce più di B1) |
| B3 vs B2 | 1 | [-0.54, 2.54] | 0.234 | Non significativo |

```r
plot(tukey_temp, las = 1, col = "blue")
```

### Tukey per tutti i fattori

```r
# Tukey per tutti i fattori principali e per l'interazione
tukey_completo <- TukeyHSD(modello)
tukey_completo
plot(tukey_completo, las = 1, col = "blue")
```

### Nota didattica: ANOVA vs Tukey per l'interazione

- L'interazione metodo × temperatura **non era significativa** nell'ANOVA (F = 2.0, p = 0.178) → globalmente non ci sono prove che l'effetto di un fattore dipenda dall'altro.
- Alcuni confronti puntuali di Tukey sulle combinazioni A×B hanno IC che non includono 0 (es. A2:B2 - A1:B1: diff = 3, IC [0.26, 5.74], p = 0.029), ma **non giustificano da soli conclusioni sull'interazione**.

> Il **test globale (ANOVA)** ha più peso per decidere se c'è interazione; i **test post-hoc** mostrano dettagli, ma vanno interpretati con cautela.

---

## 6. Verifica delle Assunzioni

L'ANOVA assume:

1. **Normalità** dei residui
2. **Omogeneità delle varianze** (omoschedasticità)
3. **Indipendenza** delle osservazioni

```r
# Test di normalità
res <- residuals(modello)
shapiro.test(res)          # H₀: dati normali. Se p > 0.05 → ok
qqnorm(res); qqline(res, col = "red")

# Test di omogeneità delle varianze -------------------------------------------
# 'car' NON è installato: le due alternative qui sotto funzionano sempre.

# (a) Bartlett: sensibile alla NON-normalità dei residui
bartlett.test(res ~ gruppo, data = dati)

# (b) Brown-Forsythe (= Levene centrato sulla mediana): robusto, in 'stats'
#     E' questa la versione da usare all'esame se leggi "Levene".
oneway.test(abs(res - median(res)) ~ gruppo, data = dati)
```

> ⚠️ **La trappola più comune su questo argomento.** Scrivere `oneway.test(residuals(m) ~ gruppo)` thinking di fare Levene **è sbagliato**: quel comando confronta le **medie** dei residui per gruppo, cioè verifica che siano tutte uguali a zero — informazione priva di senso in un modello con intercetta. Il test di Levene/Brown-Forsythe si ottiene passando a `oneway.test` la trasformata dei residui per la mediana, `abs(res - median(res))`.

---

## 7. Tabella Riepilogativa

| Concetto | Formula | Interpretazione |
|---|---|---|
| **Modello 1 via** | $Y_{ij} = \mu + \alpha_i + \varepsilon_{ij}$ | Effetto del gruppo $i$ sulla risposta |
| **Scomposizione** | $\mathrm{SST} = \mathrm{SSB} + \mathrm{SSW}$ | Variabilità totale = tra + entro gruppi |
| **Statistica F** | $F = \frac{\mathrm{SSB}/(k-1)}{\mathrm{SSW}/(N-k)} \sim F_{k-1,\,N-k}$ | Confronto tra e entro gruppi |
| **Tukey HSD** | $\mathrm{HSD} = q_{\alpha}(k, df_E) \, \sqrt{\frac{\mathrm{MSE}}{n}}$ | Differenza minima significativa |
| **Modello 2 vie** | $Y_{ijk} = \mu + \alpha_i + \beta_j + (\alpha\beta)_{ij} + \varepsilon_{ijk}$ | Due fattori + interazione |
| **Scomposizione 2 vie** | $SS_T = SS_A + SS_B + SS_{AB} + SS_E$ | Variabilità per A, B, interazione, errore |

### Tabella Riepilogativa — Comandi R

| Scopo | Comando |
|---|---|
| ANOVA a una via | `aov(y ~ group, data = ...)` |
| ANOVA a due vie | `aov(y ~ A * B, data = ...)` |
| Sommario | `summary(mod)` |
| Medie di gruppo | `tapply(y, group, mean)` |
| Boxplot per gruppo | `boxplot(y ~ group)` |
| Tukey HSD | `TukeyHSD(mod)` o `TukeyHSD(mod, "fattore")` |
| Grafico confronti | `plot(TukeyHSD(mod))` |
| Residui | `residuals(mod)` |
| Normalità residui | `shapiro.test(residuals(mod))` |
| Omogeneità varianze | `bartlett.test(...)` o Brown-Forsythe `oneway.test(abs(res-median(res)) ~ gruppo)` |

---

## 8. Template operativo d'esame — ANOVA a due vie (tutti gli appelli 2026)

### 9.1 Sequenza di R, identica per tutti i 7 appelli

```r
# 0. costruisci i fattori (dichiara SEMPRE il metodo: quantile, mediana, media)
#    6 lug:   depth <= mean(depth)           -> superficiale / profondo
#    6 lug:   mag    >= quantile(mag, .75)   -> high / standard
#    19 feb:  lstat  terzili                  -> basso / medio / alto
#    19 feb:  rm     > median(rm)             -> poche / molte
#    5 feb:   npreg  terzili                 -> basso / medio / alto
#    8 giu:   Income <= quantile(Income,.25) -> low / standard
#    10 apr:  dpi terzili, ddpi mediana

# 1. medie per livello e per combinazione
with(d, tapply(y, list(fattoreA, fattoreB), mean))

# 2. grafico
boxplot(y ~ fattoreA * fattoreB, data = d)
interaction.plot(fattoreA, fattoreB, y, data = d)   # grafico di interazione

# 3. modello e tabella
m <- aov(y ~ fattoreA * fattoreB, data = d)
summary(m)

# 4. confronti multipli (SOLO se un effetto è significativo)
TukeyHSD(m)
TukeyHSD(m, "fattoreA")

# 5. assunzioni
shapiro.test(residuals(m))                       # normalita'
bartlett.test(residuals(m) ~ fattoreA, data = d)   # omogeneita' (omogeneita' normale)
oneway.test(abs(residuals(m) - median(residuals(m))) ~ fattoreA, data = d)  # Brown-Forsythe
```

> **`car` non è installato su questa macchina**: `leveneTest()` e `car::Anova()` non sono disponibili. Alternative di base: `bartlett.test()` per l'omogeneità e `oneway.test()` per il test di **Brown-Forsythe**, che è la versione centrata sulla mediana del test di Levene. Se serve il tipo II/III di somma di quadrati, installare `car` con `install.packages("car")`.
>
> ⚠️ **Trappola:** `oneway.test(residui ~ gruppo)` **non** è un test di Levene — confronta le *medie* dei residui. Per il Levene/Brown-Forsythe devi passare a `oneway.test` la trasformata `abs(residui - median(residui))`.

### 9.2 Le 7 tabelle ANOVA verificate

| Appello | Dataset | Risposta | $F$ fattore 1 | $F$ fattore 2 | $F$ interazione |
|---|---|---|---|---|---|
| 22 gen | `warpbreaks` (54) | `breaks` | `wool` 3.765 ($p$=0.058) | `tension` 8.498 ($p$=0.0007) \*\*\* | 4.189 ($p$=0.021) \* |
| 5 feb | `Pima.tr` (200) | `glu` | `type` 59.18 ($p$<.001) \*\*\* | `npreg_cat` 0.304 ($p$=0.738) | 1.978 ($p$=0.141) |
| 19 feb | `Boston` (504) | `medv` | `lstat_cat` 289.4 ($p$<.001) \*\*\* | `rm_cat` 15.05 ($p$=0.00012) \*\*\* | 13.87 ($p$=1.4e-6) \*\*\* |
| 10 apr | `LifeCycleSavings` (50) | `sr` | `dpi_cat` 3.53 ($p$=0.038) \* | `ddpi_cat` 7.08 ($p$=0.011) \* | 0.30 ($p$=0.744) |
| 8 giu | `state.x77` (50) | `Life.Exp` | `region` 9.59 ($p$=5.7e-5) \*\*\* | `LowIncome` 1.773 ($p$=0.190) | 0.109 ($p$=0.897) |
| 25 giu | `CO2` (84) | `uptake` | `Type` 52.51 ($p$<.001) \*\*\* | `Treatment` 15.42 ($p$=0.0002) \*\*\* | 3.522 ($p$=0.064) . |
| 6 lug | `quakes` (1000) | `stations` | `depth_class` 11.99 ($p$=0.0006) \*\*\* | `mag_class` 1241.4 ($p$<.001) \*\*\* | 8.654 ($p$=0.0033) \*\* |

### 9.3 I quattro schemi decisionali che si presentano all'esame

**Caso A — un solo fattore significativo, interazione no** (10 apr, 8 giu)
Si commenta l'effetto e si passa al Tukey **solo su quel fattore**. L'interazione non significativa legittima la lettura degli effetti principali.
> 10 apr: `ddpi_cat` $p = 0.011$ → Tukey su `ddpi_cat`: differenza $-3.08$ (`bassa` − `alta`), $p_{\text{adj}} = 0.011$, **significativa**.

> **Attenzione — effetto principale significativo ma nessuna coppia survives.** Nell'8 giugno `region` è fortemente significativa ($F = 9.59$, $p = 5.7\cdot10^{-5}$) e il Tukey conferma che il **Sud** differisce da tutte le altre regioni. Ma può capitare il contrario: nel 10 aprile `dpi_cat` ha $p = 0.038$ all'ANOVA e **nessuna** coppia raggiunge la significatività dopo la correzione di Tukey ($p_{\text{adj}} = 0.064$, $0.070$, $0.997$). Va detto esplicitamente: l'effetto globale è al limite della significatività, ma il confronto multiplo, che controlla l'errore di I tipo su tutte le coppie, **non** identifica coppie diverse. Non è una contraddizione, è il prezzo della correzione.

**Caso B — entrambi i fattori significativi, interazione no** (19 feb, 25 giu)
Si riportano i due effetti e si confrontano i due Tukey.
> 25 giu: `Type` (Quebec 35.3/31.8 vs Mississippi 26.0/15.8) e `Treatment` (nonchilled > chilled di 6.86 unità, $p = 0.0002$).

**Caso C — interazione significativa** (19 feb, 6 lug, 22 gen)
L'interazione **contamina** la lettura degli effetti principali: si commenta il **grafico di interazione**, non le medie marginali. Le linee non sono parallele.
> 6 lug: `depth_class:mag_class` $F = 8.65$, $p = 0.0033$ → l'effetto della profondità sulla numerosità di stazioni **dipende** dalla magnitudo. I margini del 19.4% (profondo) contro 29.9% (superficiale) di terremoti ad alta magnitudo **non** sono confrontabili separatamente.

**Caso D — nessun effetto significativo** (5 feb)
Si dichiara esplicitamente l'assenza di evidenza, **senza** forzare interpretazioni. Il 5 feb è l'esempio: solo `type` conta ($F = 59.18$), mentre il numero di gravidanze non ha effetto su `glu` ($p = 0.738$).

### 9.4 Tre insidie ricorrenti

1. **Celle vuote ⇒ `NA` nelle medie e nel Tukey.** Nell'8 giugno la cella North Central × low è **vuota** (nessuno dei 12 stati ha reddito $\le Q_1$): `tapply` restituisce `NA` e `TukeyHSD` non può confrontare quella combinazione. Va detto a parole, non aggirato.
2. **Disegno sbilanciato ⇒ quadrati di tipo I.** `aov()` usa il tipo I, che **ordina** i termini nella formula: con fattori sbilanciati l'attribuzione della variabilità fra fattore 1 e fattore 2 dipende dall'ordine di scrittura. Nell'8 giugno (13 low su 50, distribuiti 2/10/0/1) e nel 19 feb (celle 149/20, 60/108, 44/125) il disegno è sbilanciato: **dichiararlo** nella soluzione.
3. **$df$ dell'interazione: $(r-1)(c-1)$, ma solo se il disegno è completo.** Con 2×2 → $df = 1$ (6 lug, 25 giu); con 3×2 → $df = 2$ (19 feb, 10 apr); con 4×2 → $df = 3$ *se completo*, $df = 2$ se manca una cella (8 giu, 5 feb).
   Il valore nel sommario è la **verifica**: se non torna, o il fattore non è stato convertito con `factor()`, o il disegno ha celle vuote.
   **Regola con celle mancanti** (verificata su `ToothGrowth`): ogni cella vuota toglie un $df$ all'interazione.

   | Disegno | $df$ interazione |
   |---|---|
   | 3×2 completo (6 celle) | 2 |
   | 3×2 con 1 cella vuota (5 celle) | 1, e `tapply(..., mean)` dà `NA` in quella cella |
   | 3×2 con 2 celle vuote sullo stesso fattore | `NA`: l'interazione **non è stimabile** e `anova()` non la riporta |
   | 3×2 con 2 celle vuote su fattori diversi | 1 |

   Quando una cella è vuota il bilanciamento è rotto: i quadrati di tipo I di `aov()` diventano ordine-dipendenti, quindi il confronto tra fattori va dichiarato come fatto sul **primo fattore** della formula.

### 9.5 Il test di Tukey in pratica

```r
m <- aov(breaks ~ wool*tension, data = warpbreaks)
TukeyHSD(m, "tension")
#            diff       lwr      upr  p adj
# M-L   -10.00000 -18.81965 -1.18035 0.0229   *
# H-L   -14.72222 -23.54187 -5.90258 0.0006   **
# H-M    -4.72222 -13.54187  4.09742 0.4049
```

Si applica il **controllo di Tukey** con family-wise $\alpha$: le coppie con `p adj < 0.05` differiscono davvero. Nell'esempio la tensione **M** differisce da **L** e **H** differisce da **L**, mentre **H** e **M** sono indistinguibili. Le medie di cella (A: 44.6/24.0/24.6; B: 28.2/28.8/18.8 per L/M/H) spiegano il risultato.

> **Quando non applicarlo**: se nessun effetto è significativo il Tukey non ha senso (5 feb, 8 giu per `LowIncome`). E l'interazione significativa rende i confronti marginali poco informativi: meglio `TukeyHSD(m, "fattoreA:fattoreB")` sulle combinazioni di cella.

---

## 9. Errori Comuni

1. **Dimenticare `factor()`:** se la variabile di raggruppamento è numerica (es. 0.5, 1, 2), R la tratta come covariata continua. Per l'ANOVA serve un **fattore categorico**:
   ```r
   dati$dose_f <- factor(dati$dose)
   mod <- aov(y ~ dose_f, data = dati)
   ```
2. **Fare Tukey senza ANOVA significativa:** i confronti post-hoc si fanno **solo dopo** aver rifiutato $H_0$.
3. **Interpretare gli effetti principali con interazione significativa:** se l'interazione è significativa, gli effetti principali vanno interpretati con cautela (meglio guardare i grafici di interazione).
4. **Confondere ANOVA e Tukey:** l'ANOVA dice *se* c'è differenza; il Tukey dice *quale* coppia differisce.

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Statistica Descrittiva con R]]
- [[Statistica/Regressione Lineare con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Statistica/Probabilità e Teorema di Bayes]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
