# fallisce: eterogeneita, piu_eterogenea
# indice di Gini senza dividere per il massimo: cresce con il numero di modalità
data(CO2)

# 1. Variabili quantitative
v <- as.data.frame(CO2)[c("conc", "uptake")]
summary(v)
medie <- sapply(v, mean)
mediane <- sapply(v, median)
deviazioni <- sapply(v, sd)
table(CO2$conc) # 7 concentrazioni scelte da chi ha fatto l'esperimento

par(mfrow = c(2, 2))
hist(CO2$conc, main = "Concentrazione", xlab = "conc (mL/L)", ylab = "Frequenza")
hist(CO2$uptake, main = "Assorbimento", xlab = "uptake", ylab = "Frequenza")
boxplot(CO2$conc, main = "Concentrazione")
boxplot(CO2$uptake, main = "Assorbimento")
par(mfrow = c(1, 1))

# unità di misura diverse: coefficiente di variazione
variabilita <- deviazioni / medie
variabilita
piu_variabile <- names(which.max(variabilita))

# 2. Singole piante
media_pianta <- tapply(CO2$uptake, CO2$Plant, mean)
max_pianta <- tapply(CO2$uptake, CO2$Plant, max)
min_pianta <- tapply(CO2$uptake, CO2$Plant, min)
rbind(media = media_pianta, massimo = max_pianta, minimo = min_pianta)
pianta_piu_alta <- names(which.max(media_pianta))
pianta_piu_bassa <- names(which.min(media_pianta))
barplot(sort(media_pianta), las = 2, ylab = "uptake medio")

# 3. Variabili qualitative
freq_ass_type <- table(CO2$Type)
freq_rel_type <- prop.table(freq_ass_type)
freq_ass_plant <- table(CO2$Plant)
freq_rel_plant <- prop.table(freq_ass_plant)
freq_rel_type
freq_rel_plant

# indice di Gini diviso per il suo massimo, (k - 1) / k
gini_norm <- function(p) 1 - sum(p^2)
eterogeneita <- c(Type = gini_norm(freq_rel_type), Plant = gini_norm(freq_rel_plant))
eterogeneita
piu_eterogenea <- names(which.max(eterogeneita))

# 4. Relazione tra conc e uptake
correlazione <- cor(CO2$conc, CO2$uptake)
correlazione
modello <- lm(uptake ~ conc, data = CO2)
sintesi <- summary(modello)
sintesi
r2 <- sintesi$r.squared
t_pendenza <- sintesi$coefficients["conc", "t value"]
p_pendenza <- sintesi$coefficients["conc", "Pr(>|t|)"]
plot(CO2$conc, CO2$uptake, xlab = "conc (mL/L)", ylab = "uptake")
abline(modello, col = "red")

residui <- residuals(modello)
par(mfrow = c(1, 2))
plot(fitted(modello), residui, xlab = "Valori stimati", ylab = "Residui")
abline(h = 0, lty = 2)
qqnorm(residui)
qqline(residui)
par(mfrow = c(1, 1))
shapiro.test(residui)
tapply(residui, CO2$conc, mean) # negativi agli estremi, positivi al centro
