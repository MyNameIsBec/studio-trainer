# fallisce: high_medv, tab_doppia, tab_cond
# usa >= : le 8 zone con medv uguale a 25 passano nella classe alta
library(MASS)
data(Boston)
d <- Boston

# 1. Distribuzioni
v <- d[c("medv", "lstat")]
summary(v)
par(mfrow = c(2, 2))
hist(d$medv, main = "medv", xlab = "Valore (migliaia di dollari)", ylab = "Frequenza")
hist(d$lstat, main = "lstat", xlab = "Percentuale", ylab = "Frequenza")
boxplot(d$medv, main = "medv")
boxplot(d$lstat, main = "lstat")
par(mfrow = c(1, 1))

# unità diverse: coefficiente di variazione
variabilita <- sapply(v, sd) / sapply(v, mean)
variabilita
piu_variabile <- names(which.max(variabilita))

# 2. Vicinanza al fiume
medv_media <- tapply(d$medv, d$chas, mean)
medv_mediana <- tapply(d$medv, d$chas, median)
medv_sd <- tapply(d$medv, d$chas, sd)
rbind(media = medv_media, mediana = medv_mediana, sd = medv_sd)
boxplot(medv ~ chas, data = d, xlab = "Vicino al fiume (1 = sì)", ylab = "medv")

# 3. Valore alto
high_medv <- ifelse(d$medv >= quantile(d$medv, 0.75), 1, 0)
tab_doppia <- table(d$chas, high_medv)
tab_doppia
tab_cond <- prop.table(tab_doppia, 1)
tab_cond
chisq.test(tab_doppia)

# 4. lstat e medv
plot(d$lstat, d$medv, xlab = "lstat (%)", ylab = "medv (migliaia di dollari)")
correlazione <- cor(d$lstat, d$medv)
correlazione
modello <- lm(medv ~ lstat, data = d)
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
