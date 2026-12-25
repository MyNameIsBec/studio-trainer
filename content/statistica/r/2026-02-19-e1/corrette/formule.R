# formule a mano, deviazione standard con n in percentuale, valori arrotondati
library(MASS)
attach(Boston)
n <- 506
sigma <- function(x) sqrt(sum((x - mean(x))^2) / length(x))
variabilita <- round(100 * c(sigma(medv) / mean(medv), sigma(lstat) / mean(lstat)), 1)
piu_variabile <- c("medv", "lstat")[which.max(variabilita)]
par(mfrow = c(1, 2)); hist(medv); hist(lstat); par(mfrow = c(1, 1))
lontano <- medv[chas == 0]; vicino <- medv[chas == 1]
medv_media <- round(c(mean(lontano), mean(vicino)), 2)
medv_mediana <- c(median(lontano), median(vicino))
medv_sd <- round(c(sd(lontano), sd(vicino)), 2)
boxplot(lontano, vicino)
high_medv <- numeric(n)
high_medv[medv > 25] <- 1
tab_doppia <- rbind(c(sum(lontano <= 25), sum(lontano > 25)), c(sum(vicino <= 25), sum(vicino > 25)))
tab_cond <- round(tab_doppia / rowSums(tab_doppia), 3)
plot(lstat, medv)
b1 <- cov(lstat, medv) / var(lstat)
b0 <- mean(medv) - b1 * mean(lstat)
modello <- lm(medv ~ lstat)
residui <- medv - b0 - b1 * lstat
correlazione <- round(b1 * sd(lstat) / sd(medv), 3)
r2 <- round(var(b0 + b1 * lstat) / var(medv), 3)
t_pendenza <- round(b1 / sqrt(sum(residui^2) / (n - 2) / sum((lstat - mean(lstat))^2)), 2)
p_pendenza <- 2 * pt(-abs(t_pendenza), n - 2)
hist(residui)
