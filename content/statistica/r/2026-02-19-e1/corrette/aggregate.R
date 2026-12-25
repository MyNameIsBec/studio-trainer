# aggregate, xtabs, coefficienti di variazione in percentuale
library(MASS)
d <- Boston
variabilita <- 100 * apply(d[c("medv", "lstat")], 2, sd) / colMeans(d[c("medv", "lstat")])
piu_variabile <- which.max(variabilita)
plot(density(d$medv)); plot(density(d$lstat))
medv_media <- aggregate(medv ~ chas, d, mean)
medv_mediana <- aggregate(medv ~ chas, d, median)
medv_sd <- aggregate(medv ~ chas, d, sd)
boxplot(d$medv ~ d$chas)
d$high_medv <- factor(as.integer(d$medv > quantile(d$medv, 0.75)))
tab_doppia <- addmargins(xtabs(~ chas + high_medv, d))
tab_cond <- as.data.frame(proportions(xtabs(~ chas + high_medv, d), 1))
plot(d$lstat, d$medv)
modello <- lm(d$medv ~ d$lstat)
correlazione <- -sqrt(summary(modello)$r.squared)
r2 <- summary(modello)$r.squared
t_pendenza <- -sqrt(anova(modello)[1, "F value"])
p_pendenza <- anova(modello)[1, "Pr(>F)"]
residui <- resid(modello)
plot(modello, which = 1:2)
