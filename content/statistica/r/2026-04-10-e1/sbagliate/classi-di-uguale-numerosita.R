# fallisce: pop15_cat, sr_media, sr_mediana, sr_sd, freq_ass, freq_rel, eterogeneita
# usa i terzili: uguale numerosità, non uguale ampiezza
data(LifeCycleSavings)
d <- LifeCycleSavings

# 1. Distribuzioni
v <- d[c("sr", "dpi")]
summary(v)
par(mfrow = c(2, 2))
hist(d$sr, main = "sr", xlab = "Tasso di risparmio (%)", ylab = "Frequenza")
hist(d$dpi, main = "dpi", xlab = "Reddito disponibile pro capite", ylab = "Frequenza")
boxplot(d$sr, main = "sr")
boxplot(d$dpi, main = "dpi")
par(mfrow = c(1, 1))

# ordini di grandezza e unità diversi: coefficiente di variazione
variabilita <- sapply(v, sd) / sapply(v, mean)
variabilita
piu_variabile <- names(which.max(variabilita))

# 2. Classi di uguale ampiezza
estremi <- quantile(d$pop15, c(0, 1/3, 2/3, 1))
estremi
pop15_cat <- cut(d$pop15, estremi, include.lowest = TRUE, labels = c("basso", "medio", "alto"))
sr_media <- tapply(d$sr, pop15_cat, mean)
sr_mediana <- tapply(d$sr, pop15_cat, median)
sr_sd <- tapply(d$sr, pop15_cat, sd)
rbind(media = sr_media, mediana = sr_mediana, sd = sr_sd)
boxplot(d$sr ~ pop15_cat, xlab = "Popolazione sotto i 15 anni", ylab = "sr")

# 3. Frequenze ed eterogeneità
freq_ass <- table(pop15_cat)
freq_rel <- prop.table(freq_ass)
freq_ass
freq_rel
# indice di Gini: con tre classi il massimo è 1 - 1/3
eterogeneita <- 1 - sum(freq_rel^2)
c(gini = eterogeneita, normalizzato = eterogeneita / (1 - 1/3))

# 4. dpi e sr
plot(d$dpi, d$sr, xlab = "dpi", ylab = "sr")
correlazione <- cor(d$dpi, d$sr)
correlazione
modello <- lm(sr ~ dpi, data = d)
abline(modello, col = "red")
sintesi <- summary(modello)
sintesi
t_pendenza <- sintesi$coefficients[2, "t value"]
p_pendenza <- sintesi$coefficients[2, "Pr(>|t|)"]
r2 <- sintesi$r.squared

residui <- residuals(modello)
par(mfrow = c(1, 2))
plot(fitted(modello), residui, xlab = "Valori stimati", ylab = "Residui")
abline(h = 0, lty = 2)
qqnorm(residui)
qqline(residui)
par(mfrow = c(1, 1))
shapiro.test(residui)
