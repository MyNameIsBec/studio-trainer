# fallisce: estremi_classi, freq_classi
# classi di uguale ampiezza, non di uguale numerosità
library(MASS)
data(Pima.tr)
d <- Pima.tr

# 1. Distribuzioni
summary(d[c("bmi", "glu")])
par(mfrow = c(2, 2))
hist(d$bmi, main = "bmi", xlab = "Indice di massa corporea", ylab = "Frequenza")
hist(d$glu, main = "glu", xlab = "Glucosio", ylab = "Frequenza")
boxplot(d$bmi, main = "bmi")
boxplot(d$glu, main = "glu")
par(mfrow = c(1, 1))

# 2. Classi di uguale numerosità
estremi_classi <- seq(min(d$glu), max(d$glu), length.out = 5)
estremi_classi
classe <- cut(d$glu, estremi_classi, include.lowest = TRUE)
freq_classi <- table(classe)
freq_classi

# 3. Diabete
freq_ass <- table(d$type)
freq_rel <- prop.table(freq_ass)
freq_ass
freq_rel
# indice di Gini: massimo 1 - 1/2 = 0.5 con due modalità
eterogeneita <- 1 - sum(freq_rel^2)
eterogeneita

# 4. Glucosio nei due gruppi
glu_media <- tapply(d$glu, d$type, mean)
glu_mediana <- tapply(d$glu, d$type, median)
glu_sd <- tapply(d$glu, d$type, sd)
rbind(media = glu_media, mediana = glu_mediana, sd = glu_sd)
boxplot(glu ~ type, data = d, xlab = "Diabete", ylab = "Glucosio")

# 5. glu e bmi
plot(d$bmi, d$glu, xlab = "bmi", ylab = "glu")
correlazione <- cor(d$bmi, d$glu)
correlazione
modello <- lm(glu ~ bmi, data = d)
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
