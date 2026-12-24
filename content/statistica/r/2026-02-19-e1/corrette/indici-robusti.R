# IQR su mediana in percentuale, coefficiente di variazione con n controllato a parte
d <- MASS::Boston
variabilita <- 100 * sapply(d[c("medv", "lstat")], function(x) IQR(x) / median(x))
piu_variabile <- names(variabilita)[variabilita == max(variabilita)]
for (k in c("medv", "lstat")) hist(d[[k]], main = k)
medv_media <- sapply(split(d$medv, d$chas), mean)
medv_mediana <- sapply(split(d$medv, d$chas), median)
medv_sd <- sqrt(sapply(split(d$medv, d$chas), var))
boxplot(split(d$medv, d$chas))
high_medv <- as.numeric(d$medv > quantile(d$medv, 0.75))
tab_doppia <- table(chas = d$chas, alto = high_medv)
quota <- tapply(high_medv, d$chas, mean)
tab_cond <- cbind("0" = 1 - quota, "1" = quota)
plot(d$lstat, d$medv)
correlazione <- cor(d)["medv", "lstat"]
modello <- lm(medv ~ lstat, d)
r2 <- 1 - deviance(modello) / sum((d$medv - mean(d$medv))^2)
riga <- coef(summary(modello))[2, ]
t_pendenza <- riga["t value"]
p_pendenza <- riga["Pr(>|t|)"]
residui <- d$medv - predict(modello)
qqnorm(residui)
