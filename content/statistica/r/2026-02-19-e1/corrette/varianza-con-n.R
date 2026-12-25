# coefficiente di variazione con n, in proporzione
d <- MASS::Boston
cv <- function(x) sqrt(mean(x^2) - mean(x)^2) / mean(x)
variabilita <- c(medv = cv(d$medv), lstat = cv(d$lstat))
piu_variabile <- "lstat"
boxplot(d$medv, d$lstat)
f <- factor(d$chas, levels = 1:0, labels = c("1", "0"))
medv_media <- tapply(d$medv, f, mean)
medv_mediana <- tapply(d$medv, f, median)
medv_sd <- tapply(d$medv, f, sd)
boxplot(d$medv ~ f)
high_medv <- cut(d$medv, c(-Inf, 25, Inf), labels = c("0", "1"))
tab_doppia <- table(f, high_medv)
tab_cond <- prop.table(tab_doppia, "f")
plot(d$lstat, d$medv)
modello <- lm(medv ~ lstat, d)
correlazione <- cor(d$medv, d$lstat)
r2 <- summary(aov(medv ~ lstat, d))[[1]][1, 2] / sum((d$medv - mean(d$medv))^2)
t_pendenza <- summary(modello)$coef[2, 3]
p_pendenza <- 0
residui <- modello$residuals
plot(residui)
